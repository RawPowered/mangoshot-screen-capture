#define Version "0.1.0-alpha.6"
[Setup]
AppId={{3D696774-E9B7-4797-8A7D-667653B92305}
AppName=MangoShot Forge
AppVersion={#Version}
AppPublisher=RawPowered
DefaultDirName={localappdata}\Programs\MangoShot Forge
DefaultGroupName=MangoShot Forge
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=dist
OutputBaseFilename=MangoShot-Forge-{#Version}-Setup-x64
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
UninstallDisplayIcon={app}\MangoShot-Forge.exe
VersionInfoVersion=0.1.0.6
[Files]
Source: "target\release\MangoShot-Forge.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "THIRD_PARTY_NOTICES.txt"; DestDir: "{app}"; Flags: ignoreversion
[Icons]
Name: "{autoprograms}\MangoShot Forge"; Filename: "{app}\MangoShot-Forge.exe"
[Run]
Filename: "{app}\MangoShot-Forge.exe"; Description: "Launch MangoShot Forge"; Flags: nowait postinstall skipifsilent
