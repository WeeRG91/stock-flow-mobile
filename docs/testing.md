# Testing foundation

Task 05, 2026-12-07. User authorized assistant management of tests/test configuration to save time. Production behavior and architecture unchanged. No native device action delegated. Read architecture.md and everyday-development.md for development/native workflow.

## Strategy and tools

Vitest 5.1.2 runs cases/assertions/doubles; Vue Test Utils 2.6.0 mounts Vue components; jsdom 30.1.3 simulates DOM; Playwright 1.65.2 controls real Chromium with Pixel viewport. @vitest/coverage-v8 5.1.2 is exact-matched to Vitest (verified registry peer). No competing runner, DOM environment, Pinia/API/native testing library added.

Use focused logic tests, component behavior tests, integration checks for cooperating modules, a few important browser flows and device verification for native risk. Pyramid is a guide, not quotas. Not every function needs a test or every feature every category; prioritize success/failure/empty/loading/auth/network/stale/duplicate submission/native cases appropriate to actual functionality. Mobile tests cannot prove backend authorization, stock consistency or transactions. No backend tests/rules duplicated.

Current application has no independent business logic or reactive interactions: no fake production function/button/composable was invented to generate tests. Component tests verify existing title/welcome/link; browser tests verify / redirect and direct /home plus visible content/link. External documentation is not fetched/clicked in tests.

## Organization and configuration

Keep tests/unit/HomePage.spec.ts (component tests) and tests/e2e/app.spec.ts. tests/unit/setup.ts registers enableAutoUnmount(afterEach). Future feature subdirectories only when tests exist. Name suites for subject and cases for observable behavior. Keep fixture data synthetic/local; add shared fixtures/builders only when duplication justifies them. No real credentials/tokens.

One vite.config.ts retains Vue/legacy plugins and @ alias. Vitest includes only tests/unit/**/*.spec.{js,ts}, excluding Playwright by positive selection; jsdom/globals retained. Explicit isolate, clearMocks, restoreMocks, unstubGlobals/Envs enable isolation; no blanket Ionic mocks/global fake timers. Setup unmounts even after assertion failure. Global APIs are available for starter compatibility, but new tests explicitly import test/expect/hooks. tsconfig.test.json includes source/unit/setup and inherits aliases/strictness; npm run typecheck covers app, unit/support and E2E. No duplicate Vite/Vitest config.

jsdom has no real layout/paint/Android WebView. Ionic imported Vue components mount for these content checks without global IonicVue registration. Full app registers IonicVue in main.ts; add plugins/router only where test behavior requires them. Avoid global stubbing of Ionic/custom elements/shadow DOM: it can hide real output. IonPage/navigation retention, transitions, safe areas and native Back require browser/device scope. Typechecking isn't performed by Vitest execution alone.

## Test APIs and isolation

Arrange inputs/environment; Act via public operation; Assert observable result. describe groups cases; test/it declares behavior; expect uses meaningful matchers. toBe exact scalar; toEqual structured value; arrayContaining required subset. test.each parameterizes genuine cases (E2E uses two entry paths). beforeEach fresh arrangement, afterEach cleanup; beforeAll/afterAll suite resources only when not mutable per-test state.

mount renders real imported children; shallowMount stubs children for deliberate narrower scope. wrapper.get requires element, find allows absence assertion, props supplies inputs, emitted inspects outputs, trigger/setValue exercise interactions, unmount releases component. Current page has no forms/events/conditional branches to invent. Router tests should create fresh router/history; never share mutable singleton across cases casually. Browser contexts isolated by Playwright; locator assertions auto-wait. No sleep/retry increase to mask instability. Tests repeated with shuffled seeds 41/97: 3 pass each.

## Async/reactivity teaching example (documentation only)

Vue batches rendering: ref/reactive changes schedule work; computed derives values. After updating a ref, await nextTick before asserting its DOM. For example, in a future test-only harness:

```typescript
// Concept only; not a new production component:
label.value = 'Updated';
await nextTick();
expect(wrapper.get('span').text()).toBe('Updated');
```

Await wrapper.trigger()/setValue() for their scheduled Vue update. Await an owned promise directly when available; flushPromises helps flush already-resolvable promise callbacks, not finish arbitrary network requests/timers. nextTick alone does not await HTTP. Never replace deterministic synchronization with fixed waits. Current static page assertions need no artificial async delay. Async educational code not counted as executed tests.

## Doubles/mocks and native boundaries

Stub returns controlled response; spy observes calls (optionally substitutes); mock encodes controlled behavior/expectations; fake is a simpler working substitute such as in-memory storage. vi.fn makes test function, vi.spyOn observes object method, vi.mock substitutes a module (hoisting matters). Prefer application-owned transport/storage/clock/native boundary; avoid mocks of the behavior under test.

Clear removes call history; reset also resets implementation; restore returns spied properties to originals. restoreMocks doesn't reset every vi.fn/module mock; set implementations per test as needed. Restore vi.stubGlobal/Env with configured options; manually assigned globals need explicit cleanup. Fake timers only for real time-dependent behavior and restore real timers afterward; unmount/clear listeners/complete or cancel async work. No permanent fake-clock/global fetch/Ionic mocks here.

Documentation-only example for a future owned adapter: const send=vi.fn().mockResolvedValue(result); inject send into caller, await caller, assert result/calls; don't add production adapter merely to demonstrate this. Mock native success/denial/unavailable/cancel/error paths when camera/scanning/secure storage/SQLite/connectivity/lifecycle/push/biometric features actually exist. JS mocks cannot establish bridge, plugin availability, real permission/device functionality: validate installed implementation on physical phone. No Appium/emulator/native plugin added.
## Coverage and commands

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test:unit
npm.cmd run test:unit:watch
npm.cmd run test:unit -- tests/unit/HomePage.spec.ts
npm.cmd run test:unit -- tests/unit/HomePage.spec.ts -t 'renders the application title'
npm.cmd run test:coverage
npm.cmd run test:e2e
npm.cmd run build
```

Once commands terminate and return pass/fail; watch stays running for editing (Ctrl+C to stop; script reviewed, interactive watch not exercised in Task 05). File/name filtering executed: targeted run 1 pass/2 intentionally skipped, not skipped full-suite coverage. No combined runner/CI added. Execute checks sequentially, stop on failure. E2E starts Vite on5173; stop other project Vite servers before it. No external API or real data needed.

V8 provider installed exactly5.1.2 with matching Vitest peer; no other existing dependency upgrades requested. Includes all src TS/Vue, excludes only declarations, not legitimate uncovered logic. Reports console, coverage/index.html and coverage/coverage-summary.json. /coverage and existing Playwright artifacts ignored; test sources eligible. No thresholds enforced or approved; don't chase100%.

Observed report: statements9/15 (60%), branches6/6 (100%), functions8/9 (88.88%), lines7/13 (53.84%). HomePage100% counters; App.vue/main.ts/app/router0% execution. Home tests don't mount application composition. Browser E2E separately exercises routes but its coverage isn't merged. Vue-compiled render functions/branches contribute counters; 100% branch counter is not all UI/native/business cases. Relevant gaps are startup/router shell, not justification for meaningless mocks/tests. CSS/layout/native behavior and test quality not measured. Statement counts show executed code units, branch alternatives, function entries and executable lines; high percentage doesn't prove useful assertions. Generated report may vary with source/provider upgrades.

## Verification record and troubleshooting

Baseline user results: app types/lint/build passed;1 component test,1 browser E2E, no failures/skips reported. Final assistant runs: app/unit/E2E types and lint pass;3 component tests/1 file;2 browser E2E/1 file, no failures/skips in full runs; repeatability2 seeds pass; coverage3 pass; production build pass; sync pass; native assembleDebug pass. Prior warnings retained: __dirname native-loader future change, Ionic missing source map, large chunks, flatDir. Tool host NO_COLOR/FORCE_COLOR warnings affect output only. npm install reported same6 findings (5 moderate,1 high); not remediated by coverage install.

Native tool shell initially lacked JAVA_HOME (host environment, not source defect). Retried with documented JDK/SDK variables only in that process; build passed94 tasks (24 executed/70 up-to-date). No persistent environment/system changes. APK remains4,828,294 bytes at android/app/build/outputs/apk/debug/app-debug.apk. No deployment by assistant; subsequent Task05 user confirmation covers current packaged smoke, recorded separately from Task04.

Native workflow stays in everyday-development.md. No production source/native config/dev URL changes; test settings only. Browser E2E isn't native verification. User subsequently confirmed packaged app smoke after update instructions; no native deferral used.

Official references: https://vitest.dev/guide/coverage.html ; https://vitest.dev/config/setupfiles.html ; https://test-utils.vuejs.org/api/ ; https://test-utils.vuejs.org/guide/advanced/async-suspense.html ; https://playwright.dev/docs/locators .
## Task 06 verification update — 2026-12-08

Current component suite:8 tests/4 page files, real shared header/placeholder children included. Home starter assertions intentionally replaced by application introduction/unavailable-feature assertions. Products/Inventory test titles and truthful unavailable content; More title and no available actions. Browser app.spec.ts covers redirects, peer navigation/return, direct More entry and one selected tab. Inactive Ionic9 tabs omit aria-selected, so use selected:false semantics instead of requiring a literal false attribute.

Additional browser files: theme.spec.ts verifies actual rendered page/text/toolbar/selected-tab colours across live light-dark-light media changes; layout.spec.ts checks320px/768px fit/no horizontal content overflow and44px tab targets; keyboard.spec.ts checks Tab focus, visible focus-layer styling and Enter navigation. Theme/layout selectors cross Ionic shadow DOM only where rendered style/layout is the behavior; review those selectors after Ionic upgrades. No sleeps, fake API or broad mocks. Run npm.cmd run test:e2e -- --workers=1 on this host after stopping Ionic: concurrent navigation runs timed out; serial checks pass without longer timeouts. Browser tests remain distinct from physical Android verification.

Coverage generation passes with8 tests: statements51.35%(19/37), branches42.85%(6/14), functions47.82%(11/23), lines48.57%(17/35). Task05:60/100/88.88/53.84%. Pages/shared components100%; startup/root/router/MainTabs remain uncovered in component coverage although navigation is exercised in browser. No report merging, new exclusion, threshold or coverage-only tests. Native safe areas/theme/Back are user-observed on Pixel10; no native automated E2E or comprehensive accessibility/device compatibility claim.
## Task08 final tests and scope

139 Vitest cases across12files:131 pure HTTP/config/executor/composition tests across8files and8 existing page component tests across4files. Separate final Playwright8cases/4files pass4.8s with1worker after diagnostic removal. Typecheck/lint pass. Backend user ran targeted AuthenticationConfigurationTests/EndpointAuthorizationTests/ProductsEndpointTests/WarehousesEndpointTests:42 pass/0fail/0skip,4.7s; no full backend/React suite claim. CORS Development/runtime verified separately because existing backend test factory uses Testing.

HTTP tests inject synthetic Fetch/Response; timeout tests use fake timers/controlled aborts, never real backend. Coverage of config origin safety/query/body/headers/error metadata/HTTP vs network/invalid response/pre-abort/deadlines/body read/cleanup/no retry and environment composition. Tests restore globals/env/modules/mocks/timers. Generic unknown return intentionally avoids false runtime DTO validation.

V8 final: statements87.33%(131/150),branches91.47%(118/129),functions68.42%(26/38),lines86.98%(127/146). HTTP statements99.11%(112/113),branches97.39%,functions100%,lines99.09%. Remaining executor post-body abort guard/first-abort path and empty/filtered metadata branch; main/App/router/MainTabs gaps remain. No thresholds/exclusions added, browser/device coverage not merged. Real phone401 verifies transport only, not sessions/business/auth. Source/dist/copied assets searched for temporary hook absence. Release manifest/resource merge excludes ignored development cert; actual release APK not published.
Task09 UI verification update2026-12-08: user added LoginPage, top-level /login route and More Sign in link. Component-local pending/error/verified-user state, password cleanup on completion/leave/unmount, abort and stale-result guards; success requires verified me then Continue to Home. Typecheck/lint pass.207 Vitest cases/16files pass, including12 LoginPage cases.17 browser cases/5files pass8.5s, including9 auth cases; synthetic Fetch interception only, no real account/API authentication. Back locator corrected from Back to Ionic's observed accessible name back; no production workaround/timeouts changed. Browser confirms actual Ionic route leave/re-entry clears password and direct-entry fallback Back works. Unit lifecycle boundary mocked narrowly; real Ionic components retained.

Coverage207pass: statements91.77%(212/231),branches94.6%(193/204),functions79.66%(47/59),lines91.62%(208/227). No thresholds/exclusions introduced; startup/root/router/MainTabs unit gaps remain, browser coverage separate. Packaged build/device authentication, new credentialed CORS backend regression and real cookie/CSRF interoperability remain pending. No login request or development-account use authorized/performed yet. Task09 remains in progress.
## Task09 closure — 2026-12-09

Task09 Authentication & Secure Session Handling complete within revised approved first-login scope. User verified packaged admin login, Continue to Home/tabs, form/Back/password cleanup; USB HTTPS restored. Source/config reviewed, no credentials captured.207 Vitest/17browser/typecheck/lint/coverage pass;42targeted backend tests pass0fail/skip. User build241modules39.19s/sync0.086s/native24s94tasks/installSuccess. Synthetic browser checks are not real cookie/native tests. No new dependencies/Pinia/native storage/global session/guards/renewal/logout/permission UI. Existing audit/warnings and HTTPS LiveReload deferral retained. Task09 uncommitted atop Task08 HEAD60c0935; user commands edits/preexisting backend stock-count work preserved. Next Task10 Session Lifecycle & Authentication State, not started. See handovers/task-09.md (docs/handovers/task-09.md from root). Earlier Task09 pending/unverified notes are historical, superseded by closure/current status.
