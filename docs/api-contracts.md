# API contracts — incremental Task 07 review

Review date:2026-12-08. Status:Task07 complete with documented limitations, static analysis only. Backend C:\Sites\stock-flow, branch main, HEAD8dfd7aa; working tree has modified/untracked stock-count application/persistence/tests. Review working files as well as HEAD. No backend root AGENTS.md or task-status handover located in initial inventory; commit title alone does not establish a completed task number. Mobile foundation Task06 complete; known audit/coverage limitations retained.

## Agreed verification scope

User approved documentation-only verification: source/test-reference cross-checks and document consistency. No APK rebuild/device rerun solely for documentation, no new artificial tests or full backend regression run. Existing8 component/8 browser passes are Task06 evidence, not fresh Task07 results. Runtime requests/services require separate approval; none performed. No backend edits, dependencies, migrations, data writes or Git mutations authorized. Existing mobile documentation delegation persists.

## Architecture and representative product read

All four backend projects target net10.0. API references Application/Infrastructure; Application references Domain; Infrastructure references Application; Domain has no project reference. API owns HTTP/controller/policy/middleware; Application owns use cases/contracts/abstractions; Domain owns entities/rules; Infrastructure implements EFCore/PostgreSQL and other external dependencies. DI in API Program.cs registers handlers; Infrastructure/DependencyInjection.cs binds IProductReadService to ProductReadService.

GET /api/products/{id:guid}: API/Controllers/ProductsController.cs requires Catalog.Read, calls Application/Products/GetProductById/GetProductByIdQueryHandler.cs. Handler rejects empty Guid, calls IProductReadService.GetByIdAsync, throws ResourceNotFoundException for missing product. Infrastructure/Products/GetProducts/ProductReadService.cs uses StockFlowDbContext.Products, AsNoTracking, identifier filter and direct ProductDto projection, then SingleOrDefaultAsync with cancellation. It does NOT use IProductRepository for this read; that separate entity repository serves other use cases. Controller returns200. API/Errors/ApiExceptionHandler.cs maps request validation400 and missing404 to problem responses; unexpected failures return a safe500. Guid-constrained route makes malformed identifiers distinct from Guid.Empty validation.

ProductDto source Application/Products/GetProducts/ProductDto.cs: Guid Id, string Name/Sku, nullable string Description, bool IsActive. React types/api.ts represents id as string and description as string|null; JSON naming/serialization will be verified separately before recording synthetic wire examples.

React features/products/api.ts calls apiRequest with encoded identifier and optional AbortSignal. features/products/ProductDetailsPage.tsx uses useProduct, presents loading/not-found/error/content, and separately gates inventory balances using Inventory.Read. lib/apiClient.ts uses relative fetch, Accept:application/json and credentials:same-origin; unsafe methods request an antiforgery token, non-success responses become ApiError,204 returns undefined. This browser integration must not be copied as an assumed mobile bearer-token client.

Evidence: tests/StockFlow.API.Tests/GetProductByIdEndpointTests.cs includes active/inactive success, missing, empty/malformed identifier, anonymous, missing permission and safe server-error cases. Application tests check validation/cancellation/argument forwarding/missing/failure. Test source inspected; no passing execution claimed. GET /api/products currently returns an unpaginated array ordered Name then Id with no query filters in the action/read service; mobile list suitability requires later review.

Mobile implication: communicate only through HTTP contracts; never access PostgreSQL. Reuse server rules/policies, keep future HTTP transport independent of Vue pages, implement feature-specific services only when needed. Authentication/cross-origin cookie/antiforgery compatibility is still under review. Stock-count application files exist in working tree but no stock-count controller appeared in initial API controller inventory: end-to-end availability not established.
## Authentication and sessions: static findings

Source: API/Controllers/AuthController.cs; API/Authorization/AuthenticationRegistration.cs; API/Antiforgery/AntiforgeryRegistration.cs; API/Program.cs; Infrastructure/Identity/IdentityAccountService.cs; Infrastructure/DependencyInjection.cs; frontend/src/features/auth and lib/apiClient.ts, lib/antiforgery.ts.

Implemented: ASP.NET Core Identity application cookies. Non-generated API/Application/Infrastructure C# search found no JWT bearer, access-token or refresh-token implementation. No renewal endpoint discovered.

- GET /api/auth/csrf: anonymous allowed,200 requestToken/headerName; sets secure antiforgery cookie; no-store. Header X-CSRF-TOKEN. This request token is not an authentication access token.
- POST /api/auth/login: anonymous allowed but global antiforgery validation and login rate limiter apply. Required email/password; email format/max256.200 UserProfileDto, invalid credentials401; metadata also400/429/500.
- GET /api/auth/me: authenticated;200 CurrentUserResponse(id,email,displayName,roles,capabilities). Rechecks identifier/profile and evaluates capabilities through authorization policies; invalid/absent profile401.
- POST /api/auth/logout: authenticated plus antiforgery;204 no body. Updates user security stamp, clears sign-in cookie in finally; other sessions can be invalidated through subsequent stamp validation.

Auth cookie __Host-StockFlow.Auth: Path=/, HttpOnly, Secure Always, SameSite=Lax. Ticket fixed60 minutes, no sliding expiration. Sign-in isPersistent:false: session cookie, not guaranteed persistent mobile session. Security stamp interval zero, Identity validator retained. Authentication challenge/forbid use401/403 ProblemDetails rather than login redirects. CSRF cookie __Host-StockFlow.Csrf also HttpOnly/Secure/Lax/Path=/; unsafe methods require matching request-token header and cookie, including login.

Identity: unique email; password minimum15, no required character classes; lockout5 attempts/15 minutes. Sign-in rejects failed password checks and TwoFactorEnabled users; no supported2FA flow discovered. Do not infer account-disable semantics without further review.

React: shared fetch uses credentials:same-origin and obtains antiforgery token for each unsafe method. Login returns profile, clears query cache. Current-user401 becomes null and clears business queries/mutations; current-user query retries disabled, foreground60-second polling and refocus checks. Logout retries disabled, treats401 as already signed out, clears caches. No token-storage model to copy.

Static tests: AuthenticationConfigurationTests asserts scheme, secure cookie options, fixed expiry, stamp validation and problem responses. AntiforgeryEndpointTests/AntiforgeryValidationTests cover cookie/header/no-store and absent/mismatched/corrupt/different-user versus valid pairs. Test files inspected, not executed; no runtime login performed.

Mobile finding: cookie/CSRF architecture requires joint CORS/SameSite/TLS/cookie-transport review for packaged WebView versus separate API origin. Adding credentials:include alone is not a complete solution. No insecure workaround, JS extraction of HttpOnly cookies or invented refresh support. Task09 token-storage title may require an approved scope adjustment after connectivity review; preserve numbering. No auth/backend/plugin implementation or final transport decision yet.
## Authorization: source-verified preliminary mobile matrix

Sources: Application/Authorization/StockFlowRoles.cs and StockFlowPolicies.cs; API/Authorization/AuthorizationRegistration.cs and HttpCurrentUser.cs; API/Controllers/{Auth,Products,Warehouses,Inventory,Transfers,StockReservations,PurchaseOrders,GoodsReceipts}Controller.cs; Application/StockReservations/GetStockReservations and ReleaseStockReservation handlers; frontend/src/features/auth/usePermissions.ts. Static review, not runtime verification.

Six defined roles: Administrator, InventoryManager, PurchasingOfficer, PurchasingManager, WarehouseStaff, Viewer. Registered policies require authentication plus an allowed role; fallback requires authentication. Capabilities are evaluated policy names exposed by /api/auth/me, not a discovered custom permission-claim database. React can() checks membership in user.capabilities rather than mapping role names itself.

| Capability/purpose | Allowed roles in current registration |
|---|---|
| Catalog.Read: products/warehouses | All six defined roles |
| Inventory.Read: inventory and reservation reads | All six |
| Suppliers.Read, PurchaseOrders.Read, Transfers.Read | All six |
| Inventory.Receive; Transfers.Manage/Dispatch/Receive; StockReservations.Manage/Fulfill | Administrator, InventoryManager, WarehouseStaff |
| Suppliers.Manage; PurchaseOrders.Manage | Administrator, PurchasingOfficer, PurchasingManager |
| PurchaseOrders.Approve | Administrator, PurchasingManager |
| BackgroundJobs.Manage | Administrator |

Endpoint attributes enforce policies; several transfer/reservation/purchasing application handlers independently validate actor identity and HasPermissionAsync through ICurrentUser. HttpCurrentUser resolves identifier claim and delegates to authorization with resource:null. WarehouseId in reviewed inventory query is a filter, not evidence of user-specific warehouse entitlement. No warehouse membership restriction established in inspected policy/product/inventory paths; do not promise per-warehouse access isolation without a targeted future requirement/review. Domain lifecycle/resource checks remain separate from endpoint role checks.

In-progress discrepancy: five StockCounts.* constants and stock-count handlers exist in working tree, but their policies are absent from AuthorizationRegistration, absent from AuthController /me capability enumeration and no stock-count controller appeared. Constants/handler permission calls alone do not make a callable authorized stock-count API. Classify as under development, not ready for mobile. Complete source/wiring/contract review later in this task.

React type union usePermissions.ts omits PurchaseOrders.Read even though the backend registers and /me enumerates it; document as a client typing discrepancy, not an API authorization bypass. No code change made. StockCounts capabilities are likewise not presented by current /me.

401 means authentication is absent/invalid;403 means authenticated request lacks required permission. Hiding buttons or route guarding improves presentation only; server enforces access. Mobile should consume evaluated capabilities after authentication, keep business data out of inaccessible screens and react to401/403; no mobile permission guards implemented in Task07.

Evidence tests: AuthorizationPolicyTests covers role matrices/rejected users/fallback; EndpointAuthorizationTests includes anonymous, viewer writes/reads, unknown role and warehouse receiving; CurrentUserEndpointTests includes role capability results, role unions and authenticated-principal versus profile role behavior. Files inspected, no passing run claimed. Test matrices are not presumed complete for every newer policy.
## Initial read endpoint inventory and DTOs

All routes below are GET, no body, authenticated and policy-protected; no write-idempotency key or expected-version parameter. Static implementation ready for further integration assessment, subject to unresolved mobile cookie/TLS/CORS connectivity; runtime unverified.

| Route | Policy | Inputs |200 response | Failure paths |
|---|---|---|---|---|
| /api/products | Catalog.Read | None | ProductDto[] |401/403 auth; safe500 |
| /api/products/{id:guid} | Catalog.Read | Guid id | ProductDto |400 empty Guid;404 missing or unmatched malformed route;401/403;500 |
| /api/warehouses | Catalog.Read | None | WarehouseDto[] |401/403;500 |
| /api/warehouses/{id:guid} | Catalog.Read | Guid id | WarehouseDto |400 empty Guid;404 missing/unmatched route;401/403;500 |
| /api/inventory | Inventory.Read | pageNumber=1, pageSize=20, optional productId/warehouseId | GetInventoryResult |400 invalid filters/pagination;401/403;500 |

Evidence: corresponding API/Controllers; API/Contracts/Inventory/GetInventoryRequest.cs; Application/Inventory/GetInventory files; Infrastructure/{Products/GetProducts/ProductReadService,Warehouses/GetWarehouses/WarehouseReadService,Inventory/GetInventory/InventoryReadService}.cs. Warehouse detail handler class is GetWarehouseByIdQueryHandler but actual filename is Application/Warehouses/GetWarehouseById/IWarehouseByIdQueryHandler.cs. Tests: ProductsEndpointTests, GetProductByIdEndpointTests, WarehousesEndpointTests, GetWarehouseByIdEndpointTests, InventoryReadEndpointTests; static assertions include inactive products, empty arrays/pages, filters, invalid identifiers/pagination and computed quantities. Some endpoint metadata omits401/403 although enforced by auth; OpenAPI metadata is not the whole contract.

Catalogue lists return unpaginated arrays including inactive records; product order Name/Id, warehouse order Name/Id. No catalogue search/status/sort query or barcode lookup is exposed by these actions. Adding invented page/search parameters will not provide those features. Large-catalogue mobile loading is a readiness limitation, not evidence that pagination exists. Warehouse detail returns metadata, inventory lookup is separate.

Inventory is1-based offset pagination, pageSize1..100, offset guarded against int overflow. Optional Guid filters must not be empty; malformed binding returns400. Filters apply before count and page selection. Order ProductName, WarehouseName, InventoryId. Result items/pageNumber/pageSize/totalCount; no totalPages/cursor/sort/search/status fields. Out-of-range or no matches returns empty items with metadata, not necessarily404. Existing inventory rows only: no promise of synthetic zero rows for every product/warehouse pair. Count and page are separate queries without an explicit snapshot transaction in the reader, so do not promise a stable snapshot during concurrent changes.

ProductDto JSON fields: id/string Guid, name/string, sku/string, description/string|null, isActive/bool. WarehouseDto: id,code,name,location strings, isActive/bool. InventoryBalanceDto: inventoryId,productId,productName,sku,warehouseId,warehouseName,warehouseCode; quantityOnHand,quantityReserved,quantityAvailable integer numbers. Available is computed server-side as onHand minus reserved and serialized (explicit API test assertion). These int values fit JavaScript safe integer range; future long/decimal/version fields need separate precision assessment. Client must not authoritatively recalculate stock.

API uses controllers' System.Text.Json defaults; no global naming/enum converter override found in inspected API source. Web default camelCase is documented by Microsoft: https://learn.microsoft.com/en-us/dotnet/standard/serialization/system-text-json/customize-properties . Existing JSON test assertions and React types agree on camelCase. Do not extrapolate enum wire shape: inspect each actual DTO projection. OpenAPI registered with AddOpenApi and mapped only in Development; no runtime OpenAPI fetched.

Synthetic illustrative response (not captured data):

```json
{
  "items": [{
    "inventoryId": "11111111-1111-4111-8111-111111111111",
    "productId": "22222222-2222-4222-8222-222222222222",
    "productName": "Training item",
    "sku": "DEMO-001",
    "warehouseId": "33333333-3333-4333-8333-333333333333",
    "warehouseName": "Training warehouse",
    "warehouseCode": "DEMO",
    "quantityOnHand": 12,
    "quantityReserved": 5,
    "quantityAvailable": 7
  }],
  "pageNumber": 1,
  "pageSize": 20,
  "totalCount": 1
}
```

React services match exact routes and pass AbortSignal. Inventory builds URLSearchParams, uses query key with page/size/filters and a limited read retry (no retry for ApiError<500, failureCount<1 otherwise); cancellation/network error distinctions need mobile assessment. Future mobile should reset pagination on filter changes, prevent stale responses and treat empty success separately from network failures. No list/composable/client implemented.
## Validation and error contracts

Evidence: API/Errors/ApiExceptionHandler.cs, Authorization/AuthenticationRegistration.cs, RateLimiting/RateLimitingRegistration.cs, Program.cs global AutoValidateAntiforgeryTokenAttribute, Contracts/Inventory/ReceiveStockRequest.cs; tests/StockFlow.API.Tests/AntiforgeryValidationTests.cs; frontend/src/lib/{apiClient,ApiError}.ts and features/auth/LoginPage.tsx, features/inventory/ReceiveStockForm.tsx. Source/test inspection only.

DataAnnotations and ApiController automatic validation cover required/null, parsing, ranges and custom IValidatableObject checks. Application RequestValidationException independently maps to400 ValidationProblemDetails with errors[field]:string[], title, status, instance and traceId. Example ReceiveStockRequest requires productId,warehouseId,quantity; Guid fields must not be empty and quantity1..int.MaxValue. Null/missing body values are distinct from zero/default. Errors dictionary keys may be PascalCase or camelCase (React explicitly checks both); JSON naming does not guarantee dictionary-key normalization.

| Status | Verified generating paths | Future client action |
|---|---|---|
|400 | Binding/DTO validation; RequestValidationException; antiforgery rejection | Map known fields when errors exists; otherwise safe request-level message; not every400 is field validation |
|401 | Cookie challenge, invalid current-user profile, invalid sign-in, AuthenticationRequiredException | Login failure differs from expired authenticated session; clear stale protected data as appropriate |
|403 | Cookie forbid/PermissionDeniedException | Permission feedback; do not loop login |
|404 | ResourceNotFoundException or unmatched constrained route | Missing resource/route; body shape may differ |
|409 | InventoryConflictException, BusinessRuleException, supplier-code/purchase-order/transfer/reservation conflict exceptions | Refresh/reconcile or business feedback; do not assume every409 is a version mismatch |
|429 | Login fixed-window limiter:10/IP/minute, no queue | Respect optional Retry-After seconds; no automatic password retry |
|500 | Unexpected exception fallback | Safe generic message; correlation only, no raw internal details |

Custom problem responses use application/problem+json; optional standard fields type/title/status/detail/instance plus traceId, validation errors. Authentication and exception/rate-limit paths do not guarantee identical field presence. Antiforgery tests assert400 problem+json/status but not errors dictionary. No universal envelope or guarantee for middleware/proxy/unmatched-route bodies. No412/422 mapping found in inspected API source. Working-tree StockCountConflictException is absent from custom exception mapping, reinforcing incomplete stock-count API readiness; it would use fallback if surfaced through this handler unchanged.

Synthetic custom-validation example (not observed runtime):

```json
{
  "title": "One or more validation errors occurred.",
  "status": 400,
  "instance": "/api/inventory",
  "traceId": "synthetic-trace",
  "errors": { "PageSize": ["Page size must be between 1 and 100."] }
}
```

React apiRequest preserves HTTP status, best-effort parses title/detail/traceId/errors and falls back when body is not JSON.204 yields undefined. ApiError replaces5xx text with a safe generic message;4xx can use detail/title. Generic T cast is not runtime response validation. Fetch network failures, aborts and success JSON parse errors currently escape separately; no explicit timeout or normalized transport-error union found in this client. Retry-After not retained in ApiError. Do not copy these limitations into mobile by assumption.

Proposed Task08 error categories: HTTP(status, optional validated problem and retry/correlation metadata), network/unreachable (including possibly opaque CORS/TLS failures), timeout, caller cancellation, invalid successful response. Use transport status as authoritative, not body status; support empty/non-JSON/oversized-unexpected bodies safely. Expected204 needs no JSON; other missing/malformed success data must follow actual endpoint contract. User-facing text uses reviewed messages/fallbacks, field mappings and accessible status feedback; log no credentials, cookies, CSRF values, full sensitive bodies or raw server diagnostics. traceId can support troubleshooting. Unknown outcomes after writes must not trigger automatic replay; reconcile through documented read/idempotency contracts. No handler implementation or new dependency added.
## Manual stock receiving: consistency and replay

POST /api/inventory/receive, Inventory.Receive policy plus cookie/CSRF. ReceiveStockRequest: required productId/warehouseId Guid and quantity integer1..int.MaxValue.200 ReceiveStockResult {inventoryId,quantityOnHand};400 invalid request,404 missing product/warehouse,409 inactive references/overflow/inventory concurrency or pair creation race,401/403 auth and safe500. No expected-version or idempotency key in request/action/command. This is manual receiving, distinct from purchase-order goods-receipt confirmation.

Trace: InventoryController -> ReceiveStockCommandHandler -> active Product/Warehouse validation -> tracked inventory by pair or new inventory -> Inventory.ReceiveStock -> InventoryRepository.SaveAsync -> notifier -> response. Domain checked addition appends positive Receipt StockMovement with reason Manual stock receipt and server-clock UTC time; reserved quantity unchanged. QuantityOnHand is physical stock, QuantityReserved allocated stock, QuantityAvailable their difference. Do not equate manual receipt with count adjustment or reservation release.

Repository stages inventory and pending movements in one SaveChangesAsync commit boundary, rejects an ambient/external transaction for this operation, acknowledges movement IDs only after successful save and requires failed scope/DbContext disposal. Inventory shadow uint Version uses IsRowVersion; model test identifies xmin mapping. Unique product/warehouse index prevents duplicate inventory rows; check constraints prevent negative onHand and invalid reserved range. Concurrency exception and the specific pair unique violation translate to InventoryConflictException409; no blind server retry shown. This protects overlapping writes but does not deduplicate two successful sequential requests. Client does not submit a version for manual receive; server-read concurrency is distinct from client stale-view preconditions.

Idempotency conclusion: repeating the same valid manual receipt can add stock again and create another movement. Disable duplicate submission locally, but do not claim that prevents network replays. After an ambiguous timeout/disconnect, refresh/reconcile and require deliberate recovery; a changed balance alone cannot identify whose operation committed under concurrency. Do not automatically retry this POST or silently convert409 to a fresh receipt. A future client operation key/status lookup would require a separately approved backend contract, not invented mobile headers.

SignalRInventoryChangeNotifier sends InventoryChanged after commit with linked3-second timeout; catches/logs delivery exceptions. Notification is best-effort, not a transaction rollback/durable delivery guarantee. Missing event does not establish a failed receipt. Cancellation/lost HTTP response after commit can still leave successful stock changes.

React useReceiveStock uses retry:false, invalidates inventory after success and409; form pending guard blocks local double submit. Transferable principle: explicit mutation outcome handling and refresh; no mobile mutation implementation yet.

Evidence: Application/Inventory/ReceiveStock files; Domain/Entities/Inventory.cs; Infrastructure/Persistence/Repositories/InventoryRepository.cs and Configurations/InventoryConfiguration.cs; API/Notifications/SignalRInventoryChangeNotifier.cs; frontend/src/features/inventory/useReceiveStock.ts. Tests statically inspected: ReceiveStockCommandHandlerTests success/existing/new/inactive/missing/overflow/cancellation/save-no-notify, ReceiveStockEndpointTests file, InventoryConcurrencyTests model-xmin/concurrency/pair uniqueness and InventoryRepositoryCoordinationTests failure staging. No test execution or real database concurrent write performed. Working-tree changes are part of reviewed snapshot, not committed stability proof.
## Transfers: lifecycle, endpoints and receipt replay

Sources: API/Controllers/TransfersController.cs; API/Contracts/Transfers; Application/Transfers handlers/DTOs; Domain/Entities/Transfer.cs and Enums/TransferStatus.cs; Infrastructure/Persistence/Repositories/{TransferRepository,TransferReceiptRepository}.cs; Infrastructure/Transfers/TransferReadService.cs. Static analysis only, working-tree snapshot.

| Method/route | Policy | Inputs | Success |
|---|---|---|---|
| GET /api/transfers | Transfers.Read | pageNumber1/pageSize20, optional status/search |200 GetTransfersResult(items,pageNumber,pageSize,totalCount) |
| GET /api/transfers/{id:guid} | Transfers.Read | id |200 TransferDetailsDto including Guid version and lines |
| GET /api/transfers/{id:guid}/receipts | Transfers.Read | id |200 receipt history array |
| POST /api/transfers | Transfers.Manage | sourceWarehouseId,destinationWarehouseId,lines(productId,quantity) |201 CreateTransferResult |
| PUT /api/transfers/{id:guid} | Transfers.Manage | expectedVersion Guid, replacement lines |204 |
| POST /api/transfers/{id:guid}/cancel | Transfers.Manage | expectedVersion |204 |
| POST /api/transfers/{id:guid}/dispatch | Transfers.Dispatch | expectedVersion |204 |
| POST /api/transfers/{id:guid}/receipts | Transfers.Receive | receiptId Guid,expectedVersion Guid,lines(transferLineId,receivedQuantity) |200 ReceiveTransferResult |

All need authentication; writes need antiforgery. Metadata includes400 validation/401/403; missing detail/receipt/operation targets404; lifecycle/version/stock conflicts409; safe500 fallback may occur even when action metadata omits500. No invented request headers. Catalogue references validated by relevant operation handlers, not by client DTO alone. List pageSize1..100/pageNumber>=1/offset overflow validation, defined status enum and trimmed search; order CreatedAt descending then Id descending, filters before count/page. No client-supplied sort. Receipt history unpaginated, ConfirmedAt then Id descending; lines ordered TransferLineId. Details include warehouse snapshots, actor/timestamps, lines quantity/dispatchedQuantity/receivedQuantity/inTransitQuantity and Guid version.

Lifecycle numeric TransferStatus: Draft1 -> Dispatched2 -> PartiallyReceived3 -> Received4; Draft may Cancelled5. Receipts may complete directly from Dispatched. Draft creation/edit does not move stock; source/destination must differ. Dispatch removes source available stock and records movements with transfer transition in coordinated SaveDispatchAsync; no destination increment until receiving. Receipt adds destination stock and records immutable receipt/movements with transfer progress in one SaveChangesAsync boundary; positive quantities cannot exceed remaining in-transit. Only draft edit/cancel, only dispatched/partial receive. Enum DTO fields remain numeric under inspected default serialization (no string enum converter); do not model wire status as arbitrary English strings. DateTimeOffset wire values must be parsed as timestamps, not JavaScript Date objects automatically; server writes UTC.

Version: client expectedVersion Guid compares with transfer version before new mutation; repository rotates concurrency Guid and catches overlapping updates. Transfer version is a different contract from inventory uint/xmin; do not interchange them. Concurrent destination inventory update/receipt primary-key/pair-create races become409 with failed scope discarded.

Receipt-specific idempotency exists: after permission and structural validation, ReceiveTransfer handler looks up receiptId before current version/state checks. Existing receipt for same transfer and same set of line IDs/quantities returns original result (line order irrelevant), without adding stock again. Same ID with different transfer/content gives409. A race may first yield409, not transparent successful replay. Result contains receiptId,transferId,confirmedAt,confirmedByUserId,lines; original actor/time preserved on replay. Existing receipt match does not require the requesting actor to equal original actor, but Transfers.Receive is checked first.

Mobile retry implications: create has no discovered client operation key, so ambiguous creation must not auto-replay. ExpectedVersion prevents stale dispatch/edit/cancel but is not a returned-success replay contract; reload to reconcile. For receipts, preserve original receiptId and exact payload for an explicit bounded retry/reconciliation; generating a new ID after a timeout defeats deduplication. No global mutation retry policy approved. Domain states alone do not prove every POST idempotent.

React useReceiveTransfer retry:false, invalidates transfer detail/list/history/inventory on success and409. ReceiveTransferForm captures a crypto.randomUUID receiptId with the version and validated lines into an attempt rather than generating a new ID inside transport. Future mobile must assess preserving unresolved attempts across app lifecycle, not introduce offline queue now.

Evidence tests statically inspected: ReceiveTransferCommandHandlerTests names/cases include exact replay before version/state, reordered lines, changed contents, permission before replay, stale/missing transfer, overreceipt and save failure without retry. TransferReceiptRepositoryTests/ReceiveTransferEndpointTests/GetTransferReceiptsEndpointTests exist; execution not claimed. No real transfer or inventory write performed.
## Stock reservations: contracts and replay boundaries

Sources: API/Controllers/StockReservationsController.cs and Contracts/StockReservations; Application/StockReservations handlers and StockReservationDto; Domain/Entities/{StockReservation,Inventory}.cs; Domain/Enums/StockReservationStatus.cs; Infrastructure/Persistence/Repositories/StockReservationRepository.cs; Infrastructure/StockReservations/StockReservationReadService.cs; frontend/src/features/stock-reservations hooks/forms. Static inspection only.

| Method/route | Policy | Inputs | Success |
|---|---|---|---|
| GET /api/stock-reservations | Inventory.Read | pageNumber1/pageSize20, optional status/search/inventoryId |200 items/pageNumber/pageSize/totalCount |
| GET /api/stock-reservations/{id:guid} | Inventory.Read | id |200 StockReservationDto |
| POST /api/stock-reservations | StockReservations.Manage | requestId Guid,inventoryId Guid,quantity positive int,reference required text |200 CreateStockReservationResult (not201) |
| POST /api/stock-reservations/{id:guid}/release | StockReservations.Manage | expectedVersion Guid |204 |
| POST /api/stock-reservations/{id:guid}/fulfill | StockReservations.Fulfill | expectedVersion Guid |204 |

All authenticated, mutations require antiforgery;400 validation,401/403,404 missing detail/related resource,409 conflict/business failure,500 fallback as applicable. List1-based/pageSize1..100/offset guard, defined status enum and nonempty optional inventoryId. Search trimmed and ILike matches reference/product name/SKU/warehouse name/code; default CreatedAt descending then reservationId descending. No user sort/cursor. Detail includes IDs/catalogue fields, quantity/reference, numeric status, actor/nullable timestamps and Guid version. Wire status numeric: Active1, Released2, Fulfilled3. UTC DateTimeOffset values represented as JSON strings; null completion fields remain distinct from absence.

Lifecycle Active -> Released OR Fulfilled; no invented partial fulfilment, expiry or reactivation. Creation requires active product/warehouse and sufficient available stock; onHand unchanged, reserved increases and available decreases; no physical movement. Release decreases reserved only, no physical movement. Fulfilment decreases onHand and reserved by full reservation quantity and records a Removal movement; available therefore unchanged by fulfilment itself. Backend owns these rules and coordinated persistence.

Creation requestId enables replay: permission/validation occur first; lookup matches same actor,inventory,quantity and trimmed ordinal reference. Matching replay returns existing reservation with CURRENT status, not necessarily original Active status, and does not allocate again. Reusing ID with different actor/content gives409. Unique request-ID index and inventory concurrency protect races; concurrent loser can receive409 requiring a fresh request scope with same ID/content, not a new reservation ID. Keep requestId stable for explicit uncertain-outcome recovery; no global automatic retry inferred.

Release/fulfilment use expectedVersion and require Active status; stale version or terminal status returns409 rather than replaying original204. Coordinated save rotates reservation Guid version and saves inventory/appropriate movement together. This avoids applying transition twice but is not a successful idempotent-replay response contract. After ambiguous response, GET detail/reconcile rather than generate a new operation or blindly resubmit. Failed persistence scope discarded.

React creation form retains an attempt with crypto.randomUUID requestId; creation/release/fulfil hooks retry:false and invalidate reservation/inventory caches on success and409. Mobile must assess lifecycle-safe attempt retention later; no offline queue/auth store implemented now.

Test evidence inspected statically: CreateStockReservationCommandHandlerTests includes no double allocation, current-status replay, mismatched replay and failed save; matching API/domain/repository/release/fulfil/list/detail test files exist. No execution claim. Readiness: implemented at API/application/persistence/React source levels with documented replay limits; runtime/mobile auth/connectivity still require verification. This adds5 endpoint contracts to the inventory (23 reviewed HTTP routes including prior auth/catalogue/manual receipt/transfers).
## Physical stock counts: blocked by unfinished backend integration

Current evidence: HEAD8dfd7aa commits physical stock-count domain/review lifecycle; Application/StockCounts and Infrastructure/Persistence/Repositories/StockCountRepository.cs are untracked working files. Related inventory/model/migration/tests are modified/untracked. No StockCount matches found in API Program/controller/authorization/error wiring or React TS/TSX search (policy constants in Application do exist). No complete backend task number or passing current regression result established.

Implemented internals: Domain StockCount/StockCountLine/StockCountStatus. Status Draft1 -> Submitted2 -> Approved3 or Rejected4; Approved -> Applied5. Draft observations capture inventory identity, product snapshots, captured onHand, counted quantity, captured inventory version string, count timestamp/actor/notes. Variance is counted minus captured physical quantity. Only Draft editable; review requires reason and reviewer cannot be submitter or any counting employee. No invented reopen/expiry states.

Working application handlers exist for create, inventory snapshot, add/remove observation, submit, approve/reject and apply. Snapshot result distinguishes stockCountVersion Guid from inventoryVersion string; these are not interchangeable. Apply requires StockCounts.Apply, expected count Guid version and Approved status; validates active warehouse/product, inventory association, exact captured inventory version and captured onHand, and counted quantity not below current reserved. Stale observation demands new session/recount instead of silently rebasing the difference. Nonzero variance creates attributed Adjustment movement; zero variance does not fabricate movement. MarkApplied and inventory/movements persist through coordinated SaveApplicationAsync; count concurrency/unique adjustment paths translate to StockCountConflictException internally. No public retry/idempotency contract approved from these internals.

Missing public readiness: no controller/routes/request DTO mapping discovered; handlers not registered in API Program; StockCounts policies not registered or returned by /me; StockCountConflictException absent from API exception mapping; no React integration discovered. Therefore no invented /api/stock-counts endpoint is included in callable endpoint count. Migration files/model configuration do not prove schema applied; no migrations or database writes performed.

Test evidence: domain lifecycle tests are tracked; new application/persistence snapshot/draft/submission/review/application tests exist in working tree. Source presence is not successful execution or end-to-end availability. Current stock-count feature is under development; mobile counting/adjustment depends on separately completed, authorized backend API/authorization/error/DTO/verification work. Other existing product/inventory/transfer/reservation review can proceed independently. No backend implementation proposed as an automatic part of Task08.

Sources: Domain/Entities/{StockCount,StockCountLine,Inventory,StockMovement}.cs; Domain/Enums/StockCountStatus.cs; Application/StockCounts; Infrastructure/Persistence/Repositories/StockCountRepository.cs; stock-count configuration/migration filenames and Git status. No runtime count operation performed.
## Local connectivity, CORS and HTTPS: proposal, not runtime verification

Evidence: backend API/Properties/launchSettings.json profiles http5290 and https7167 plus http5290, Development; frontend/vite.config.ts uses HTTPS localhost5173 and /api,/hubs proxy to HTTPS localhost7167 with secure:true and explicit CA agent. Certificate/private-key paths referenced by config only; no key/certificate contents or secrets read. Search found no AddCors/UseCors/WithOrigins/AllowCredentials/Access-Control-Allow configuration or HTTPS-redirection call in inspected backend C# source. Launch profiles are configured addresses, not proof of running listeners/effective overrides. Frontend source relative fetch works through same-origin proxy; it does not prove direct cross-origin API support. No services started, runtime requests sent or certificates inspected.

Mobile actual Capacitor8.6.3 CapConfig.java defaults hostname localhost and androidScheme https; capacitor.config.ts has no override. Packaged origin https://localhost matches prior physical observation. Ionic browser default http://localhost:8100, Playwright http://localhost:5173, trusted-LAN LiveReload http://<private-address>:8100 have different origins. React https://localhost:5173 differs from its proxied API target but requests /api on React origin. Scheme/host/port define origin; same-site cookie rules differ from same-origin. A packaged request to https://localhost:7167 is cross-origin despite same hostname and scheme; exact cookie behavior requires device verification. LAN IP API versus localhost app is a separate site; SameSite=Lax can block cross-site fetch cookies. A browser proxy convenience is not the packaged deployment architecture.

| Option | Benefit | Unresolved requirements |
|---|---|---|
| USB ADB reverse to loopback HTTPS7167 | Keeps API loopback-only, avoids LAN/firewall exposure, retains localhost certificate hostname | Android app certificate trust, explicit credentialed CORS from packaged origin, cookie/CSRF behavior, actual WebView validation |
| Trusted LAN HTTPS API | Wireless mobility and LiveReload convenience | Approved binding/firewall scope, reachable hostname with valid certificate SAN, Android trust, exact CORS origins, cross-site cookie constraints |

Proposed first development topology: USB loopback HTTPS, subject to approval/Task08 verification. Future command adb reverse tcp:7167 tcp:7167 is NOT executed here; forwarding transports bytes and does not create certificate trust, alter origins, permit cookies or solve CORS. Phone localhost otherwise means phone, not Windows. Packaged local UI origin remains local even with forwarded API port. Existing LiveReload HTTP private-IP page may have incompatible cookie site context; do not claim a proxy or different transport fixes packaged authentication without separate verification.

WebView fetch needs smallest explicitly approved server CORS policy if calling directly: exact scheme/host/port origins, credentials if cookies used, allowed methods and Content-Type/X-CSRF-TOKEN request headers/preflight support. Never combine wildcard origins with credentials. TLS trust precedes CORS; CORS is not authentication/authorization. No backend CORS change authorized or made. A native HTTP option has different CORS/cookie semantics but must not be chosen simply to bypass controls; requires explicit assessment of auth/cookie/CSRF/persistence/test parity.

TLS: Windows trust does not establish Android app trust; certificate hostname/SAN must match target. Existing localhost certificate availability/expiry/SAN/trust on phone not verified. LAN IP is not assumed covered. Default app targets modern Android and has no discovered custom network security/trust anchors; installing a user CA alone may not make app trust it. Any debug-only domain-scoped trust configuration or CA installation needs explicit approval and no private-key commit; release must preserve verification. No accept-all handler, TLS bypass, broad cleartext, public tunnel or automatic device trust changes. Backend auth/CSRF cookies Secure Always already make HTTP an unsuitable auth shortcut; no real credentials/tokens over insecure development connections. HTTPS packaged local asset origin is not evidence that remote API certificates are trusted.

Official references reviewed2026-12-08: https://developer.android.com/develop/ui/views/layout/webapps/access-local-server ; https://developer.android.com/privacy-and-security/security-config ; https://learn.microsoft.com/en-us/aspnet/core/security/cors?view=aspnetcore-10.0 ; https://capacitorjs.com/docs/v8/config . Actual forwarding, cert inspection/trust, CORS changes and end-to-end mobile authentication are deferred approved implementation/verification, not Task07 runtime successes.
## Approved connectivity direction and proposed Task08 client

User approved USB + HTTPS as preferred development direction on2026-12-08. Approval is direction only: forwarding, services, certificate/device trust and backend CORS changes remain separately approved implementation steps. No runtime verification claimed.

Transport comparison: browser Fetch is already available, supports AbortSignal, uses standard browser cookie/CORS rules and requires explicit response.ok/error parsing; minimal dependency-free fit for current JSON endpoints. Axios adds client/interceptor conveniences but would not itself solve CORS, SameSite, certificate trust or authentication; no concrete need justifies adding it now. CapacitorHttp is bundled in installed core8.6.3; its fetch/XHR native patch is disabled by default and not enabled in config. Direct native helpers are possible but introduce different cookie/cancellation/error/testing behavior and need explicit evaluation. CapacitorCookies patch is likewise disabled by default; do not enable patches or expose HttpOnly cookies to JS to work around an unverified architecture.

Proposed Task08 scope (approval pending): small Fetch-based infrastructure, no Axios/native patch, no generic repository/DI framework. A narrow injected fetch function can support focused tests without wrapping every endpoint. Keep auth/cookie integration requirements explicit and final production auth strategy pending later approved work; native fallback requires reasoned decision rather than hidden transport substitution.

Proposed boundaries, not files created: infrastructure/http configuration validates public API base URL; request function resolves trusted relative paths/headers/JSON, accepts caller AbortSignal, implements explicit timeout with cleanup and distinguishes cancellation, checks actual status, parses known JSON/204 responses, normalizes safe errors and optional trace/retry metadata. Error/problem types live alongside transport. No Vue/router/Pinia/feature imports or UI redirects in transport. Feature services/DTOs introduced only with actual feature tasks and response checks; TypeScript generic is not runtime validation. A session layer later decides401 handling/cache cleanup, not each request launching login navigation.

Configuration: proposed VITE_API_BASE_URL is public build-time data, never a secret; .env.example placeholders and ignored local values only if approved in Task08. USB loopback HTTPS7167 is development-specific, not hardcoded release target. Explicit credential policy tied to approved deployment origin; do not attach credentials to arbitrary absolute URLs or add a bearer header to cookie contracts. CSRF token retrieval/header for unsafe requests must be designed with session changes; token is not secure-storage access token. No login/store implementation in Task08, but transport cannot silently omit actual CSRF requirements.

Retries initially off by default. Deliberate bounded read retry may later exclude abort, auth,validation and nontransient failures. No automatic mutation replay; reservation creation/transfer receipt keys have explicit endpoint-specific rules. Preserve operation IDs outside generic retry transport. Parse Retry-After safely where present and expose header only when allowed by approved cross-origin response policy. Safe logs exclude credentials/cookies/CSRF/passwords and response bodies.

Task08 tests should cover URL/header/JSON handling,200/204, HTTP problem/validation/non-JSON/empty failure bodies, malformed success, network failure, timeout versus external abort, cancellation cleanup and no unsafe retry. Browser mock/intercepted contract checks do not prove actual backend/mobile connectivity. Actual safe read options: /api/auth/csrf sets an antiforgery cookie without business-data change; /api/auth/me anonymous401 is useful transport evidence without login; product/inventory reads need authorized development session. Any runtime requests need user approval first; login/logout change session state and require explicit scope.

Immediate live-integration blockers: trusted Android HTTPS endpoint and explicit backend credentialed CORS/topology approval; mobile cookie/CSRF behavior unverified. Client infrastructure/testing can be learned independently but must not be called end-to-end integration success. No backend changes folded silently into Task08. If cookie deployment remains incompatible, pause auth implementation and propose a separate backend/auth adaptation decision.

Storage strategy remains conditional on actual authentication choice: browser-managed HttpOnly session cookie is current contract; do not invent access/refresh tokens to place in localStorage/sessionStorage/Preferences. Preferences is not selected as credential storage. Native credential/token persistence, if later needed, requires an assessed maintained compatible Keystore/Keychain-backed design with logout/expiry/revocation; no plugin selected or installed. Biometric local unlock does not establish a server session. Nonpersistent cookie survival across app/process recreation must be measured, not promised.

Official references: https://capacitorjs.com/docs/v8/apis/http ; https://capacitorjs.com/docs/v8/apis/cookies ; https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch . Proposal only; no HTTP/config/source file created or dependency installed.
## Approved Fetch direction and supporting purchasing inventory

User approved Fetch-first Task08 design on2026-12-08; no client or transport patch implemented. USB+HTTPS is approved direction, not blanket permission for backend/network/certificate modifications.

Following17 supporting HTTP actions bring inventory to40 reviewed actions across10 controllers (4auth+5catalogue/inventory reads+1manual receipt+8transfers+5reservations+6suppliers+7purchase orders+2goods receipts+2notifications). They are supporting/future scope, not additional primary tabs or immediate mobile implementation. Routes counted as method+route, not hubs/OpenAPI/Hangfire or unimplemented stock-count paths. Runtime unverified for all.

| Method/route | Policy | Request/query | Success response |
|---|---|---|---|
| GET /api/suppliers | Suppliers.Read | pageNumber1/pageSize20,search,isActive |200 GetSuppliersResult |
| GET /api/suppliers/{id:guid} | Suppliers.Read | id |200 SupplierDto |
| POST /api/suppliers | Suppliers.Manage | code,name,contactEmail,phoneNumber nullable |201 CreateSupplierResult |
| PUT /api/suppliers/{id:guid} | Suppliers.Manage | name,contactEmail,phoneNumber nullable |200 SupplierDto |
| PATCH /api/suppliers/{id:guid}/activate | Suppliers.Manage | id,no body |200 SupplierDto |
| PATCH /api/suppliers/{id:guid}/deactivate | Suppliers.Manage | id,no body |200 SupplierDto |
| GET /api/purchase-orders | PurchaseOrders.Read | pageNumber1/pageSize20,status,search |200 GetPurchaseOrdersResult |
| GET /api/purchase-orders/{id:guid} | PurchaseOrders.Read | id |200 PurchaseOrderDetailsDto |
| POST /api/purchase-orders | PurchaseOrders.Manage | supplierId,warehouseId,lines(productId,orderedQuantity,unitPrice) |201 CreatePurchaseOrderResult |
| PUT /api/purchase-orders/{id:guid} | PurchaseOrders.Manage | expectedVersion,lines, optional expectedDeliveryDate |204 |
| POST /api/purchase-orders/{id:guid}/submit | PurchaseOrders.Manage | expectedVersion |204 |
| POST /api/purchase-orders/{id:guid}/approve | PurchaseOrders.Approve | expectedVersion |204 |
| POST /api/purchase-orders/{id:guid}/reject | PurchaseOrders.Approve | expectedVersion |204 |
| GET /api/purchase-orders/{id:guid}/receipts | PurchaseOrders.Read | id |200 GoodsReceiptHistoryItemDto[] |
| POST /api/purchase-orders/{id:guid}/receipts | Inventory.Receive | receiptId,expectedVersion,lines(purchaseOrderLineId,receivedQuantity) |200 ConfirmGoodsReceiptResult |
| GET /api/purchasing-notifications | PurchaseOrders.Read | pageNumber1/pageSize20 |200 items/pageNumber/pageSize/totalCount/unreadCount |
| PUT /api/purchasing-notifications/{id:guid}/read | PurchaseOrders.Read | id,no body |204 |

All authenticated, mutations CSRF-protected; applicable400 validation/401/403/404 missing/409 business-concurrency-duplicate/500 safe fallback follow documented mappings. Notification actions do not advertise409; don't assume every failure applies to every route. Supplier code uniqueness and update/lifecycle contracts documented in backend docs/suppliers.md; no delete route. No supplier expectedVersion in inspected requests and no discovered creation request key: don't infer concurrency/idempotency guarantees. Purchase-order mutations use Guid expectedVersion except creation; creation has no discovered operation key. Lists use1-based pagination/pageSize1..100 and named filters, no arbitrary sorting parameter. Detailed administrative validation is deliberately deferred until a mobile feature actually needs it; source references are authoritative, not invented DTO duplication.

Purchase-order states numeric Draft1,PendingApproval2,Approved3,Rejected4,PartiallyReceived5,Received6. Receipt confirmation checks existing receiptId matching order and line quantity set before current version/state check, after authorization. Same-ID different-content conflicts; exact replay returns existing confirmation without double receipt. Retain ID/payload for deliberate uncertain-outcome recovery; no universal automatic mutation retry. GoodsReceipt confirmation differs from manual receipt: ties increments/movements to a purchase order and receipt record.

DTO concerns: unitPrice is C# decimal in request, not guaranteed exact JavaScript number arithmetic; authoritative totals remain server-calculated, future client formatting/precision design needs contract-specific limits. PurchaseOrderDetailsDto includes Guid version, enum status, actor IDs/UTC timestamps, lines and nullable DateOnly expectedDeliveryDate. Update request property setter distinguishes omitted expectedDeliveryDate (leave unchanged) from explicit null (clear); internal UpdateExpectedDeliveryDate flag is JsonIgnore. Do not lose that distinction via a generic form model. Date-only values must not silently shift timezones.

Notifications are recipient-scoped: handler uses current user and repository GetForRecipientAsync. Reading someone else's notification yields missing-resource path; already-read notification returns without resaving. This is actual resource scoping, unlike inventory warehouse filtering. Inbox is not native push notification support. React dashboard inspected is navigation cards, not evidence of a dashboard metrics endpoint. No barcode lookup/category/native push/offline-sync endpoint found in initial controller/source inventory; classify as not discovered/needs feature contract, not fabricated ready capability. Hubs for inventory/purchasing/transfers exist separately and remain future realtime scope, not durable offline replay/push.

Evidence: corresponding API controller/Contracts files; Application/PurchaseOrders/GoodsReceipts/PurchasingNotifications models/handlers; Domain/Enums/PurchaseOrderStatus.cs; frontend DashboardPage and auth/lib conventions; docs/suppliers.md records historical manual checks and explicitly deferred PostgreSQL integration tests (not fresh passing results). API test files located for supplier CRUD/lifecycle, order create/list/detail/edit/lifecycle, receipt/history and notifications; source presence not execution. Full administrative DTO details reviewed only at supporting-scope level, not a production client implementation.
## Readiness and feature dependency map

Ready below means source contract identified for planned development, not runtime-certified. Current backend/main8dfd7aa plus dirty working tree must be rechecked before consuming contracts.

| Mobile capability | Existing dependency | Classification / next prerequisite |
|---|---|---|
| HTTP/error infrastructure | Known JSON/problem/204/auth contracts | Can proceed as focused Task08 client/testing; live phone path still gated |
| Login/current user/session | auth CSRF/login/me/logout; Identity cookies | Mobile adaptation and actual cookie/TLS/CORS verification required; no refresh-token API |
| Permission-aware presentation | me.capabilities, registered role policies | Implement after established session; server remains authoritative |
| Product catalogue/details | products reads; Catalog.Read | Available with unpaginated/no-search limitation; assess catalogue scale |
| Warehouse metadata/details | warehouse reads; Catalog.Read | Available with unpaginated limitation; balances use inventory endpoint |
| Inventory consultation | inventory filters/pages; Inventory.Read | Available with paged read/no snapshot guarantee; actual session/connectivity prerequisite |
| Manual receiving | inventory/receive; Inventory.Receive | Available with non-idempotent replay risk; explicit unknown-outcome UI |
| Transfers |8 actions; Transfers policies | Available with version/receipt-specific replay semantics; operational UI later |
| Reservations |5 actions; Inventory.Read/manage/fulfill | Available with create-ID and terminal-transition semantics; lifecycle UI later |
| Purchase receipts | order/detail/receipt history/confirmation; Inventory.Receive | Supporting future scope, receipt IDs/versions and authorized order context |
| Supplier/purchasing administration | supporting routes/role policies | Not required for first mobile read integrations; avoid premature admin screens |
| Physical counts/adjustments | unfinished internal handlers/persistence | Blocked by unfinished public backend wiring/contracts/verification |
| Dashboard metrics | no dedicated endpoint discovered | Do not invent metrics from navigation dashboard |
| Barcode resolution | no lookup endpoint discovered | Contract decision needed; camera decoding is separate native concern |
| Offline reads/count observations/sync | no sync contract discovered | Later cache/security/conflict design; counts depend on backend first |
| Push | inbox/SignalR are not push registration/delivery | Future backend/native capability, not ready from inbox alone |
| Biometrics | no server session established by local unlock | Later native secure local access; cannot replace authentication |

Immediate live-integration prerequisites: explicitly approved trusted HTTPS setup and exact-origin credentialed CORS or another reviewed supported topology; packaged cookie/CSRF interoperability; development identity/session approval for authenticated checks. No request or backend change performed. Proposed Fetch architecture may be built/tested before those are solved, but Task08 must label live verification blocked/deferred rather than claim integration success. Stock-count incompleteness does not block unrelated read-client foundation.

Future risks: account/session restoration with nonpersistent fixed60-minute cookies, no renewal; inventory/financial DTO precision; unsupported barcode/offline/push contracts; catalogue scale; body-shape consistency for non-controller errors; existing client capability typing discrepancy. Existing mobile5 moderate/1 high dependency findings remain unresolved and matter for toolchain/security maintenance; this review adds no package and does not establish a new transport-specific blocker or waive release remediation. Existing test files are evidence of intended behavior, not passing current backend suite.

## Phase2 roadmap adjustment (approved2026-12-08)

Preserve completed numbering and sequence:07 contract review;08 HTTP Client & Centralized Error Handling;09 Authentication & Secure Session Handling (user-approved replacement for token-storage-specific title);10 Session Lifecycle & Authentication State;11 Authorization & Permission-Aware Navigation. Task09 uses the authentication architecture actually approved after compatibility review; no automatic JWT conversion/storage plugin. If persistent token credentials become necessary, propose separately approved backend adaptation and secure storage before implementing. Task08 includes a visible connectivity checkpoint; any backend CORS/certificate changes require separately scoped approval, not silent scope expansion. No new numbered intermediate task assigned prematurely.

Future core reads follow HTTP/auth/session/permission foundation; operational writes follow their per-endpoint concurrency/replay requirements. Stock-count mobile tasks wait for completed public backend count contracts. Barcode/offline/push/biometric work remains dependent on actual backend/native/security needs. No original Tasks12–35 titles/phase details recovered; original full-roadmap comparison remains partial, explicitly accepted earlier. Current supplied Task07 request independently provides Tasks08–11 titles; do not infer missing35-task list.
## Closure and contract maintenance

Task07 complete2026-12-08 under user-approved documentation-only verification. User approved Fetch-first, USB+HTTPS direction and Task09 Authentication & Secure Session Handling scope/title with numbering unchanged. These are design approvals, not permission to change backend/network/certificates or start Task08. Runtime API/OpenAPI/auth/phone connectivity, backend tests and database state remain unverified. Controller action inventory independently counted40 actions across10 controllers. No source/config/package/device/Git changes made by Task07; mobile documentation only.

Future review: check backend branch/HEAD and dirty-file status before relying on this snapshot, compare route/DTO/policy/auth/error/repository sources and relevant tests, then amend exact findings. A stable HEAD does not mean unchanged untracked files. Preserve source evidence versus runtime evidence distinction. Never record secrets or real business data. Read handovers/task-07.md for Task08 prerequisites.
## Task08 implementation evidence superseding Task07 proposals

Approved Development-only backend Program.cs now has MobileDevelopment CORS: exact https://localhost and http://localhost:8100 origins, GET/Accept only, credentials disabled; UseCors after routing/before auth. User implemented with specific approval. Runtime Windows allowed/disallowed origin/preflight and browser/packaged new Fetch client anonymous /api/auth/me401 verified. No auth session/cookie/CSRF success claim. Backend targeted42 tests pass per user, not full suite. USB7167 mapping and localhost-scoped debug cert trust verified, release exclusion confirmed. Task07 no-CORS/no-runtime statements describe historical review; current evidence here and task-08.md supersedes them. GET-only policy will require approved auth/write extension, not blanket future mobile restriction. No business API/DTO/authorization change. Fetch client implementation lives infrastructure/http, no auto retries/credentials/redirects, unknown JSON return. Task09 Authentication & Secure Session Handling remains next.
## Task09 packaged authentication verification — 2026-12-09

Build -> cap sync android -> wrapper assembleDebug -> adb install -r remains user-executed. Keep backend localhost7167 HTTPS with jobs/seed/provisioning/demo flags disabled as above; restore adb reverse tcp:7167 tcp:7167 after reconnect and verify list. More -> Sign in using an existing approved development account -> verified identity -> Continue to Home/tabs observed successfully. Never send real credentials/cookie values to chat or logs. Local public certificate/env ignored; no TLS bypass. The account may remain authenticated in browser-managed cookies after leaving the page; no app-level logout/restore/expiry handling yet. Task10 must review actual backend/logout/CSRF behavior. Credentialed Development origin is https://localhost only; HTTP8100 login is unsupported. HTTPS LiveReload remains deferred.
