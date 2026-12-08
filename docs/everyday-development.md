# Everyday development — verified Task 03 workflow

Verified 2026-12-07 on Windows/PowerShell 5.1, Ionic CLI7.2.1, Capacitor8.6.3 and Pixel 10 Android 17/API37. User executes commands one logical step at a time; stop on error and review. All paths are machine-specific examples. Read AGENTS.md and handovers/task-03.md first.

## Browser development

At C:\Sites\stock-flow-mobile:

```powershell
ionic.cmd serve --host=localhost
```

Open reported local URL. Ctrl+C stops it; confirm batch-job termination if prompted. Stop before Playwright or another project Vite server (project-level lock). Browser success is distinct from Android WebView behavior.

## Physical Android Live Reload (verified trusted LAN method)

Connect unlocked phone by USB, authorize only trusted PC; put devices on same trusted home LAN. Inspect locally; redact serial before sharing:

```powershell
adb devices -l
npm.cmd ls @capacitor/core @capacitor/cli @capacitor/android --depth=0
ionic.cmd config get integrations
ionic.cmd cap run android -l --external
```

Require one authorized intended device, aligned8.6.3 packages and {capacitor:{}} registration. Select intended device; use current computer LAN address if prompted, not a recorded stale address. --external binds all interfaces; do not use on public/untrusted LAN or expose through router. The Windows profile was Public in successful test; no firewall/profile change was needed or made. If firewall access is needed later, discuss a narrow rule before approval/change.

Ionic starts Vite, configures development URL, syncs/builds/updates/launches native app. Phone loads HTTP LAN assets on8100 and development WebSocket traffic. USB/ADB deployment is separate from network asset delivery. Ordinary Vue/CSS saves appeared immediately without native rebuild. Exact HMR versus full reload was not instrumented. Keep terminal running. Plugin/native source/manifest/permission changes may require sync, build and redeploy; configuration copied into installed APK does not automatically update from source.

In desktop Chrome visit chrome://inspect/#devices, discover USB devices and inspect only Stock Flow Mobile WebView. Console location.href distinguishes HTTP LAN /home from packaged https://localhost/home. Do not add production WebView debugging settings. Logs are native+WebView; DevTools inspect JS/DOM/CSS/network.

## Scoped native logs and launch

Verified package/activity; no user data is erased by launch:

```powershell
adb shell am start -W -n com.stockflow.mobile/.MainActivity
$appProcessId = adb shell pidof -s com.stockflow.mobile
if ([string]::IsNullOrWhiteSpace($appProcessId)) {
    Write-Output 'App process is not running. Open app before collecting logs.'
} else {
    $appProcessId = $appProcessId.Trim()
    adb logcat "--pid=$appProcessId" -d -v brief | Select-Object -Last 80
}
```

-d reads existing logs and exits. Refresh PID after restart; do not reuse it blindly. Avoid global logs/personal application inventories. A continuous logcat session without-d would require Ctrl+C; that alternative was explained, not exercised. Missing PID alone is not evidence of crash.

## Return to packaged mode — mandatory after Live Reload

Restore demonstration source changes and confirm phone updates. Ctrl+C ends Live Reload. Inspect both configs and manifests; remove only identified temporary settings with guidance, not blind replacements:

```powershell
Get-Content .\capacitor.config.ts
Get-Content .\android\app\src\main\assets\capacitor.config.json
Select-String -LiteralPath '.\android\app\src\main\AndroidManifest.xml', '.\android\capacitor-cordova-android-plugins\src\main\AndroidManifest.xml' -Pattern 'usesCleartextTraffic|networkSecurityConfig' -Context 1,1
npm.cmd run build
.\node_modules\.bin\cap.cmd sync android
Set-Location android
.\gradlew.bat assembleDebug
adb install -r 'C:\Sites\stock-flow-mobile\android\app\build\outputs\apk\debug\app-debug.apk'
```

No persistent server URL should remain; inspect generated configuration after sync too. -r updates same signed app while preserving data; stop on signature conflict, never uninstall as default fix. Close/reopen manually; keep server stopped. Verify title/style, network-disabled local page loading and DevTools https://localhost/home. This is packaged local UI, not implemented offline business logic. Installed APK must be replaced: stopping server/config edit alone is insufficient. No adb reverse rules were created during tested LAN workflow.

## Existing checks

At project root run individually, reviewing failures before continuing:

```powershell
npm.cmd run lint
npm.cmd run test:unit
npm.cmd run test:e2e
npm.cmd run build
```

build includes vue-tsc before Vite; local vue-tsc.cmd --noEmit was verified separately in Task 02. Test03 counts:1 unit,1 browser E2E; not native E2E. Keep Ionic/Vite server stopped for Playwright. Format a specific TS file with local prettier.cmd <file> --write when needed; no mass auto-fix by default.

## Troubleshooting and restrictions

- Empty integrations caused Ionic automatic @latest installs. Register capacitor:{} without running integration installer when packages already exist. Restore selected core8.6.3 if accidentally changed; verify core/CLI/Android alignment. Do not force peers or silently upgrade.
- PowerShell 5.1 Set-Content -Encoding UTF8 produces BOM; Ionic JSON rejected it. Preserve content using .NET UTF8Encoding(false) and WriteAllText; verify ionic config get integrations. Do not reinitialize project.
- Vite project lock: stop existing server normally, not --bypass-lock by default.
- Production config formatting: local prettier.cmd capacitor.config.ts --write, then lint. Formatting-only edit needs no native rebuild.
- Unresolved dependency audit and build warnings are in Task 02/03 handovers. Do not imply clean security from passing tests.
- USB adb reverse is a documented possible alternative, not tested here. No generic forwarding command is presented as verified. Review installed help/docs before selecting it; remove any introduced mapping afterward.
- Private IPs may change, guest Wi-Fi can isolate clients, VPN/firewall can affect routing, wrong host/port or stopped server breaks reload. Investigate actual symptoms; never disable firewall/AV, bypass TLS or add broad permanent cleartext permissions.