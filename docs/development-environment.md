# Development environment

Recorded 2026-12-04. Results below were supplied by the user from PowerShell, including final verification in a fresh session. Paths are machine-specific.

## Verified inventory

| Tool | Observed version | Location | Verification |
|---|---|---|---|
| Windows 11 Home x64 | 10.0.26300 | Host OS | Get-CimInstance Win32_OperatingSystem |
| Windows PowerShell | 5.1.26100.9818 | Desktop edition | $PSVersionTable |
| Node.js | 22.23.4 | C:\Program Files\nodejs | node --version |
| npm | 10.9.9 | C:\Program Files\nodejs | npm.cmd --version |
| Git | 2.49.0.windows.1 | C:\Program Files\Git\cmd | git --version |
| Ionic CLI | 7.2.1 | C:\Users\ACER\AppData\Local\StockFlowMobile\npm | ionic.cmd --version |
| Temurin JDK / javac | 21.0.13.1+2 / 21.0.13.1 | C:\Users\ACER\Development\Java\jdk-21.0.13.1+2 | java -version; javac -version |
| Command-line Tools | 24.0 | SDK\cmdline-tools\latest | source.properties |
| Android CLI | 1.1.16919734 | SDK\cmdline-tools\latest\bin\android.exe | android --no-metrics --version |
| Platform-Tools | 37.0.3 | SDK\platform-tools | adb version |
| SDK Platform 36 | Revision 2.0.0 | SDK\platforms\android-36 | android sdk list; android.jar exists |
| Build-Tools | 35.0.0 | SDK\build-tools\35.0.0 | aapt2.exe version: 2.19-11948202 |

SDK means C:\Users\ACER\Development\Android\Sdk. ADB reports protocol 1.0.41, build 37.0.3-16887417.

## Variables and directory layout

User-level JAVA_HOME = C:\Users\ACER\Development\Java\jdk-21.0.13.1+2.
User-level ANDROID_HOME = C:\Users\ACER\Development\Android\Sdk.
ANDROID_SDK_ROOT was unset during initial inspection; no instruction set it. It is deprecated.

These entries were appended to user PATH without replacing existing entries:

- C:\Users\ACER\Development\Java\jdk-21.0.13.1+2\bin
- C:\Users\ACER\Development\Android\Sdk\cmdline-tools\latest\bin
- C:\Users\ACER\Development\Android\Sdk\platform-tools
- C:\Users\ACER\AppData\Local\StockFlowMobile\npm

cmdline-tools\latest directly contains bin, lib, NOTICE.txt and source.properties. Do not insert another cmdline-tools directory beneath latest. Restart the terminal host after persistent variable changes. Use Get-Command <name> -All to investigate conflicting locations.

## Reproduction notes

Inspect existing tools before changing anything. Use the latest compatible security update within JDK 21, verifying new downloads separately.

1. Download Windows x64 JDK ZIP from https://adoptium.net/temurin/releases/?version=21&os=windows&arch=x64 . The downloaded OpenJDK21U-jdk_x64_windows_hotspot_21.0.13.1_2.zip SHA-256 matched the publisher value: bbebea1469996b276683c9299c227b294f85c847039c82633218186a4ad4fbf2. Extract under the user's Development\Java folder. Verify java.exe and javac.exe directly.
2. Download commandlinetools-win_latest.zip from https://developer.android.com/studio#command-tools (Google URL: https://dl.google.com/android/repository/commandlinetools-win_latest.zip). Observed SHA-256: 38b020bc7228564ced7ca5657410569f2528e1a64d4987d9a3eb5ca19c2fdf4a. No publisher checksum comparison was available; this is a recorded local hash only. Extract to staging and move the contained cmdline-tools directory to SDK\cmdline-tools\latest after checking that destination does not exist.
3. Set user JAVA_HOME and ANDROID_HOME to the actual roots using [Environment]::SetEnvironmentVariable(..., 'User'). Append missing command directories to the existing user PATH; never replace it with a short new value or copy the merged process PATH into it.
4. Install the selected packages using the commands below. Review license terms personally.
5. Install Ionic into its dedicated prefix using the command below. Add that prefix to user PATH.

```powershell
android --no-metrics --sdk="$env:ANDROID_HOME" sdk install 'platform-tools@37.0.3'
android --no-metrics --sdk="$env:ANDROID_HOME" sdk install 'platforms/android-36@2.0.0'
android --no-metrics --sdk="$env:ANDROID_HOME" sdk install 'build-tools/35.0.0@35.0.0'
npm.cmd install --global @ionic/cli@7.2.1 --prefix "$env:LOCALAPPDATA\StockFlowMobile\npm"
```

The new Android CLI uses slash package identifiers and @revision. package.xml still uses legacy semicolon identifiers. sdkmanager.bat delegates to Android CLI; the initial --version call downloaded and unpacked Android CLI. Do not assume it is a passive Java tool. No android init was run.

## Device and licenses

Pixel 10: Android 17, API 37. Developer Options and USB debugging enabled. Initial unauthorized state resolved by approving the phone's RSA prompt. Final adb devices -l showed device. No additional driver installation was needed. Serial omitted intentionally. Only authorize trusted computers; USB debugging does not require rooting. Wi-Fi Live Reload and wireless debugging are separate capabilities.

The user confirmed reviewing and accepting the Android SDK terms. All three installed packages reference android-sdk-license. SDK\licenses\android-sdk-license contains 24333f8a63b6825ea9c5514f83c2829b004d1fee. This verifies the record exists, not Gradle consumption of it. Terms: https://developer.android.com/studio/terms .

## Repeat verification in a new PowerShell session

```powershell
node --version
npm.cmd --version
git --version
ionic.cmd --version
java -version
javac -version
$env:JAVA_HOME
$env:ANDROID_HOME
Get-Command java, javac, android, sdkmanager, adb -All | Select-Object Name, Source
android --no-metrics --version
android --no-metrics --sdk="$env:ANDROID_HOME" sdk list
adb version
adb devices -l
adb shell getprop ro.build.version.release
adb shell getprop ro.build.version.sdk
```

Redact device serials before sharing output. No application tests apply to Task 01.

## Compatibility and outstanding concerns

- Node 22 satisfies the observed Ionic CLI >=16 and Capacitor CLI 8 >=22 declarations. npm remains 10.9.9; no major upgrade was needed.
- npm.ps1 is blocked by the existing execution policy. Use npm.cmd and ionic.cmd; do not weaken the policy.
- npm's original global prefix remains C:\Program Files\nodejs; existing corepack 0.36.0 and maildev 3.0.0 were not changed by our commands.
- Ionic installation reported deprecated inflight 1.0.6, rimraf 3.0.2, glob 7.2.3, tar 6.2.1 and superagent 9.0.2. Warning applicability was not audited. Do not blindly override transitive dependencies.
- Android CLI reports cmdline-tools/latest as unknown -> 24.0.0, although source.properties says 24.0. Tool execution works; metadata discrepancy remains unresolved.
- Capacitor core/CLI/Android 8.6.3 availability was confirmed; Android's core peer range ^8.6.0 accepts 8.6.3. These packages are not installed.
- Ionic Vue and router 9.0.15 availability and their matching relationship were confirmed. Vue/Vite/test package compatibility remains to be finalized before installation in Task 02.
- Baseline from Capacitor 8.6.3 source/template: Java 21, compile/target SDK 36, minimum SDK 24, AGP 8.13.0. Capacitor 8 upgrade guide specifies wrapper 8.14.3. Confirm actual generated files in Task 02. AGP 8.13 defaults to Build-Tools 35.0.0.
- Android 17/API 37 phone meets minimum SDK, but application behavior is untested.
- No native build, APK installation, Capacitor sync or Live Reload has been verified. Existing Stock Flow regression tests were not run.

Official references: https://capacitorjs.com/docs/v8/updating/8-0 ; https://github.com/ionic-team/capacitor/blob/8.6.3/android/capacitor/build.gradle ; https://github.com/ionic-team/capacitor/blob/8.6.3/android-template/build.gradle ; https://developer.android.com/build/releases/agp-8-13-0-release-notes ; https://docs.gradle.org/current/userguide/compatibility.html ; https://developer.android.com/tools/sdkmanager .

## Task 02 verified addendum — 2026-12-04

Task 02 supersedes the earlier deferred-build status: Capacitor core/CLI/Android 8.6.3 installed; generated Gradle 8.14.3 and AGP 8.13.0 with Java 21 and min/compile/target SDK 24/36/36. Existing SDK packages sufficed. assembleDebug succeeded (94 tasks); APK 4,826,475 bytes. No license or Command-line Tools metadata blocker occurred. Cause of metadata discrepancy is still unresolved.

Resolved app tools: Ionic Vue/router 9.0.15, Vue 3.5.47, Vue Router 5.6.1, TypeScript 5.9.3, Vite 8.4.1, vue-tsc 3.3.14, Vitest 5.1.2, Playwright 1.65.2. package-lock.json is authoritative for the whole tree. VS Code 6.0.3 diagnostic resolved by choosing workspace TypeScript 5.9.3; no suppression added.

Existing starter lint, unit test, browser E2E and frontend build passed. Playwright needed chromium --only-shell installation, which also downloaded FFmpeg and Winldd into user cache. Stop other project Vite servers before Playwright starts its 5173 server. This is browser automation, not Android emulation.

See handovers/task-02.md for unresolved 5 moderate and 1 high audit findings. Do not use npm audit fix --force or substitute incompatible tar/minimatch majors. Vite __dirname warning, missing Ionic source-map sources and large bundles remain recorded. APK installation, Android 17 runtime and Live Reload remain Task 03 work.

## Task 03 verified addendum — 2026-12-07

Physical Pixel 10 Android 17/API37 and WebView158.0.8127.92 verified. Initial APK installed normally, final packaged APK updated via adb install -r; final size4,828,294 bytes. LAN Live Reload worked with ionic.cmd cap run android -l --external, USB ADB deployment and shared trusted Wi-Fi. Windows Public category left unchanged; no firewall modification or USB forwarding used. Phone loaded LAN /home, then restored https://localhost/home after rebuild/sync/assemble/update. See everyday-development.md for exact commands and security restoration.

Ionic capacitor integration registration was absent and auto-enable temporarily installed core9.1.0; restored core8.6.3, verified package alignment, registered integrations.capacitor={}. Use BOM-free JSON: Windows PowerShell 5.1 UTF8 Set-Content caused rejected BOM; .NET UTF8Encoding(false) solved it. No dependency upgrade retained. Current config formatted using local Prettier; lint/unit/browser E2E/build/sync/native build passed. Existing audit/warnings remain, no fresh final audit performed.
Task08 adds ignored local .env.local and PUBLIC debug certificate resource for localhost API trust, no new tool/dependency. Public cert observed expires2027-01-22; export locally after clone/renewal, never private key. USB reverse7167 verified; mappings can disappear on reconnect. Backend localhost7167 HTTPS Development GET-only CORS explicitly approved. See everyday-development.md/task-08 handover. Strict debug config forbids HTTP; old LAN HTTP LiveReload needs separate HTTPS compatibility review. Release trust unchanged/excluded debug resources verified.
## Task09 packaged authentication verification — 2026-12-09

Build -> cap sync android -> wrapper assembleDebug -> adb install -r remains user-executed. Keep backend localhost7167 HTTPS with jobs/seed/provisioning/demo flags disabled as above; restore adb reverse tcp:7167 tcp:7167 after reconnect and verify list. More -> Sign in using an existing approved development account -> verified identity -> Continue to Home/tabs observed successfully. Never send real credentials/cookie values to chat or logs. Local public certificate/env ignored; no TLS bypass. The account may remain authenticated in browser-managed cookies after leaving the page; no app-level logout/restore/expiry handling yet. Task10 must review actual backend/logout/CSRF behavior. Credentialed Development origin is https://localhost only; HTTP8100 login is unsupported. HTTPS LiveReload remains deferred.
