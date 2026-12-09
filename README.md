# Stock Flow Mobile

Ionic Vue/Capacitor mobile warehouse application using the existing Stock Flow ASP.NET Core API. Backend business rules and authorization remain authoritative.

**Current2026-12-09:** Task09 Authentication & Secure Session Handling complete within the approved first-login scope. More -> Sign in -> CSRF/login/authenticated me -> Continue to Home works on the packaged physical Android device. App-wide session lifecycle is next Task10 and has not started; permissions follow in Task11.

- [Current status](docs/project-status.md) and [Task09 completion report](docs/handovers/task-09.md).
- [Agent/co-development instructions](AGENTS.md): user production/device/Git work; assistant tests/docs delegation.
- [Architecture](docs/architecture.md), [conventions](docs/development-conventions.md), [API contracts](docs/api-contracts.md).
- [Environment](docs/development-environment.md) and [everyday development](docs/everyday-development.md): local ignored env/public debug certificate, USB HTTPS, packaged builds.
- [Testing](docs/testing.md): typecheck/lint,207 Vitest and17 serial browser checks; browser auth synthetic, separate from physical login proof.
- [Roadmap](docs/roadmap.md), [decisions](docs/technical-decisions.md) and [history](docs/task-history.md).

Configured HTTP client uses browser-managed secure HttpOnly cookies and CSRF; no JWT, manual token persistence, Pinia or native storage plugin. Local login-page state does not establish app-wide lifecycle/authorization handling. No session restoration/expiry/renewal/logout orchestration implemented yet.

Use npm.cmd and ionic.cmd under Windows PowerShell. Commands: npm.cmd run typecheck, npm.cmd run lint, npm.cmd run test:unit, npm.cmd run test:coverage, npm.cmd run test:e2e -- --workers=1, npm.cmd run build. Stop any Ionic dev server before browser tests. Tests intercept authentication requests and never require a real account.

Packaged builds are the verified device workflow. HTTPS LiveReload explicitly deferred; prior LAN HTTP flow is incompatible with current strict debug trust and credentialed origin policy. Follow everyday-development.md; no Android Studio/emulator or TLS bypass. Debug certificate expires2027-01-22 and is local, not in Git.

Capacitor core/CLI/Android8.6.3, Ionic Vue/router9.0.15, TypeScript5.9.3, Vite8.4.1. Existing dependency audit findings5moderate/1high remain unresolved; no release-security claim. Git main contains Task08 commit60c0935; Task09 source/tests/docs remain uncommitted at closure. Original roadmap12–35 unavailable; do not reconstruct.
