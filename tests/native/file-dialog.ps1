param([Parameter(Mandatory=$true)][string]$FilePath, [int]$AppProcessId = 0)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -AssemblyName System.Windows.Forms
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class LumenDialogFocus {
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr window);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
}
'@
$taskRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../test-results')) + [System.IO.Path]::DirectorySeparatorChar
$taskFile = [System.IO.Path]::GetFullPath($FilePath)
if (-not $taskFile.StartsWith($taskRoot,[System.StringComparison]::OrdinalIgnoreCase)) { throw 'Native tests only write/select files under test-results.' }
$taskApp = if ($AppProcessId -gt 0) { Get-Process -Id $AppProcessId } else { Get-Process -Name lumen | Sort-Object StartTime -Descending | Select-Object -First 1 }
if (-not $taskApp) { throw 'Native test application is not running.' }
if ($taskApp.ProcessName -ne 'lumen') { throw 'The native picker must belong to the Lumen test process.' }
$desktop = [System.Windows.Automation.AutomationElement]::RootElement
$processCondition = [System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ProcessIdProperty, [int]$taskApp.Id)
$editOnlyCondition = [System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Edit)
$comboCondition = [System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::ComboBox)
$editCondition = [System.Windows.Automation.OrCondition]::new($editOnlyCondition,$comboCondition)
$buttonCondition = [System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
for ($attempt = 0; $attempt -lt 40; $attempt++) {
  try { $windows = $desktop.FindAll([System.Windows.Automation.TreeScope]::Children, $processCondition) }
  catch [System.Windows.Automation.ElementNotAvailableException] { Start-Sleep -Milliseconds 200; continue }
  foreach ($taskWindow in $windows) {
    # Query the native picker only; walking the disabled WebView UIA tree can block while a modal is open.
    if ($taskWindow.Current.ClassName -ne '#32770') { continue }
    if ($attempt -lt 3) { continue }
    if ($taskWindow.Current.Name -match '^(Save As|Open)$') {
      $handle = [IntPtr]$taskWindow.Current.NativeWindowHandle
      [void][LumenDialogFocus]::SetForegroundWindow($handle)
      Start-Sleep -Milliseconds 150
      if ([LumenDialogFocus]::GetForegroundWindow() -eq $handle) {
        # Windows 11's modern filename host can lack a UIA ValuePattern.
        [System.Windows.Forms.SendKeys]::SendWait('%n')
        [System.Windows.Forms.SendKeys]::SendWait('^a')
        [System.Windows.Forms.SendKeys]::SendWait($taskFile)
        [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
        Write-Output 'Native file dialog completed through filename accelerator.'
        exit 0
      }
    }
    $edits = $taskWindow.FindAll([System.Windows.Automation.TreeScope]::Descendants, $editCondition)
    foreach ($edit in $edits) {
      if ($edit.Current.AutomationId -in @('1001','1148','FileNameControlHost') -or $edit.Current.Name -match '^(File name|Nama file|Nama berkas)') {
        $pattern = $edit.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
        $pattern.SetValue($FilePath)
        $buttons = $taskWindow.FindAll([System.Windows.Automation.TreeScope]::Descendants, $buttonCondition)
        foreach ($button in $buttons) {
          if ($button.Current.AutomationId -eq '1' -or $button.Current.Name -match '^(&?Save|&?Open|Simpan|Buka)$') {
            $button.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
            Write-Output 'Native file dialog completed.'
            exit 0
          }
        }
      }
    }
  }
  Start-Sleep -Milliseconds 200
}
Write-Output "Test app PID: $($taskApp.Id); window handle: $($taskApp.MainWindowHandle)"
$dialogCondition = [System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ClassNameProperty, '#32770')
foreach ($dialog in $desktop.FindAll([System.Windows.Automation.TreeScope]::Children, $dialogCondition)) {
  Write-Output "Dialog: $($dialog.Current.Name); PID: $($dialog.Current.ProcessId)"
  foreach ($edit in $dialog.FindAll([System.Windows.Automation.TreeScope]::Descendants,$editCondition)) { Write-Output "Edit: $($edit.Current.Name); ID: $($edit.Current.AutomationId)" }
}
throw 'Native file name control was not found.'
