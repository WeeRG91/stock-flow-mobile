# Frontend architecture

Approved during Task 04 on 2026-12-07. Implemented structure and future boundaries are explicitly distinct. No dependency added.

## Choice and trade-offs

Use a hybrid of feature ownership and application/shared/infrastructure responsibilities. Technical layers are initially simple but scatter a feature across pages/services/stores. Pure features are cohesive but need common integration boundaries. This hybrid grows gradually; do not copy backend Domain/Application/Infrastructure/API projects into the frontend.

Stock Flow's backend remains authoritative for business rules, permissions, balances, reservations, movements, transfers, counts, adjustments and concurrency. Verify actual contracts and backend task status before integration; Task 32 completion is not assumed.

## Implemented structure

```text
src/
  app/router/index.ts
  features/home/pages/HomePage.vue
  theme/variables.css
  App.vue
  main.ts
  vite-env.d.ts
tests/
  unit/example.spec.ts
  e2e/app.spec.ts
```

- main.ts creates Vue, registers IonicVue/router, imports global Ionic CSS/system dark palette/theme variables and mounts after router readiness.
- App.vue contains IonApp/IonRouterOutlet, preserving the Ionic application shell/navigation stack.
- app/router composes routes using @ionic/vue-router; / redirects to /home. Route name Home and history base unchanged.
- features/home owns the existing landing page, not an implemented dashboard.
- theme owns design tokens/global theme customization. variables.css remains a starter comment; no final design implemented.
- vite-env.d.ts supplies Vite types. No business types, stores, services or composables yet.
- Tests retain centralized starter locations. Unit test imports moved page with unchanged assertion; browser test still visits / and checks starter text.
- Root Capacitor configuration and android native host/build project remain independent of Vue organization. Do not edit generated native integration files merely to reorganize TypeScript.

## Future boundaries (not created)

app assembles startup/routing/app-wide configuration. features/<capability> owns its pages/components/composables/state/models/services when needed. Auth/products/warehouses/inventory/stock-counts are future examples, not implemented modules.

shared contains genuinely reusable, feature-independent UI/behavior/types/utilities. infrastructure isolates HTTP/native/persistence implementation. Create directories only when responsibilities exist. No placeholders, generic base repositories/services, factories or DI container without need.

## Dependency rules

Application composition may import features/shared/infrastructure. Features may use appropriate shared capabilities and infrastructure services/contracts. Shared must not import specific features or app startup; infrastructure must not import presentation. Avoid cycles/unrestricted cross-feature internals; justify explicit cross-feature contracts.

Current direction: main.ts -> app/router -> features/home/pages/HomePage.vue. A product page may eventually call a focused API service; a reusable button must not import that page. Native scanning belongs behind a meaningful adapter rather than scattered plugin calls. No public API wrapper/barrel needed for current single page.

Dependency inversion helps with interchangeable implementations or test substitutes. A typed function parameter and ordinary composition can suffice; no mandatory interface per function/class. Services perform focused operations; repositories abstract collection access when justified. Do not mirror server repositories mechanically. Rules are conventions, not installed automated enforcement.

## Imports

Use relatives within a module, existing @/ alias across source boundaries, import type for type-only dependencies. Keep valid bootstrap-relative imports. Prefer named ordinary functions/types; retain framework/config defaults and Vue components. Avoid barrels hiding dependencies/cycles.

TypeScript @/* -> ./src/* matches Vite @ -> src. Vitest uses vite.config.ts. ESLint passed moved alias imports; future resolver changes still need checks. Playwright exercises the running app rather than resolving application source imports. TS-only aliases may typecheck yet fail at runtime; Vite-only aliases may build yet fail typechecking. Add no new alias unnecessarily.

## Future integration/security boundaries

HTTP: base URL, serialization, response handling, token attachment, cancellation, network failures and normalized transport errors. Feature logic interprets feature-specific results. No HTTP library or speculative DTO before reviewing real API contracts.

Native: focused adapters when they simplify contracts, contain platform differences or enable tests. Do not wrap every method without benefit. No demonstration camera/scanner/auth plugin.

Persistence: storage implementations, cache, local observations and future sync queues. Cached balances are not authoritative stock; no SQLite/offline/repository implementation yet.

Frontend VITE values bundled in assets are public: never secrets. Build-time config is baked into artifacts; runtime configuration needs explicit loading/validation. Distinguish computer/browser/phone networking. Future sensitive tokens require suitable secure native storage, not localStorage. Backend authorization independent of UI; least-privilege permissions, development data, no TLS bypass/public exposure or permanent Live Reload URL/broad cleartext. Preserve everyday-development.md restoration procedure.

## Evolution

Move one responsibility at a time; update imports/tests and verify. Preserve routes, Ionic semantics, identity, theme, native config and assertions. No architecture checker/new testing foundation in Task 04; Task 05 owns testing foundation. See development-conventions.md, everyday-development.md and handovers/task-04.md.
## Task 06 current shell — 2026-12-08

This section supersedes the earlier single-page structure above. main.ts and App.vue retain bootstrap and root IonApp/IonRouterOutlet. app/router/index.ts composes /tabs with MainTabs.vue and children home/products/inventory/more; /, /home and /tabs redirect to /tabs/home. Each route owns an IonPage; MainTabs owns IonTabs, its outlet and labeled bottom bar. Tabs are peer navigation with independent future detail stacks, not a linear business workflow.

Actual pages: features/{home,products,inventory,more}/pages/*Page.vue. shared/components/AppPageHeader.vue composes IonHeader/Toolbar/Title with typed title; FeatureUnavailable.vue composes typed heading/description for Products/Inventory. Both are feature-independent; no universal page wrapper. Home has an application introduction; placeholders contain no fake operational data. More currently exposes no secondary destination. Future More detail routes need a real use and explicit Back convention, not roadmap-wide empty routes.

Theme remains src/theme/variables.css, loaded after Ionic dark.system.css. Stock Flow teal primary/light background, brighter dark teal and slate surfaces; sf-surface/text-muted/border provide semantic application colours. Dark root/ios/md selectors and repeated toolbar/tab mappings intentionally match Ionic palette specificity. No !important, manual theme persistence, store, font package or styling framework. Scoped page/component styles handle readable40rem width, wrapping, spacing and radius; IonContent owns scrolling. Ionic owns safe areas; no speculative native/padding overrides.
## Task08 implemented HTTP infrastructure

src/infrastructure/http now exists for10 focused configuration/request/response/error/execution/composition modules. Feature services will consume apiClient and validate unknown JSON against actual DTOs; no feature business integration added. Transport has no Vue/router/store dependency, no session ownership or automatic redirects. .env.local public HTTPS-origin config is ignored, .env.example reproducible placeholder, ImportMetaEnv optional property reflects missing runtime value. No Axios/native patch/schema library.

Request construction owns origin/API-prefix restriction, JSON/default headers, credentials:omit and redirect:error. Executor owns controller/deadline/cleanup and safe failure normalization; parseResponse owns once-only body and status/content checks; parseProblemDetails retains bounded validated fields/trace. Runtime module initialization validates env; factory injection supports isolated tests. No automatic retries. Keep future auth/CSRF/session layer deliberate rather than speculative bearer plumbing.
## Task09 implemented authentication boundary — 2026-12-09

features/auth owns contracts, unknown-response parsers, api service and LoginPage. /login is outside MainTabs; More links to it; success requires CSRF/login/matching authenticated me before Continue to Home. No shared feature imports or infrastructure-to-presentation dependency. HttpClientOptions explicitly allows omit/include, defaultomit; configured apiClient include, redirect:error and safe origin/prefix retained. Browser manages HttpOnly cookie; JS uses transient returned CSRF token, no credential serialization/native plugin.

CurrentUser is page-local verification state, cleared on Ionic leave/unmount with password and pending/error state; controller identity guards stale responses. Aborted request may still establish a server cookie. App-wide bootstrap/expiry/renewal/logout/resume/guards remain Task10; permission-aware UI Task11. Backend fixed60minute/nonpersistent cookie semantics unchanged. Packaged real admin login and Continue/Home verified, not persistence/logout/low-role matrix. Read handovers/task-09.md before lifecycle changes.


## Task10 session architecture
One injected app-owned Vue session manages verified identity, generations and per-authentication cancellation contexts. Features/auth owns state/API/intent/protected adapter; app composes clients/router/Capacitor lifecycle. Infrastructure imports no feature/navigation. Startup readiness/unknown validity gate keyed Ionic outlet. No Pinia or credential/profile persistence; marker-only logout intent. Future protected APIs use app/authenticatedApiClient and clear caches with session lifetime. Permissions remain Task11. See handovers/task-10.md.
