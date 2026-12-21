#define MyAppName "TheVillage POS"
#ifndef MyAppVersion
#define MyAppVersion "1.0.30"
#endif
#ifndef MyAppPublishDir
#define MyAppPublishDir "..\publish-1.0.30"
#endif
#define MyAppPublisher "Tahsinga"
#define MyAppExeName "POSViewer.exe"

[Setup]
AppId={{F10DF0CE-98A0-4A50-BFDA-B111239E4A11}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={localappdata}\Programs\TheVillage POS
DefaultGroupName={#MyAppName}
OutputDir=..\..\installer-output
OutputBaseFilename=TheVillagePOS-Setup-{#MyAppVersion}
Compression=lzma
SolidCompression=yes
WizardStyle=modern
SetupIconFile=..\app.ico
PrivilegesRequired=lowest
ArchitecturesInstallIn64BitMode=x64compatible
UninstallDisplayIcon={app}\{#MyAppExeName}

[Files]
Source: "{#MyAppPublishDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{userstartup}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "Launch {#MyAppName}"; Flags: nowait postinstall skipifsilent