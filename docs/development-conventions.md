# Development conventions

Discussed and accepted progressively in Task 04. Future examples are not implemented modules.

## Components/reactivity

Vue 3 Composition API with script setup lang=ts, descriptive PascalCase filenames, typed props/emits and explicit inputs/events. Route pages end in Page.vue and coordinate screens; feature components serve a focused capability; shared components are feature-independent; layouts arrange reused structure when justified. Keep current HomePage intact; no trivial markup extraction. Prefer descriptive domain names over Manager/Helper/Common/DataService.

ref holds a reactive value, including replaceable objects; reactive suits cohesive object state. computed derives values without duplicate synchronized state. watch performs side effects for explicit changes; watchEffect automatically tracks dependencies accessed synchronously. Avoid broad hidden effects and watchers for derivable values. Lifecycle hooks set up/clean up component work. Props flow in, emits communicate events, slots accept caller content, template refs provide DOM/component access only when needed. Props are read-only inputs.

Own local interaction state locally. Extract cohesive/reusable reactive behavior to useSomething.ts when justified. Composable calls usually create independent instances; module-level reactive sharing must be intentional. Cleanup timers/listeners/cancellation. Plain API functions returning promises need not be composables.

## State

Local state belongs to one interaction; derived state uses computed; feature state stays feature-owned until consumers justify sharing. Shared application state may justify Pinia when approved. Server state has staleness/loading/error/invalidation concerns. Persistent state needs deliberate storage/expiry/security.

Future session/current-user/permissions/selected warehouse/preferences may justify focused stores, not one global store. UI permission state never replaces API authorization. No Pinia install/empty stores/persistence abstraction in Task 04.

## Ionic lifecycle

IonApp is root; IonPage is routed page root; IonRouterOutlet manages transitions/stacks and can retain hidden pages. Preserve Ionic router integration/Android Back. onMounted may not rerun on retained-page re-entry. Appropriate Ionic page-enter hooks refresh visibility-dependent data; leave hooks pause visibility-only work. Hooks apply to route-mapped pages, not automatically child components.

Vue lifecycle concerns component mount/unmount; Ionic concerns page visibility; Android concerns foreground/background/recreation; Capacitor app events bridge native changes when relevant APIs/plugins are introduced. Android Home is not necessarily a Vue unmount/route change. No final navigation/auth/lifecycle infrastructure added.

## TypeScript

Retain TS 5.9.3 strict/noEmit/isolatedModules configuration; no arbitrary migration. skipLibCheck skips declaration internals, not app checking. Vite compiles/bundles; vue-tsc typechecks. Choose workspace TS in editor, do not suppress a TS6 editor mismatch. Vite __dirname future-loader warning is separate.

Infer obvious locals, type meaningful boundaries. Interfaces suit object contracts; aliases suit unions/composed types (either can name objects; use context consistently). Unions express valid alternatives. null represents explicit absence; optional properties may be omitted. readonly restricts reference writes, not runtime mutation/freezing. Use unknown and narrowing/type guards for untrusted input. Generics preserve useful relationships, not speculative frameworks. Avoid any; existing lint disables no-explicit-any, so this is convention, not enforced policy.

Types erase at runtime; a response DTO is not validation. Request/response DTOs, client models, form input and view-derived data may differ. Do not invent contracts/schema dependencies before reviewing API requirements. Typed props/emits define component contracts without redundant local types.

## Testing

Keep tests/unit and tests/e2e. example.spec.ts is a component test despite folder name; moved import/unchanged assertion preserved. Future feature subdirectories or colocated tests are Task 05 decisions based on discoverability/tool globs, not preemptive moves.

Independent logic, composable cleanup, component interaction, store transitions, service contracts with substitutes, frontend integration, browser E2E and manual device/native integration have distinct scopes. Browser mobile viewport is not Android E2E. Do not weaken tests for restructuring. No complete new testing architecture added.

## References/workflow

- https://ionicframework.com/docs/vue/lifecycle
- https://vuejs.org/guide/typescript/composition-api.html
- architecture.md: module/import/infrastructure/security rules.
- everyday-development.md: existing verified commands and mandatory packaged restoration, not duplicated here.
## Task 05 testing convention update

Read testing.md for current authoritative detailed testing conventions/commands. tests/unit/HomePage.spec.ts supersedes example.spec.ts; automatic cleanup lives in tests/unit/setup.ts. Component/browser suites expanded without production features. Coverage and test-file typecheck added, no threshold. Do not copy native workflow here; everyday-development.md retained.
## Task 06 presentation and lifecycle conventions

Top-level tabs: IonPage, AppPageHeader(title), IonContent with ion-padding. Shared header has no Back control at tab roots; future detail pages use IonButtons/IonBackButton with an intentional defaultHref where deep links require a fallback. Header actions must represent actual capabilities. Do not wrap IonPage/outlets in a universal abstraction.

System preference controls appearance; Ionic variables handle framework styling, sf-* handle semantic application colours, scoped CSS handles local layout. Retain native/system fonts and existing icon system. Max-width is a cap, not fixed width; avoid fixed content heights, nested scrolling, desktop tables and custom safe-area padding. Four labeled tabs retain decorative aria-hidden icons. Preserve keyboard focus indicator, touch targets, wrapping, contrast and reduced-motion preferences; no custom animation introduced. Browser checks are scoped checks, not accessibility certification.

FeatureUnavailable means capability not implemented, not an empty API result or network failure. Future data pages must distinguish loading (text plus appropriate Ionic spinner/skeleton and busy semantics), empty success (explanation and legitimate action), error (readable message and safe retry), and disabled/unavailable capabilities. Do not fake requests/delays or add unused generic state/notification components. Use alert/live announcements only when real changes warrant them; colour alone must not convey status.

Vue onMounted/onUnmounted tracks component existence. Ionic onIonViewWillEnter/onIonViewDidEnter track page entry before/after transition; onIonViewWillLeave/onIonViewDidLeave track departure. Retained tabs can stay mounted: returning may not rerun onMounted. Refresh future visibility-dependent data on page entry with deliberate cancellation/staleness rules; pause visibility-only work on leave and dispose resources on unmount. Native background/resume differs from page entry and needs real native events only when a capability requires them. No lifecycle subscriptions or custom Back handler needed for current static pages. Manual browser/Android history and app resume/recreation must be evaluated separately from tab selection.
## Task09 packaged authentication verification — 2026-12-09

Build -> cap sync android -> wrapper assembleDebug -> adb install -r remains user-executed. Keep backend localhost7167 HTTPS with jobs/seed/provisioning/demo flags disabled as above; restore adb reverse tcp:7167 tcp:7167 after reconnect and verify list. More -> Sign in using an existing approved development account -> verified identity -> Continue to Home/tabs observed successfully. Never send real credentials/cookie values to chat or logs. Local public certificate/env ignored; no TLS bypass. The account may remain authenticated in browser-managed cookies after leaving the page; no app-level logout/restore/expiry handling yet. Task10 must review actual backend/logout/CSRF behavior. Credentialed Development origin is https://localhost only; HTTP8100 login is unsupported. HTTPS LiveReload remains deferred.
