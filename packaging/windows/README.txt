MILD MARKETEERS — WINDOWS EDITION

Requirements
- Windows x64 and a web browser.
- Java and PostgreSQL are included.

Start
1. Extract the entire ZIP into a folder.
2. Open that folder and double-click Start-MildMarketeers.cmd.
3. Wait for the browser to open.
4. Save your business profile and begin adding products.

Keep the launcher window open while using the application.
To stop, press Enter in the launcher window.

First launch
The application creates a new local business database automatically.
Each Windows user gets their own local database.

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
If Windows blocks startup, report the exact message to the project team.

Updates
Keep your AppData folder intact.
Changing PostgreSQL major versions requires a database migration.

Third-party software
The runtime and postgres folders include their bundled license files.
