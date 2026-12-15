#define MyVersion "0.1.0-alpha.4"
[Setup]
AppId={{BB472A37-AE0A-4E98-99B1-7323B03736F8}
AppName=MangoShot Desktop
AppVersion={#MyVersion}
AppPublisher=RawPowered
AppPublisherURL=https://github.com/RawPowered/mangoshot-screen-capture
DefaultDirName={localappdata}\Programs\MangoShot Desktop
DefaultGroupName=MangoShot
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=dist
OutputBaseFilename=MangoShot-Desktop-{#MyVersion}-Setup-x64
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
UninstallDisplayIcon={app}\MangoShot.exe
CloseApplications=yes
RestartApplications=no
VersionInfoVersion=0.1.0.4
[Files]
Source: "dist\MangoShot-Desktop-alpha.4\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Additional shortcuts:"
[Icons]
Name: "{autoprograms}\MangoShot Desktop"; Filename: "{app}\MangoShot.exe"
Name: "{autodesktop}\MangoShot Desktop"; Filename: "{app}\MangoShot.exe"; Tasks: desktopicon
[Run]
Filename: "{app}\MangoShot.exe"; Description: "Launch MangoShot Desktop"; Flags: nowait postinstall skipifsilent
