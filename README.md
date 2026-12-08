# Stock Flow Mobile

A hands-on mobile warehouse/inventory project complementing Stock Flow. Reuse its ASP.NET Core API, PostgreSQL database, business rules and authorization. No duplicate backend. Existing web Task32 completion is not assumed; do not modify C:\Sites\stock-flow without approval.

## Start here

- [AGENTS.md](AGENTS.md): mandatory user-executed co-development workflow.
- [Environment](docs/development-environment.md): observed toolchain/setup and historical addenda.
- [Current status](docs/project-status.md).
- [Testing foundation](docs/testing.md): commands, cleanup, coverage and scope limitations.
- [Architecture](docs/architecture.md), [conventions](docs/development-conventions.md), [roadmap status](docs/roadmap.md).
- [Everyday development](docs/everyday-development.md): verified commands, Live Reload and packaged restoration.
- [Decisions](docs/technical-decisions.md) and [history](docs/task-history.md).
- [Task 01](docs/handovers/task-01.md), [Task 02](docs/handovers/task-02.md), [Task 03](docs/handovers/task-03.md) handovers.

Task 03 completed 2026-12-07. Physical packaged app and LAN Live Reload verified on Pixel 10 Android 17/API37. Capacitor core/CLI/Android8.6.3; Ionic Vue/router9.0.15; Vue3.5.47; TypeScript5.9.3; Vite8.4.1. Native build: Gradle8.14.3/AGP8.13.0/JDK21, SDK24/36/36. Dependency security findings remain unresolved; read handovers before upgrades or release claims.

At project root: ionic.cmd serve --host=localhost for browser; ionic.cmd cap run android -l --external for verified trusted-LAN physical workflow after device/version/integration checks. Never expose dev server publicly. Stop Ionic server before Playwright; always restore packaged config, build, sync, native build and update app after Live Reload. Follow the detailed workflow rather than assuming stopping server alone is enough.

Checks: npm.cmd run lint, npm.cmd run test:unit, npm.cmd run test:e2e, npm.cmd run build. User runs individually and reviews results. Native wrapper builds from android. Git initialized but no staging/commit/remote performed. No Android Studio/emulator used.

Planned future stack includes Composition API, Pinia and progressive native capabilities. No backend/business/auth/offline features implemented yet. Task 04 complete with documented limitations; architecture/restructuring and final Git checks passed. Full roadmap comparison deferred with user acceptance. Task 05 complete with documented limitations: automated testing/coverage/native build and user-confirmed physical smoke passed. Next: Task 06 — Mobile Application Shell, Navigation & Themes; not started.

## Current frontend organization

main.ts -> app/router -> features/home/pages/HomePage.vue. App.vue retains the Ionic shell; theme stays at src/theme; tests centralized. See architecture/conventions for actual versus future boundaries, and [Task 04 report](docs/handovers/task-04.md) for verification evidence and accepted limitations. Exact commands remain in docs/everyday-development.md.


Task 05 adds npm.cmd run typecheck and npm.cmd run test:coverage. Coverage remains in ignored coverage/; component and browser coverage scopes differ. See [Task 05 completion report](docs/handovers/task-05.md). Existing native/Live Reload workflow is unchanged.

## Current Task 06 update — 2026-12-08

The four-tab shell and system light/dark theme are implemented. Current structure: app/router + app/layouts/MainTabs.vue, four feature pages and two shared presentation components. See current project-status.md and handovers/task-06.md; earlier next-task statements above are historical. Task06 is complete with documented limitations; Task07 — Existing Stock Flow API Contract Review is next and not started. Tests are delegated to the assistant; production edits/device deployment remain user-executed. Run browser checks with --workers=1 after stopping Ionic on this host.
[Task06 completion report](docs/handovers/task-06.md): final8 component/8 browser tests, coverage and user-confirmed packaged lifecycle checks. Initial foundation phase complete within documented scope.

## Current Task07 closure

Task07 complete with documented limitations. [API contracts](docs/api-contracts.md) contains40 reviewed HTTP actions, cookie/CSRF/session/permission/error/concurrency findings and approved USB HTTPS/Fetch-first direction. [Task07 report](docs/handovers/task-07.md) records evidence and Task08 prerequisites. Source analysis only; runtime API/device connectivity deferred under agreed documentation-only scope. Next Task08 HTTP Client & Centralized Error Handling, not started. Task09 approved title is Authentication & Secure Session Handling. Earlier next-task notes above are historical; project-status.md is current.

## Current Task08 closure

Task08 complete with documented limitations. [Task08 report](docs/handovers/task-08.md) records Fetch infrastructure,139 Vitest/8browser checks,42targeted backend tests and actual anonymous401 on browser/packaged phone HTTPS. Read [everyday development](docs/everyday-development.md) for ignored local env/public cert setup and USB reverse; release excludes debug trust. Existing LAN HTTP LiveReload not reverified under strict new debug network config. Credentials/session/CSRF remain next Task09 Authentication & Secure Session Handling, not started. No Task08 commit/push performed; user docs/commands.txt edits preserved.

Task08 closure correction: verification/report ready, but do not mark complete until user accepts or resolves LAN HTTP LiveReload compatibility. Approved strict debug trust forbids HTTP, unlike prior LAN workflow; user disposition pending. Earlier closure wording superseded by this note and current project-status/task-08 report.

Task08 accepted closure2026-12-08: user explicitly deferred HTTPS LiveReload setup and accepted packaged builds as the verified workflow for now. Task08 complete with documented limitations; earlier pending-disposition notes are historical/superseded. Retain strict debug HTTPS trust; do not claim LAN HTTP/HTTPS LiveReload verified under new configuration. Next Task09 Authentication & Secure Session Handling, not started. See docs/handovers/task-08.md (handovers/task-08.md within docs).
