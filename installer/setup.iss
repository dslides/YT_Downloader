#define AppVersion "0.2.0"
#define SourceRoot ".."

[Setup]
AppId={{CF59B81A-BA82-4E42-93C9-7DB5153CE006}
AppName=YT Downloader
AppVersion={#AppVersion}
AppPublisher=YT Downloader contributors
#ifdef SMOKEBUILD
DefaultDirName={tmp}\YTDownloaderSmoke
#else
DefaultDirName={localappdata}\Programs\YTDownloader
#endif
DefaultGroupName=YT Downloader
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
WizardStyle=modern
DisableProgramGroupPage=yes
Compression=lzma2/fast
SolidCompression=yes
OutputDir={#SourceRoot}\dist
#ifdef SMOKEBUILD
OutputBaseFilename=YT-Downloader-Setup-Smoke
CreateUninstallRegKey=no
Uninstallable=no
#else
OutputBaseFilename=YT-Downloader-Setup-{#AppVersion}-win-x64
#endif
SetupLogging=yes
InfoBeforeFile={#SourceRoot}\installer\before-install.txt
UninstallDisplayName=YT Downloader

[Files]
Source: "{#SourceRoot}\build\runtime\node.exe"; DestDir: "{app}\runtime"; Flags: ignoreversion
Source: "{#SourceRoot}\build\runtime\LICENSE"; DestDir: "{app}\runtime"; Flags: ignoreversion
Source: "{#SourceRoot}\build\runtime\node.exe"; DestName: "bootstrap-node.exe"; Flags: dontcopy
Source: "{#SourceRoot}\tools\prepare-tools.cjs"; DestName: "bootstrap-tools.cjs"; Flags: dontcopy
Source: "{#SourceRoot}\extension\*"; DestDir: "{app}\extension"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#SourceRoot}\host\*.cjs"; DestDir: "{app}\host"; Flags: ignoreversion
Source: "{#SourceRoot}\tools\prepare-tools.cjs"; DestDir: "{app}\tools"; Flags: ignoreversion
Source: "{#SourceRoot}\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#SourceRoot}\PRIVACY.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#SourceRoot}\THIRD_PARTY_NOTICES.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#SourceRoot}\VALIDATION.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "{tmp}\yt-downloader-tools\yt-dlp.exe"; DestDir: "{app}\tools"; Flags: external ignoreversion
Source: "{tmp}\yt-downloader-tools\ffmpeg.exe"; DestDir: "{app}\tools"; Flags: external ignoreversion
Source: "{tmp}\yt-downloader-tools\ffprobe.exe"; DestDir: "{app}\tools"; Flags: external ignoreversion
Source: "{#SourceRoot}\tools\configure.cjs"; DestDir: "{app}\tools"; Flags: ignoreversion; AfterInstall: ConfigureApplication

#ifndef SMOKEBUILD
[Registry]
Root: HKCU; Subkey: "Software\Google\Chrome\NativeMessagingHosts\com.editautomation.clipdownloader"; ValueType: string; ValueName: ""; ValueData: "{app}\native-host.json"

[Icons]
Name: "{group}\Finish Chrome setup"; Filename: "{app}\Chrome-setup.html"
Name: "{group}\Extension folder"; Filename: "{app}\extension"
Name: "{group}\Update media tools"; Filename: "{app}\Update-tools.cmd"
Name: "{group}\Uninstall YT Downloader"; Filename: "{uninstallexe}"
#endif

[Run]
Filename: "{app}\Chrome-setup.html"; Description: "Show the final Chrome extension setup steps"; Flags: postinstall shellexec skipifsilent

[UninstallDelete]
Type: files; Name: "{app}\host\config.json"
Type: files; Name: "{app}\host\launch.cmd"
Type: files; Name: "{app}\native-host.json"
Type: files; Name: "{app}\Chrome-setup.html"
Type: files; Name: "{app}\Update-tools.cmd"

[Code]
var
  MediaPage: TOutputProgressWizardPage;
  Prepared: Boolean;

procedure InitializeWizard;
begin
  MediaPage := CreateOutputProgressPage('Getting media tools', 'Downloading and checking the local downloader and video tools.');
  WizardForm.FinishedLabel.Caption := 'YT Downloader is installed. Open the setup guide and complete the one-time Load unpacked step in Chrome.';
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ExitCode: Integer;
  Parameters: String;
begin
  Result := '';
  if Prepared then exit;
  MediaPage.SetText('Downloading yt-dlp and FFmpeg from their official projects.', 'About 225 MB on first install. Internet access is required. This can take a few minutes.');
  MediaPage.SetProgress(0, 100);
  MediaPage.Show;
  try
    ExtractTemporaryFile('bootstrap-node.exe');
    ExtractTemporaryFile('bootstrap-tools.cjs');
    Parameters := '"' + ExpandConstant('{tmp}\bootstrap-tools.cjs') + '" --destination "' + ExpandConstant('{tmp}\yt-downloader-tools') + '" --log-file "' + ExpandConstant('{tmp}\yt-downloader-tools.log') + '"';
    if not Exec(ExpandConstant('{tmp}\bootstrap-node.exe'), Parameters, '', SW_HIDE, ewWaitUntilTerminated, ExitCode) or (ExitCode <> 0) then
      Result := 'Media tool setup did not finish. No Chrome helper was registered. The diagnostic log is at: ' + ExpandConstant('{tmp}\yt-downloader-tools.log')
    else begin
      Prepared := True;
      MediaPage.SetProgress(100, 100);
    end;
  finally
    MediaPage.Hide;
  end;
end;

procedure ConfigureApplication;
var
  ExitCode: Integer;
begin
  if not Exec(ExpandConstant('{app}\runtime\node.exe'), '"' + ExpandConstant('{app}\tools\configure.cjs') + '" --install-dir "' + ExpandConstant('{app}') + '"', '', SW_HIDE, ewWaitUntilTerminated, ExitCode) or (ExitCode <> 0) then
    RaiseException('The local helper configuration could not be created.');
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  RegisteredPath: String;
  Key: String;
begin
  if CurUninstallStep = usUninstall then begin
    Key := 'Software\Google\Chrome\NativeMessagingHosts\com.editautomation.clipdownloader';
    if RegQueryStringValue(HKCU, Key, '', RegisteredPath) and (CompareText(RegisteredPath, ExpandConstant('{app}\native-host.json')) = 0) then begin
      RegDeleteValue(HKCU, Key, '');
      RegDeleteKeyIfEmpty(HKCU, Key);
    end;
  end;
end;
