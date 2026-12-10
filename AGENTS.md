# Stock Flow Mobile — Agent Instructions

## Mandatory co-development

Hands-on learning project: user executes installation/configuration/source edits/moves and verification. Each logical step: explain objective, concepts, alternatives/trade-offs, exact files/commands/code and important arguments; describe expected result; ask user to act; wait; review before continuing. Explain failures and guide smallest justified correction. Do not implement autonomously or provide all steps at once.

Read-only inspection permitted. Do not create/edit/move/delete source, install dependencies, change environment/system/device/network settings, execute implementation/build/device-modifying commands or alter Git without explicit authorization. Authorization is scoped. User explicitly authorized assistant continuity-document management on 2026-12-04; persists for documentation only.

## Context and architecture

Mobile warehouse/inventory app reuses Stock Flow ASP.NET Core API/PostgreSQL/rules/auth. No duplicate backend/authoritative business logic. Do not modify C:\Sites\stock-flow without approval. Web project last reported Task 32; verify status/contracts before relying on subsequent work.

Read README, docs/project-status.md, architecture.md, development-conventions.md, development-environment.md, everyday-development.md, technical-decisions.md, roadmap.md and relevant handover/history. Historical handovers are not current status.

Approved hybrid: app composes routes; features own capabilities; theme styles. Actual app/router and features/home/pages/HomePage.vue. Shared/infrastructure future boundaries, not empty folders. Shared must not import features; infrastructure must not import presentation; deliberate cross-feature contracts/no cycles/unjustified DI/generic bases/barrels. Preserve Ionic router/IonPage/IonRouterOutlet, identity/routes/theme/assertions. Add dependencies/abstractions only for concrete needs.

Composition API/script setup TypeScript, typed contracts, descriptive names, explicit state ownership. Keep strictness. Vue mount, Ionic page visibility and Android/Capacitor lifecycles differ; retained pages may not remount. No demonstration Pinia/auth/API/native/storage. Task 05 owns dedicated testing foundation; browser E2E is not Android E2E.

## Environment/security

Command-line Windows Android tools/physical phone; no Studio/emulator/AVD/system image or global Gradle/Capacitor. Project wrapper/local tools. Preserve npm.cmd/ionic.cmd execution-policy workaround/PATH/compatible versions. Capacitor core/CLI/Android selected 8.6.3 until investigated update approved. Workspace TS 5.9.3; no suppression of editor mismatch.

Preserve integrations.capacitor={} in BOM-free ionic.config.json; missing registration triggers @latest installer. PowerShell 5.1 UTF8 Set-Content inserts BOM; use UTF8Encoding(false). Android SDK launcher uses Android CLI; --no-metrics/observed help. No android init/agent resources without authorization.

Live Reload on trusted LAN; stop existing Vite before Playwright. Follow everyday-development.md. After reload restore source/config, sync/build/reinstall and verify packaged app; server stop alone insufficient. No permanent LAN IP/broad cleartext/public exposure/TLS bypass/disabled security. Frontend/VITE values public/no secrets; future secure token storage, least native permissions, backend authorization.

Keep unresolved dependency findings explicit; no force peer bypass/audit fix --force/arbitrary major overrides. No credentials/keys/device serials in docs/logs. Classify verified/failed/not applicable/deferred/not yet verified from evidence; build does not prove runtime.

## Continuity/Git

Task 04 complete with documented limitations; full-roadmap review deferred with user acceptance because individual entries were unavailable. Architecture and Git evidence verified. Read current report/status. Task 05 is now explicitly requested; see current status/handover. Detailed history in docs, not here; do not reconstruct missing roadmap.

Git initialized in mobile project. No automatic stage/commit/merge/push/remote/history changes; verify actual status. Preserve ignore rules for secrets/machine paths/artifacts, retain source/native wrapper/lockfile. No new repo initialization without approval; never modify Stock Flow Git without authorization.
## Task 05 delegation and testing policy

On2026-12-07 user explicitly asked assistant to manage all tests to save time.
This authorizes focused test/test-tool edits, compatible coverage installation and
verification; it does not authorize unrelated production features, phone deployment
or Git writes. Keep meaningful behavior/assertions, no global broad mocks or sleeps.
Read docs/testing.md and handovers/task-05.md; Task 05 completed with
documented limitations and user-confirmed physical smoke. Future features get risk-appropriate automated checks,
not every test category mechanically. Tests don't prove backend security/native
plugin operation. Run typecheck (including tests), lint, unit, browser E2E and
coverage/build as relevant; never invent counts or hide gaps. Setup auto-unmounts;
restore modified globals/timers, fresh mutable state; Vitest and coverage versions
must match. No coverage threshold without user approval. Task06 not auto-started.

Task 05 closure: complete 2026-12-07; next Task 06 — Mobile Application Shell, Navigation & Themes. Do not start automatically. Preserve test/coverage conventions and limitations; historical pending notes superseded by current status.

Task06 closure (2026-12-08): complete with documented limitations. Current source includes four-tab app/layouts/MainTabs and features/home/products/inventory/more, shared header/unavailable presentation and system theme. Read project-status.md and handovers/task-06.md; earlier next-Task06 notes are historical. Task07 — Existing Stock Flow API Contract Review is next; do not start automatically. Test/document delegation persists; production/device/Git work remains user-controlled.

Task07 closure2026-12-08: complete with documented limitations;40 source-reviewed HTTP actions, no runtime requests or code/config changes. User approved documentation-only verification, USB HTTPS, Fetch-first and Task09 Authentication & Secure Session Handling. See api-contracts.md and handovers/task-07.md. Next Task08 HTTP Client & Centralized Error Handling, not started.

Task08 closure2026-12-08: complete with documented limitations.139 Vitest(131HTTP/8component),8browser and user42targeted backend tests pass; actual browser/packaged HTTPS expected401, debug/release trust separation, hook removal and clean packaged smoke verified. Approved backend Development GET-only CORS; no auth/business integration/dependencies. Strict debug HTTP-disabled config means previous LAN HTTP LiveReload not reverified. Next Task09 Authentication & Secure Session Handling, not started. See handovers/task-08.md.

Task08 closure correction: verification/report ready, but do not mark complete until user accepts or resolves LAN HTTP LiveReload compatibility. Approved strict debug trust forbids HTTP, unlike prior LAN workflow; user disposition pending. Earlier closure wording superseded by this note and current project-status/task-08 report.

Task08 accepted closure2026-12-08: user explicitly deferred HTTPS LiveReload setup and accepted packaged builds as the verified workflow for now. Task08 complete with documented limitations; earlier pending-disposition notes are historical/superseded. Retain strict debug HTTPS trust; do not claim LAN HTTP/HTTPS LiveReload verified under new configuration. Next Task09 Authentication & Secure Session Handling, not started. See docs/handovers/task-08.md (handovers/task-08.md within docs).
## Task09 closure — 2026-12-09

Task09 Authentication & Secure Session Handling complete within revised approved first-login scope. User verified packaged admin login, Continue to Home/tabs, form/Back/password cleanup; USB HTTPS restored. Source/config reviewed, no credentials captured.207 Vitest/17browser/typecheck/lint/coverage pass;42targeted backend tests pass0fail/skip. User build241modules39.19s/sync0.086s/native24s94tasks/installSuccess. Synthetic browser checks are not real cookie/native tests. No new dependencies/Pinia/native storage/global session/guards/renewal/logout/permission UI. Existing audit/warnings and HTTPS LiveReload deferral retained. Task09 uncommitted atop Task08 HEAD60c0935; user commands edits/preexisting backend stock-count work preserved. Next Task10 Session Lifecycle & Authentication State, not started. See handovers/task-09.md (docs/handovers/task-09.md from root). Earlier Task09 pending/unverified notes are historical, superseded by closure/current status.


## Current Task10 closure — 2026-12-10
Task10 complete within approved scope with limitations; read docs/handovers/task-10.md/current status.398unit/28browser/typecheck/lint/coverage pass; user build/sync/native install/login-Home/background-resume/logout-Back confirmed. App8.1.2 added; single Vue owner, marker-only intent, protected context adapter, auth-only guards/startup-foreground gate. No credential storage/renewal/backend changes/permission UI. Physical reopen/network/timed expiry unverified; audit/warnings/HTTPS LiveReload deferral persist. Task10 uncommitted, no automatic Git writes. Task11 Authorization & Permission-Aware Navigation next, not started. Tests/docs delegation persists; production/device/Git user-controlled. Historical pending notes superseded.
