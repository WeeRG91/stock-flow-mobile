# Roadmap — verified task boundaries

Current2026-12-08. Earlier tasks retain their own handovers; this is a continuity index, not reconstruction of the unavailable original35-task list.

| Task | Title | Status |
|---|---|---|
|01|Lightweight Android Development Environment Setup|Complete with limitations|
|02|Ionic Vue Project Initialization & Capacitor Configuration|Complete with limitations|
|03|Physical Android Device Testing & Capacitor Live Reload|Complete with limitations|
|04|Project Architecture & Continuity Documentation|Complete; original full-roadmap comparison accepted deferred|
|05|Automated Testing Foundation|Complete with limitations|
|06|Mobile Application Shell, Navigation & Themes|Complete with limitations; Phase1 complete|
|07|Existing Stock Flow API Contract Review|Complete with limitations; static review/runtime deferred by agreed scope|
|08|HTTP Client & Centralized Error Handling|Next; Fetch-first approved, not started|
|09|Authentication & Secure Session Handling|User-approved title/scope adjustment from token-storage-specific title; not started|
|10|Session Lifecycle & Authentication State|Not started|
|11|Authorization & Permission-Aware Navigation|Not started|
|12–35|Original entries unavailable|Not reconstructed or assigned|

Original reference: ChatGPT Compare Vue React, https://chatgpt.com/c/6b11179c-338c-83eb-8a34-708a85324717 . Retrieved heading described35 preliminary tasks/five phases but individual entries unavailable. User accepted deferring full comparison during Task04. Task07 request independently supplies Phase2 Tasks07–11. No missing titles inferred.

Approved2026-12-08: maintain numbering/sequence, Task09 reflects actual cookie authentication rather than assumed access/refresh tokens. USB+HTTPS and Fetch-first are design approvals. Any backend CORS/certificate/auth adaptation requires separately scoped explicit approval; no intermediate numbered task invented automatically. Task08 isolates transport/error work and has a visible live-connectivity checkpoint.

Core reads depend on transport/auth/session/permission foundation; operational writes depend on exact concurrency/replay contracts. Counts/adjustments wait for completed public backend count integration; barcode resolution/offline/push need verified contracts, biometrics never substitutes for server session. Do not introduce planned features solely to fill the original task count. See api-contracts.md and handovers/task-07.md. Task08 not started automatically.