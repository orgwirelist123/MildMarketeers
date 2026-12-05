$ErrorActionPreference = 'Stop'

$release = $PSScriptRoot
$store = Join-Path $env:LOCALAPPDATA 'MildMarketeers\Desktop'
$data = Join-Path $store 'postgres-data'
$credentialsFile = Join-Path $store 'credentials.xml'

$pg = Join-Path $release 'postgres\bin'
$java = Join-Path $release 'runtime\bin\java.exe'
$jar = Join-Path $release 'MildMarketeers.jar'
$schema = Join-Path $release 'schema.sql'

$dbPort = 55432
$webPort = 18080
$adminName = 'mildmarketeers_desktop_admin'
$appName = 'mildmarketeers_desktop_app'
$dbName = 'mildmarketeers_desktop'

$lock = $null
$app = $null
$manageDatabase = $false

function New-Secret {
	$bytes = New-Object byte[] 32
	$rng = [Security.Cryptography.RandomNumberGenerator]::Create()

	try {
		$rng.GetBytes($bytes)
	} finally {
		$rng.Dispose()
	}

	return ([BitConverter]::ToString($bytes)).Replace('-', '').ToLowerInvariant()
}

function Assert-FreePort([int]$Port) {
	$listener = [Net.Sockets.TcpListener]::new(
		[Net.IPAddress]::Loopback, $Port
	)
	$listener.Server.ExclusiveAddressUse = $true

	try {
		$listener.Start()
	} catch {
		throw "Port $Port is already in use. Close the application using it, then retry."
	} finally {
		$listener.Stop()
	}
}

function Invoke-Sql(
	[string]$User,
	[string]$Password,
	[string]$Database,
	[string]$Sql,
	[string]$File = ''
) {
	$previous = @{}
	$settings = @{
		PGPASSWORD = $Password
		PGCONNECT_TIMEOUT = '5'
		PGCLIENTENCODING = 'UTF8'
		PGOPTIONS = '-c search_path=public'
		PGSSLMODE = 'disable'
	}

	try {
		foreach ($name in $settings.Keys) {
			$previous[$name] = [Environment]::GetEnvironmentVariable(
				$name, 'Process'
			)
			[Environment]::SetEnvironmentVariable(
				$name, $settings[$name], 'Process'
			)
		}

		$arguments = @(
			'-X', '-w',
			'-h', '127.0.0.1',
			'-p', "$dbPort",
			'-U', $User,
			'-d', $Database,
			'-v', 'ON_ERROR_STOP=1',
			'-A', '-t'
		)

		if ($File) {
			$output = & "$pg\psql.exe" @arguments --single-transaction -f $File
		} else {
			$output = $Sql | & "$pg\psql.exe" @arguments -f '-'
		}

		if ($LASTEXITCODE -ne 0) {
			throw 'Database setup failed. See the PostgreSQL error above.'
		}

		return ($output -join "`n").Trim()
	} finally {
		foreach ($name in $previous.Keys) {
			[Environment]::SetEnvironmentVariable(
				$name, $previous[$name], 'Process'
			)
		}
	}
}

try {
	# Check that the release contains everything needed.
	foreach ($file in @(
		$java, $jar, $schema,
		"$pg\initdb.exe",
		"$pg\pg_ctl.exe",
		"$pg\psql.exe",
		"$pg\postgres.exe"
	)) {
		if (!(Test-Path -LiteralPath $file -PathType Leaf)) {
			throw "Missing package file: $file"
		}
	}

	New-Item -ItemType Directory -Path $store -Force | Out-Null

	# Allow only one launcher to manage this database.
	try {
		$lock = [IO.File]::Open(
			(Join-Path $store 'launcher.lock'),
			[IO.FileMode]::OpenOrCreate,
			[IO.FileAccess]::ReadWrite,
			[IO.FileShare]::None
		)
	} catch {
		throw 'Another Mild Marketeers launcher is already running.'
	}

	Assert-FreePort $webPort

	$version = & "$pg\postgres.exe" --version

	if ($LASTEXITCODE -ne 0 -or $version -notmatch 'PostgreSQL\) (\d+)') {
		throw 'Could not determine the PostgreSQL version.'
	}

	$major = $Matches[1]
	$versionFile = Join-Path $data 'PG_VERSION'

	if (Test-Path -LiteralPath $versionFile) {
		if ((Get-Content -LiteralPath $versionFile -Raw).Trim() -ne $major) {
			throw 'The saved database requires a different PostgreSQL major version. Do not replace or delete it.'
		}

		if (!(Test-Path -LiteralPath $credentialsFile)) {
			throw 'Saved database credentials are missing.'
		}
	}

	# Create passwords once, encrypted for this Windows user.
	if (!(Test-Path -LiteralPath $credentialsFile)) {
		$credentials = @{
			Admin = [pscredential]::new(
				$adminName,
				(ConvertTo-SecureString (New-Secret) -AsPlainText -Force)
			)
			App = [pscredential]::new(
				$appName,
				(ConvertTo-SecureString (New-Secret) -AsPlainText -Force)
			)
		}

		$credentials | Export-Clixml -LiteralPath $credentialsFile
	}

	$credentials = Import-Clixml -LiteralPath $credentialsFile
	$adminPassword = $credentials.Admin.GetNetworkCredential().Password
	$appPassword = $credentials.App.GetNetworkCredential().Password

	if ($adminPassword -notmatch '^[a-f0-9]{64}$' -or
			$appPassword -notmatch '^[a-f0-9]{64}$') {
		throw 'The saved desktop credentials are invalid.'
	}

	# Initialize only when no database cluster exists.
	if (!(Test-Path -LiteralPath $versionFile)) {
		if ((Test-Path -LiteralPath $data) -and
				@(Get-ChildItem -LiteralPath $data -Force).Count -gt 0) {
			throw 'An incomplete database directory exists. Stop here and report this message.'
		}

		Write-Host 'Creating your local database for the first time...'

		$passwordFile = Join-Path $store (
			'init-' + [guid]::NewGuid() + '.tmp'
		)

		try {
			[IO.File]::WriteAllText(
				$passwordFile,
				$adminPassword,
				[Text.Encoding]::ASCII
			)

			& "$pg\initdb.exe" -D $data -U $adminName `
				-A scram-sha-256 '--encoding=UTF8' '--locale=C' `
				"--pwfile=$passwordFile"

			if ($LASTEXITCODE -ne 0) {
				throw 'PostgreSQL initialization failed.'
			}
		} finally {
			if (Test-Path -LiteralPath $passwordFile) {
				Remove-Item -LiteralPath $passwordFile
			}
		}
	}

	& "$pg\pg_ctl.exe" -D $data status | Out-Null

	if ($LASTEXITCODE -ne 0) {
		Assert-FreePort $dbPort
		$manageDatabase = $true

		& "$pg\pg_ctl.exe" -D $data `
			-l (Join-Path $store 'postgres.log') `
			-o "-h 127.0.0.1 -p $dbPort" -w -t 60 start

		if ($LASTEXITCODE -ne 0) {
			throw "PostgreSQL did not start. See $store\postgres.log"
		}
	} else {
		$manageDatabase = $true
	}

	# Confirm that we reached this launcher's database.
	$runningDirectory = Invoke-Sql $adminName $adminPassword `
		'postgres' 'SHOW data_directory;'

	$actualPath = [IO.Path]::GetFullPath(
		$runningDirectory
	).TrimEnd('\', '/')

	$expectedPath = [IO.Path]::GetFullPath($data).TrimEnd('\', '/')

	if ($actualPath -ine $expectedPath) {
		throw 'The database port belongs to a different data directory.'
	}

	# The app gets its own account without server administration privileges.
	$roleExists = Invoke-Sql $adminName $adminPassword 'postgres' `
		"SELECT 1 FROM pg_roles WHERE rolname='$appName';"

	if ($roleExists -ne '1') {
		Invoke-Sql $adminName $adminPassword 'postgres' `
			"CREATE ROLE $appName LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '$appPassword';" |
			Out-Null
	}

	$dbExists = Invoke-Sql $adminName $adminPassword 'postgres' `
		"SELECT 1 FROM pg_database WHERE datname='$dbName';"

	if ($dbExists -ne '1') {
		Invoke-Sql $adminName $adminPassword 'postgres' `
			"CREATE DATABASE $dbName OWNER $appName;" |
			Out-Null
	}

	# Import the schema in one transaction, only into an empty database.
	$tableCount = Invoke-Sql $appName $appPassword $dbName `
		"SELECT count(*) FROM pg_tables WHERE schemaname='public';"

	if ($tableCount -eq '0') {
		Write-Host 'Installing the application tables...'
		Invoke-Sql $appName $appPassword $dbName '' $schema | Out-Null
	}

	foreach ($table in @(
		'Product', 'Sale', 'Material', 'Tag', 'TagFor',
		'ProductHistory', 'SaleHistory', 'MaterialHistory', 'TagHistory'
	)) {
		Invoke-Sql $appName $appPassword $dbName (
			'SELECT * FROM ONLY public."' + $table + '" WHERE FALSE;'
		) | Out-Null
	}

	# Pass connection details to Java, and a random launch token to the browser.
	$token = New-Secret
	$settings = @{
		MM_DESKTOP_TOKEN = $token
		MM_DESKTOP_DB_PASSWORD = $appPassword
		MM_DESKTOP_DB_PORT = "$dbPort"
		MM_BACKUP_DIR = (Join-Path $store 'backups')
		MM_DB_URL = $null
		MM_DB_USER = $null
		MM_DB_PASSWORD = $null
	}

	$previous = @{}

	try {
		foreach ($name in $settings.Keys) {
			$previous[$name] = [Environment]::GetEnvironmentVariable(
				$name, 'Process'
			)
			[Environment]::SetEnvironmentVariable(
				$name, $settings[$name], 'Process'
			)
		}

		$arguments = @(
			'-jar', ('"' + $jar + '"'),
			'--server.address=127.0.0.1',
			"--server.port=$webPort",
			'--server.servlet.session.cookie.name=MM_DESKTOP_SESSION'
		)

		$app = Start-Process -FilePath $java `
			-ArgumentList $arguments -WorkingDirectory $store -PassThru `
			-RedirectStandardOutput (Join-Path $store 'app.log') `
			-RedirectStandardError (Join-Path $store 'app-error.log')
	} finally {
		foreach ($name in $previous.Keys) {
			[Environment]::SetEnvironmentVariable(
				$name, $previous[$name], 'Process'
			)
		}
	}

	Write-Host 'Starting Mild Marketeers...'
	$ready = $false
	$deadline = [DateTime]::UtcNow.AddSeconds(60)

	while ([DateTime]::UtcNow -lt $deadline) {
		if ($app.HasExited) {
			throw "The app stopped. See $store\app-error.log and app.log"
		}

		try {
			$status = Invoke-RestMethod `
				-Uri "http://127.0.0.1:$webPort/api/database/connection" `
				-TimeoutSec 2

			if ($null -ne $status.connected) {
				$ready = $true
				break
			}
		} catch {
			# Retry while Java starts.
		}

		Start-Sleep -Milliseconds 500
	}

	if (!$ready) {
		throw "Startup timed out. See $store\app.log"
	}

	Start-Process "http://127.0.0.1:$webPort/index.html#desktop=$token"

	Write-Host "`nMild Marketeers is running."
	Write-Host "Your data is saved in $store"

	Read-Host 'Keep this window open. Press Enter here when you want to stop the app' |
		Out-Null
} finally {
	if ($null -ne $app -and !$app.HasExited) {
		Stop-Process -Id $app.Id -ErrorAction SilentlyContinue
		$app.WaitForExit()
	}

	if ($manageDatabase) {
		& "$pg\pg_ctl.exe" -D $data -m fast -w -t 30 stop

		if ($LASTEXITCODE -ne 0) {
			Write-Warning 'PostgreSQL did not stop cleanly. Keep its data folder intact.'
		}
	}

	if ($null -ne $lock) {
		$lock.Dispose()
	}
}