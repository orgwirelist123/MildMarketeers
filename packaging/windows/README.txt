MILD MARKETEERS — WINDOWS EDITION

Requirements
- Windows x64 and a web browser.
- Java and PostgreSQL are included.

Start
1. Extract the entire ZIP into a folder.
2. Open that folder and double-click Start-MildMarketeers.cmd.
3. Wait for the browser to open.
4. Begin adding products. You can optionally save a business name and
   logo on Home.

Keep the launcher window open while using the application.
To stop, press Enter in the launcher window.

First launch
The application creates a new local business database automatically.
Each Windows user gets their own local database.
The launcher creates the required tables and connects automatically.
You do not need to install Java or PostgreSQL separately or enter a
database password when starting through the Windows launcher.

Saved data
Database, backups, credentials, and logs are stored under:
%LOCALAPPDATA%\MildMarketeers\Desktop

Business profile names and logos are stored in the browser.
Use the same browser and Windows account when reopening the application.

Troubleshooting
If startup fails, keep the error message and check:
%LOCALAPPDATA%\MildMarketeers\Desktop\app.log
%LOCALAPPDATA%\MildMarketeers\Desktop\app-error.log
%LOCALAPPDATA%\MildMarketeers\Desktop\postgres.log

The launcher uses local ports 18080 and 55432.
If startup says Start-MildMarketeers.ps1 is not digitally signed:
1. Make sure you downloaded the ZIP from the project team's shared link
   and extracted the entire ZIP.
2. In the extracted folder, right-click Start-MildMarketeers.ps1
   and select Properties.
3. On the General tab, select Unblock if it appears, then Apply and OK.
4. Double-click Start-MildMarketeers.cmd again.

Alternatively, open PowerShell in the extracted folder and run:
Unblock-File -LiteralPath ".\Start-MildMarketeers.ps1"

This removes the download block from that script only. It does not
change your computer's PowerShell execution policy.

If Unblock is unavailable or startup is still blocked, send the exact
error message to the project team. School or work computers may have
additional restrictions.

If startup reports a missing runtime or postgres file, make sure you
extracted the complete Windows release ZIP. The repository's
packaging/windows folder contains launcher files only.

Updates
Keep your AppData folder intact.
Changing PostgreSQL major versions requires a database migration.

Third-party software
The runtime and postgres folders include their bundled license files.
