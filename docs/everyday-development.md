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
## Task08 verified USB API + HTTPS workflow (2026-12-08)

This supersedes earlier notes saying USB reverse was untested. API forwarding and LAN UI LiveReload are different mechanisms.

1. Ensure local .env.local contains VITE_API_BASE_URL=https://localhost:7167 (public build-time config), matching declared placeholder in .env.example. Restart Vite/rebuild after changes; no credentials in VITE variables.
2. Export the selected valid ASP.NET localhost PUBLIC certificate from Cert:\CurrentUser\My using Export-Certificate -Type CERT to android/app/src/debug/res/raw/stockflow_dev.cer. Select by inspected certificate identity/validity/SAN; verify HasPrivateKey=False. Never export private key. This machine-specific resource and .env.local are ignored. Current observed cert expires2027-01-22; after renewal inspect server-selected cert and re-export/rebuild.
3. Debug source-set manifest and res/xml/network_security_config trust this certificate only for localhost, subdomains=false, cleartext=false; other hosts system roots. Release source set excludes these files. Verified debug merge includes them; release manifest/resource merge excludes them. A clone needs local public resource before debug build.
4. Check device and mappings, then add only the API port if missing:

```powershell
adb devices -l
adb reverse --list
adb reverse tcp:7167 tcp:7167
```

Mapping can disappear on USB disconnect/ADB restart. After work, specific cleanup command (documented, not claimed executed): adb reverse --remove tcp:7167. Never remove unrelated mappings automatically.

5. In separate PowerShell, user-approved local Development startup with writes/background behavior disabled:

```powershell
dotnet run `
  --project 'C:\Sites\stock-flow\src\StockFlow.API\StockFlow.API.csproj' `
  --launch-profile https `
  -- `
  --urls=https://localhost:7167 `
  --BackgroundJobs:Enabled=false `
  --SeedDevelopmentData=false `
  --ProvisionDevelopmentIdentity=false `
  --ConfigureDemoMonitoring=false `
  --RunDemoJob=false
```

Requires existing development configuration; never print connection strings/secrets. Do not start/stop services or send other requests without scope approval. Startup/environment flags are per invocation, no persistent backend config rewrite. Stop only your own server with Ctrl+C when finished.

6. Approved read probe: curl.exe --silent --show-error --output NUL --write-out 'HTTP status: %{http_code}' https://localhost:7167/api/auth/me . Expected401 establishes transport/auth requirement, not sign-in. No -k/TLS bypass. Backend approved Development-only MobileDevelopment CORS origins https://localhost and http://localhost:8100, methodGET/headerAccept, no credentials. Runtime allowed origin401+ACAO, unrelated origin401 without ACAO and OPTIONS204 tested. Extend only for an approved later auth/write requirement; React proxy remains separate.
7. Browser assembled client verified through DevTools dynamic import from Vite localhost8100. Packaged assembled client verified via explicitly approved fixed-endpoint temporary main hook, then hook removed, clean build/sync/native build/reinstall and source/dist/copied assets checked. Do not reintroduce permanent diagnostic functions/screens; any future temporary diagnostic requires approval and removal.

Troubleshoot network failure in order: adb device/mapping; Windows Get-NetTCPConnection -LocalPort7167 -State Listen; safe Windows HTTPS401; DevTools network/TLS/CORS errors; certificate expiry/SAN/server selection/debug resource; exact origin/CORS headers. Fetch network category alone cannot distinguish every cause. Verified failure: missing mapping with active listener caused network; restore mapping recovered401. No TLS weakening.

Important limitation: strict new debug config disables HTTP. Prior LAN HTTP LiveReload was verified before this config; it has not been reverified and may be blocked. Do not claim unchanged compatibility or broadly enable cleartext. Use packaged builds for current verified API path; investigate a separately approved HTTPS UI-development strategy if LiveReload is needed. Release API configuration/authentication remain future work.
Task08 accepted closure2026-12-08: user explicitly deferred HTTPS LiveReload setup and accepted packaged builds as the verified workflow for now. Task08 complete with documented limitations; earlier pending-disposition notes are historical/superseded. Retain strict debug HTTPS trust; do not claim LAN HTTP/HTTPS LiveReload verified under new configuration. Next Task09 Authentication & Secure Session Handling, not started. See docs/handovers/task-08.md (handovers/task-08.md within docs).
## Task09 packaged authentication verification — 2026-12-09

Build -> cap sync android -> wrapper assembleDebug -> adb install -r remains user-executed. Keep backend localhost7167 HTTPS with jobs/seed/provisioning/demo flags disabled as above; restore adb reverse tcp:7167 tcp:7167 after reconnect and verify list. More -> Sign in using an existing approved development account -> verified identity -> Continue to Home/tabs observed successfully. Never send real credentials/cookie values to chat or logs. Local public certificate/env ignored; no TLS bypass. The account may remain authenticated in browser-managed cookies after leaving the page; no app-level logout/restore/expiry handling yet. Task10 must review actual backend/logout/CSRF behavior. Credentialed Development origin is https://localhost only; HTTP8100 login is unsupported. HTTPS LiveReload remains deferred.


## Task10 packaged session checks
Build, cap sync android, wrapper assembleDebug, adb install -r. Restore USB tcp7167 reverse after reconnect and run approved local HTTPS backend. App checks me at startup/foreground; uncertainty offers Retry; pending logout permits reconciliation only. Login/logout alter real account sessions: obtain scoped approval and enter credentials only on device. No renewal/persistence guarantee. HTTPS Live Reload deferred. See handovers/task-10.md.
