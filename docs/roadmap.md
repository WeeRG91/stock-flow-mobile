# Roadmap — verified task boundaries

Current2026-12-09. Earlier tasks retain their own handovers; this is a continuity index, not reconstruction of the unavailable original35-task list.

| Task | Title | Status |
|---|---|---|
|01|Lightweight Android Development Environment Setup|Complete with limitations|
|02|Ionic Vue Project Initialization & Capacitor Configuration|Complete with limitations|
|03|Physical Android Device Testing & Capacitor Live Reload|Complete with limitations|
|04|Project Architecture & Continuity Documentation|Complete; original full-roadmap comparison accepted deferred|
|05|Automated Testing Foundation|Complete with limitations|
|06|Mobile Application Shell, Navigation & Themes|Complete with limitations; Phase1 complete|
|07|Existing Stock Flow API Contract Review|Complete with limitations; static review/runtime deferred by agreed scope|
|08|HTTP Client & Centralized Error Handling|Complete; HTTPS LiveReload deferred with user acceptance|
|09|Authentication & Secure Session Handling|Complete within revised first-login scope; see task-09 handover|
|10|Session Lifecycle & Authentication State|In progress; scope/architecture approved2026-12-09|
|11|Authorization & Permission-Aware Navigation|Not started|
|12–35|Original entries unavailable|Not reconstructed or assigned|

Original reference: ChatGPT Compare Vue React, https://chatgpt.com/c/6b11179c-338c-83eb-8a34-708a85324717 . Retrieved heading described35 preliminary tasks/five phases but individual entries unavailable. User accepted deferring full comparison during Task04. Task07 request independently supplies Phase2 Tasks07–11. No missing titles inferred.

Approved2026-12-08: maintain numbering/sequence, Task09 reflects actual cookie authentication rather than assumed access/refresh tokens. USB+HTTPS and Fetch-first are design approvals. Any backend CORS/certificate/auth adaptation requires separately scoped explicit approval; no intermediate numbered task invented automatically. Task08 isolates transport/error work and has a visible live-connectivity checkpoint.

Core reads depend on transport/auth/session/permission foundation; operational writes depend on exact concurrency/replay contracts. Counts/adjustments wait for completed public backend count integration; barcode resolution/offline/push need verified contracts, biometrics never substitutes for server session. Do not introduce planned features solely to fill the original task count. See api-contracts.md and handovers/task-07.md. Task08 not started automatically.
Task08 closure2026-12-08: complete with documented limitations.139 Vitest(131HTTP/8component),8browser and user42targeted backend tests pass; actual browser/packaged HTTPS expected401, debug/release trust separation, hook removal and clean packaged smoke verified. Approved backend Development GET-only CORS; no auth/business integration/dependencies. Strict debug HTTP-disabled config means previous LAN HTTP LiveReload not reverified. Next Task09 Authentication & Secure Session Handling, not started. See handovers/task-08.md.

Task08 closure correction: verification/report ready, but do not mark complete until user accepts or resolves LAN HTTP LiveReload compatibility. Approved strict debug trust forbids HTTP, unlike prior LAN workflow; user disposition pending. Earlier closure wording superseded by this note and current project-status/task-08 report.

Task08 accepted closure2026-12-08: user explicitly deferred HTTPS LiveReload setup and accepted packaged builds as the verified workflow for now. Task08 complete with documented limitations; earlier pending-disposition notes are historical/superseded. Retain strict debug HTTPS trust; do not claim LAN HTTP/HTTPS LiveReload verified under new configuration. Next Task09 Authentication & Secure Session Handling, not started. See docs/handovers/task-08.md (handovers/task-08.md within docs).
## Task09 closure — 2026-12-09

Task09 Authentication & Secure Session Handling complete within revised approved first-login scope. User verified packaged admin login, Continue to Home/tabs, form/Back/password cleanup; USB HTTPS restored. Source/config reviewed, no credentials captured.207 Vitest/17browser/typecheck/lint/coverage pass;42targeted backend tests pass0fail/skip. User build241modules39.19s/sync0.086s/native24s94tasks/installSuccess. Synthetic browser checks are not real cookie/native tests. No new dependencies/Pinia/native storage/global session/guards/renewal/logout/permission UI. Existing audit/warnings and HTTPS LiveReload deferral retained. Task09 uncommitted atop Task08 HEAD60c0935; user commands edits/preexisting backend stock-count work preserved. Next Task10 Session Lifecycle & Authentication State, not started. See handovers/task-09.md (docs/handovers/task-09.md from root). Earlier Task09 pending/unverified notes are historical, superseded by closure/current status.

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