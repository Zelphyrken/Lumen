$ErrorActionPreference = 'Stop'
$taskWorkspace = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$taskTestRoot = Join-Path $taskWorkspace 'test-results'
$taskInstaller = Join-Path $taskWorkspace 'src-tauri/target/release/bundle/nsis/Lumen_0.1.0_x64-setup.exe'
$taskInstallDirectory = [System.IO.Path]::GetFullPath((Join-Path $taskTestRoot ('installer-' + [Guid]::NewGuid().ToString('N'))))
if (-not $taskInstallDirectory.StartsWith($taskTestRoot + [System.IO.Path]::DirectorySeparatorChar,[System.StringComparison]::OrdinalIgnoreCase)) { throw 'Installer test directory is outside the workspace.' }
$taskUninstallRegistry = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall'
if (-not (Test-Path -LiteralPath $taskUninstallRegistry)) { throw 'Cannot verify existing per-user installations.' }
$taskExisting = Get-ChildItem -LiteralPath $taskUninstallRegistry | ForEach-Object { Get-ItemProperty -LiteralPath $_.PSPath -ErrorAction SilentlyContinue } | Where-Object { $_.DisplayName -eq 'Lumen' }
if ($taskExisting) { throw 'An existing Lumen installation is registered. This isolated installer test will not replace it.' }
$taskInstallProcess = Start-Process -FilePath $taskInstaller -ArgumentList @('/S',('/D=' + $taskInstallDirectory)) -WindowStyle Hidden -PassThru
$taskInstallProcess.WaitForExit()
if ($taskInstallProcess.ExitCode -ne 0) { throw "Installer exit code: $($taskInstallProcess.ExitCode)" }
$taskInstalledExecutable = Join-Path $taskInstallDirectory 'lumen.exe'
if (-not (Test-Path -LiteralPath $taskInstalledExecutable -PathType Leaf)) { throw 'Installed executable was not found.' }
$env:LUMEN_EXE = $taskInstalledExecutable
$env:LUMEN_RUN_LABEL = 'installed-native'
try {
  node (Join-Path $PSScriptRoot 'smoke.mjs')
  $taskSmokeExitCode = $LASTEXITCODE
} finally {
  $taskUninstaller = Join-Path $taskInstallDirectory 'uninstall.exe'
  if (Test-Path -LiteralPath $taskUninstaller -PathType Leaf) {
    $taskResolvedInstallDirectory = (Resolve-Path -LiteralPath $taskInstallDirectory).Path
    if (-not $taskResolvedInstallDirectory.StartsWith($taskTestRoot + [System.IO.Path]::DirectorySeparatorChar,[System.StringComparison]::OrdinalIgnoreCase)) { throw 'Refusing cleanup outside the installer test directory.' }
    $taskUninstallProcess = Start-Process -FilePath $taskUninstaller -ArgumentList '/S' -WindowStyle Hidden -PassThru
    $taskUninstallProcess.WaitForExit()
    for ($taskAttempt = 0; $taskAttempt -lt 50; $taskAttempt++) {
      $taskRemainingRegistration = Get-ItemProperty -LiteralPath (Join-Path $taskUninstallRegistry 'Lumen') -ErrorAction SilentlyContinue
      $taskRegistrationRemoved = -not $taskRemainingRegistration -or $taskRemainingRegistration.InstallLocation.Trim('"') -ne $taskInstallDirectory
      $taskExecutableRemoved = -not (Test-Path -LiteralPath $taskInstalledExecutable -PathType Leaf)
      if ($taskRegistrationRemoved -and $taskExecutableRemoved) { break }
      Start-Sleep -Milliseconds 200
    }
    if (-not $taskRegistrationRemoved -or -not $taskExecutableRemoved) { throw 'The isolated test installation did not finish uninstalling.' }
  }
}
$taskEvidence = @{ installerExitCode = $taskInstallProcess.ExitCode; installedExecutable = $taskInstalledExecutable; nativeSmokeExitCode = $taskSmokeExitCode; executableRemoved = $taskExecutableRemoved; registryEntryRemoved = $taskRegistrationRemoved; runtimeAlreadyPresent = $true; cleanMachineWithoutWebView2Tested = $false }
$taskEvidence | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $taskWorkspace 'docs/testing/installer-results.json') -Encoding UTF8
if ($taskSmokeExitCode -ne 0) { throw 'Installed application native test failed.' }
Write-Output 'Isolated NSIS installation and installed application smoke test passed; uninstaller was invoked.'
