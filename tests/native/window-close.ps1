param([Parameter(Mandatory=$true)][int]$AppProcessId)
$ErrorActionPreference = 'Stop'
$taskProcess = Get-Process -Id $AppProcessId
if ($taskProcess.ProcessName -ne 'lumen') { throw 'The close request must target the Lumen test process.' }
$taskHandle = $taskProcess.MainWindowHandle
if ($taskHandle -eq [IntPtr]::Zero) { throw 'The Lumen test window was not found.' }
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class LumenNativeClose {
  [DllImport("user32.dll", SetLastError=true)]
  public static extern bool PostMessage(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);
}
'@
if (-not [LumenNativeClose]::PostMessage($taskHandle, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero)) { throw 'Native close request failed.' }
Write-Output 'Native close requested for the test window.'
