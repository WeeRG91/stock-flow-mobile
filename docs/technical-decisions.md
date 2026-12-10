# Technical decisions

Recorded 2026-12-04.

1. Separate mobile root: C:\Sites\stock-flow-mobile. Preserve C:\Sites\stock-flow. Reuse its backend/database; Task 32 completion is not assumed.
2. Use command-line Android tools and a physical Pixel 10. Exclude Android Studio, emulator, AVDs and system images. No NDK or CMake requirement was identified.
3. Retain Node 22.23.4, npm 10.9.9 and Git 2.49.0. Install Temurin JDK 21 ZIP under the user profile. Configure user variables while preserving PATH.
4. Select Capacitor 8.6.3 as the Task 02 baseline and matching Ionic Vue/router 9.0.15 as candidates. Verify generated dependencies before installation. AGP/wrapper are project-managed; no global Gradle or Capacitor.
5. SDK packages: Platform-Tools 37.0.3, Platform 36 revision 2, Build-Tools 35.0.0. Android CLI 1.1.16919734 is provided through Command-line Tools 24.0; use --no-metrics and observed slash package syntax.
6. Ionic CLI 7.2.1 uses a dedicated user npm prefix. Preserve the existing default prefix and script execution policy; use .cmd launchers.
7. Future intended command: ionic.cmd cap run android -l --external. Initial compilation/installation must precede reload. Native changes may require sync/rebuild. Use trusted private connectivity and narrowly scoped firewall rules if needed. No public exposure or weakened TLS validation.
8. The user authorized the assistant to manage continuity documents on 2026-12-04. All other installation/configuration/implementation remains user-executed unless separately authorized.

Workflow: Vue/Ionic -> Vite web assets -> Capacitor WebView/native bridge -> Gradle and AGP -> debug APK -> ADB -> phone. The wrapper downloads the project-selected Gradle. Web HMR/Live Reload differs from rebuilding native code. Command-line builds are documented at https://developer.android.com/build/building-cmdline and Ionic Live Reload at https://ionicframework.com/docs/cli/livereload . The complete workflow is deferred, not verified.

## Task 02 decisions — 2026-12-04

- Preserve existing docs; scaffold in temporary nested folder, then transfer application entries after collision check and explicit approval. --no-deps did not prevent --capacitor integration from attempting installation; avoid assuming it skips all integration actions.
- Keep official starter's test/lint foundation. Pin Capacitor core/CLI/Android 8.6.3; retain generated frontend ranges and lock exact resolved versions. No Pinia/Colada required (optional peers).
- App name Stock Flow Mobile; identifier com.stockflow.mobile for local learning, publication ownership not established; webDir dist; no permanent server URL.
- Build with generated wrapper, JDK21, AGP8.13 and API36. Native compile succeeded without Studio/emulator or added SDK packages. Native execution stays in Task 03.
- Record unresolved tar/minimatch/glob audit findings. No supported correction demonstrated within queried constraints; do not silently override major versions. Official bundled template operation was reviewed and succeeded, which does not remediate vulnerable tar.
- User approved and executed Git initialization; no commit/remote. Ignore env/signing files, caches/build output and scaffold leftovers, retain wrapper/native source/lockfile.
- Use workspace TypeScript 5.9.3 in editor; do not suppress a diagnostic caused by editor 6.0.3 mismatch.

## Task 03 decisions — 2026-12-07

- Verify packaged app before Live Reload; inspect APK identity and package absence, then user installs and manually tests. Limit log collection to actual app PID; no device serial/personal inventory in docs.
- Use verified trusted-LAN Ionic command; distinguish USB installation from frontend LAN/WebSocket traffic. No Studio, emulator, firewall/profile changes or USB reverse needed. USB reverse remains unverified alternative.
- Explicitly register existing Capacitor integration to avoid unintended @latest installer. Restore aligned8.6.3; no force peer bypass. Write JSON without BOM in PowerShell 5.1.
- Test reversible template/CSS changes, restore, stop server, verify config/manifests, build/sync/native build/update and test packaged origin/offline local UI. No production server URL or network workaround retained.
- Keep runtime certification bounded to observed Pixel 10/current page. No lifecycle plugin/business features. Maintain audit concerns and expected build warnings.
## Task 04 decisions — 2026-12-07

User approved hybrid after alternatives/trade-offs. Router -> app/router; home -> features/home/pages; update bootstrap/router/component-test imports, preserve routes/markup/theme/native config. Keep centralized tests; no empty shared/infrastructure/features or new dependencies. Architecture/conventions docs record module/Vue/Ionic/state/TypeScript/import/testing/security rules, not automated boundary enforcement. Reuse everyday workflow doc. Detailed history outside AGENTS; roadmap index only known tasks because original 35-task plan missing. Automated/browser/packaged checks passed; original roadmap review/final Git pending.
### Task 04 closure decision — 2026-12-07

Roadmap source located, but retrieval lacked individual entries. User accepted this limitation; defer complete comparison, preserve known numbering and do not invent entries. Final Git evidence verified. Task 04 complete; retain all prior security/tooling limitations and do not start Task 05 automatically.
## Task 05 decisions — 2026-12-07 (in progress)

User delegated test management/configuration/execution to assistant. Keep Vitest/VTU/jsdom/Playwright and centralized tests. Add exact V8 provider5.1.2 matching installed Vitest; no production/native dependency. Common automatic unmount and explicit mock/global/environment restoration; test-specific TS check. Three meaningful home component checks, two browser entry routes; no fake production behavior or broad Ionic mocking. Coverage includes bootstrap/router rather than hiding gaps; no threshold. Docs-only async/mock examples. Native build verified; physical current smoke/user review pending. No phone/Git mutations by assistant.

Task 05 closure — 2026-12-07: final user packaged Android smoke confirmed. Testing foundation complete with documented limitations; earlier pending notes historical. No native deferral, production feature or Git mutation. Next Task 06 not started. See handovers/task-05.md.

Task06 (2026-12-08): approved four peer tabs under /tabs, retain Ionic page/outlet boundaries, feature-owned routes and feature-independent shared header/unavailable presentation. System dark palette plus matching-specificity application overrides; no manual theme store, UI library or native plugin. Keep unavailable capabilities truthful and add future More destinations only with actual use. Existing backend remains authoritative; security audit findings remain unresolved. See architecture.md/testing.md and Task06 handover.

Task07 approved direction2026-12-08: USB + HTTPS local API connectivity. Actual port forwarding, service start, certificates/device trust and backend CORS still need explicit implementation approval. Fetch-based Task08 transport is proposed, not yet approved/implemented. Cookie+CSRF backend means token-storage scope remains conditional. See api-contracts.md.

Task07 approved2026-12-08: minimal Fetch-first Task08 HTTP/error design; no Axios or native fetch patch selected. Implementation remains future user-executed work. Cookie/CSRF, HTTPS trust/CORS and endpoint-specific retry prerequisites retained. See api-contracts.md.

Task07 closure2026-12-08: complete with documented limitations;40 source-reviewed HTTP actions, no runtime requests or code/config changes. User approved documentation-only verification, USB HTTPS, Fetch-first and Task09 Authentication & Secure Session Handling. See api-contracts.md and handovers/task-07.md. Next Task08 HTTP Client & Centralized Error Handling, not started.

Task08 closure2026-12-08: complete with documented limitations.139 Vitest(131HTTP/8component),8browser and user42targeted backend tests pass; actual browser/packaged HTTPS expected401, debug/release trust separation, hook removal and clean packaged smoke verified. Approved backend Development GET-only CORS; no auth/business integration/dependencies. Strict debug HTTP-disabled config means previous LAN HTTP LiveReload not reverified. Next Task09 Authentication & Secure Session Handling, not started. See handovers/task-08.md.

Task08 closure correction: verification/report ready, but do not mark complete until user accepts or resolves LAN HTTP LiveReload compatibility. Approved strict debug trust forbids HTTP, unlike prior LAN workflow; user disposition pending. Earlier closure wording superseded by this note and current project-status/task-08 report.

Task08 accepted closure2026-12-08: user explicitly deferred HTTPS LiveReload setup and accepted packaged builds as the verified workflow for now. Task08 complete with documented limitations; earlier pending-disposition notes are historical/superseded. Retain strict debug HTTPS trust; do not claim LAN HTTP/HTTPS LiveReload verified under new configuration. Next Task09 Authentication & Secure Session Handling, not started. See docs/handovers/task-08.md (handovers/task-08.md within docs).
## Task09 closure — 2026-12-09

Task09 Authentication & Secure Session Handling complete within revised approved first-login scope. User verified packaged admin login, Continue to Home/tabs, form/Back/password cleanup; USB HTTPS restored. Source/config reviewed, no credentials captured.207 Vitest/17browser/typecheck/lint/coverage pass;42targeted backend tests pass0fail/skip. User build241modules39.19s/sync0.086s/native24s94tasks/installSuccess. Synthetic browser checks are not real cookie/native tests. No new dependencies/Pinia/native storage/global session/guards/renewal/logout/permission UI. Existing audit/warnings and HTTPS LiveReload deferral retained. Task09 uncommitted atop Task08 HEAD60c0935; user commands edits/preexisting backend stock-count work preserved. Next Task10 Session Lifecycle & Authentication State, not started. See handovers/task-09.md (docs/handovers/task-09.md from root). Earlier Task09 pending/unverified notes are historical, superseded by closure/current status.
## Task10 scope approved — 2026-12-09

User approved a single application-owned Vue-reactive session owner (no Pinia), explicit state transitions, startup GET /me validation of any existing browser-managed cookie without adding credential persistence, centralized login/logout/current-context protected401 handling,403/login-failure separation, stale/duplicate guards, authentication-only guards for all /tabs routes and cached-user cleanup. Task11 retains permissions. Startup/foreground network uncertainty blocks protected presentation with Retry rather than asserting authenticated/invalid credentials.

User approved a non-sensitive pending-logout marker only (no password/token/cookie/profile persistence), so failed remote logout clears local identity and blocks automatic session restoration across reopening until logout reconciliation. HttpOnly cookies cannot be deleted by app JavaScript; remote success remains necessary for confirmed sign-out. Backend logout updates security stamp and signs out, potentially affecting the account's other sessions; real-account logout verification requires separately scoped approval later.

Native foreground validation selected via official @capacitor/app; registry latest-8 metadata8.1.2 peer core>=8.0.0 compatible with installed8.6.3. No plugin installed yet; user will perform explicit guided dependency/native steps. No backend changes,refresh protocol,credential storage,permission-aware UI or HTTPS LiveReload remediation approved.

Fresh mobile baseline: typecheck/lint pass,207 Vitest/16files pass4.22s,17 browser/5files pass9.0s with1worker/synthetic API.42targeted backend tests are Task09 evidence, not rerun as Task10 baseline; backend source unchanged. Existing tooling audit5moderate/1high from Task08 remains unresolved, no fresh audit/remediation claim. Mobile clean main HEADaa580f4 Authentication integration, matching origin/main at review; historical Task09 uncommitted notes superseded. Backend main8dfd7aa dirty stock-count work/approved prior Program.cs CORS preserved. Task10 in progress; state model is next user implementation step. Test/document delegation persists.

## Task10 closure — 2026-12-10

Task10 complete within approved scope with documented limitations. See docs/handovers/task-10.md
(from docs, handovers/task-10.md).398unit/26files,28synthetic browser/typecheck/lint pass;
coverage94.31%statements/96.31%branches/87.30%functions/94.74%lines. User build254modules25.88s,
sync0.397s App8.1.2, native1m2s124tasks/installSuccess; packaged login/Home,
background/resume/logout/Back protection confirmed over USB HTTPS. Physical process-reopen,
network interruption and timed expiry not separately verified. No credential persistence,
renewal/backend changes/permission UI. Existing audit5moderate1high and warnings remain;
HTTPS LiveReload deferred. Task10 unstaged/uncommitted; backend preexisting work preserved.
Next Task11 Authorization & Permission-Aware Navigation, not started. Earlier pending notes historical.