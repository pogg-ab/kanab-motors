# KANAB Motors ERP & Assembly Management System — Complete Project Context & Handoff Guide

Use this file to bring any new chat or developer immediately up to speed on the **KANAB Motors** codebase (`d:\kanab`), covering architecture, tech stack, database/migrations, backend modules, frontend pages, RBAC, deployment, and Work Packages 1–4.

---

## 1. Repository & Tech Stack Overview

* **Workspace Root:** `d:\kanab`
* **Git Remote:** `https://github.com/pogg-ab/kanab-motors.git` (branch `main`)
* **Docker Hub Images:**
  * Backend: `poggab/kanab-backend:latest`
  * Frontend: `poggab/kanab-frontend:latest`
* **OS / Shell Note:** Windows PowerShell 5.1 (`;` instead of `&&` for chaining commands).

### Backend (`d:\kanab\backend`)
* **Framework:** NestJS `^10.4.15` (TypeScript, `@nestjs/typeorm ^10.0.2`, `typeorm ^0.3.20`)
* **Database:** PostgreSQL (`pg ^8.13.1`)
* **Validation / Docs:** `class-validator`, `class-transformer`, `@nestjs/swagger` (Swagger at `/api/docs`), global API prefix `/api`
* **Auth / Security:** JWT (`@nestjs/jwt`) + global `PermissionGuard` (`APP_GUARD` in `src/app.module.ts`) + `@RequirePermissions(...)` decorator. **Important:** Controllers must **NOT** use `@UseGuards(AuthGuard('jwt'))` because no Passport `'jwt'` strategy is registered — rely on the global `PermissionGuard`.
* **User ID Extraction:** Use `Number(req?.user?.userId || req?.user?.id || req?.user?.sub || 1)` in controllers.
* **Key Scripts:**
  * Build: `cd d:\kanab\backend; npm run build` (`nest build`)
  * Dev: `npm run start:dev`
  * Tests: `npm test` (Jest)

### Frontend (`d:\kanab\frontend`)
* **Framework:** React `^19.0.0` + TypeScript `~6.0.2` + Vite `^8.3.0`
* **HTTP & Icons & Export:** `axios ^1.7.9`, `lucide-react ^0.475.0`, `xlsx ^0.18.5`
* **API Client:** Centralized in `d:\kanab\frontend\src\api\client.ts` (`api` object + TypeScript interfaces)
* **Routing / Navigation:** State-based tab router in `d:\kanab\frontend\src\App.tsx` + `d:\kanab\frontend\src\components\Sidebar.tsx` + `d:\kanab\frontend\src\authz\permissions.ts` (`TAB_PERMISSIONS` & `DEFAULT_AUTHORIZED_TAB_ORDER`)
* **Key Scripts:**
  * Build: `cd d:\kanab\frontend; npm run build` (`tsc -b && vite build`)
  * Dev: `npm run dev`
  * Lint: `npm run lint` (`oxlint`)

---

## 2. Database & Migration Architecture

* **Config (`d:\kanab\backend\src\config\data-source.ts`):**
  * `synchronize: false` (intentional — prevents PostgreSQL enum dependency collisions).
  * `migrationsRun: true` (auto-runs pending TypeORM migrations on startup).
* **Startup Safety (`d:\kanab\backend\src\main.ts`):**
  * `ensureSequences()` runs idempotent PostgreSQL `CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, and sequence initialization before NestJS boots.
  * `MaterialExecutionService` (`WP3`) also runs `OnModuleInit` idempotent DDL statements individually so table/column alignment never fails silently.
  * Global `TypeOrmExceptionFilter` (`d:\kanab\backend\src\common\filters\typeorm-exception.filter.ts`) maps PostgreSQL error codes (`23505`, `23503`, `23502`, `23514`, etc.) to HTTP responses.
* **Key Migrations (`d:\kanab\backend\src\database\migrations\`):**
  * `1710000000000`–`1710990000000`: Core Sales, Ledger, Bookings, Payments, Import & Landed Cost, Inventory/Warehouse, Allotment, Invoices/Deliveries, Dashboards, RBAC.
  * `1711000000000`–`1711000000014`: Spare parts, WHT/taxes, import logistics, client feedback backlog, company profile, multiple importers.
  * `1711000000015-KMSICAMS19CkdSkdImportIntegration.ts`: **WP1 (KMSICAMS-19)** — CKD/SKD batches, customs clearances, serial tracking, BOMs, warehouse classifications, integration events.
  * `1711000000016-WorkPackage2ProductionManagement.ts`: **WP2** — Production plans, production orders, BOM materials, reservations, production units, VIN history, operation templates, job cards.
  * `1711000000017-AddMaterialReservationToMovementViewAndQualityHold.ts` & `1711000000017-ManagerReviewCkdSkdReceiptIdentification.ts`: Quality hold + Manager Review enhancements (`purchase_order_line.procurement_purpose`, `product_item.item_type` `VARCHAR(30)`, `shipment_receipt` auto-identification columns).
  * `1711000000018-Package3MaterialExecution.ts`: **WP3 (KMSICAMS-21)** — Picking lists, material issues, satellite store configs, line-side transfers, tool custody, consumption, returns, material losses, movement log.
  * `1711000000019-Package4AssemblyOperationsLabour.ts`: **WP4** — Assembly stages, workstations, teams, work sessions, job card labour entries & assignment/status history.

---

## 3. Backend Modules (`d:\kanab\backend\src\modules\`)

| Module | Directory | Responsibility |
|---|---|---|
| **Auth & RBAC** | `auth` | Login, JWT issuance, users, roles, permissions |
| **Audit** | `audit` | `AuditService.log(...)` and audit log queries |
| **Lookups** | `lookups` | Warehouses (`WarehouseClassification`: `BONDED`, `CUSTOMS_RELEASED`, `PRODUCTION`, `SATELLITE_STORE`, `FINISHED_GOODS`, `STANDARD`), currencies, banks, colors |
| **Products** | `products` | `ProductItem` (`itemType`: `VEHICLE`, `CKD_KIT`, `SKD_KIT`, `CKD_COMPONENT`, `SPARE_PART`, `GENERAL_ITEM`), categories, brands, UoMs, tax configs |
| **Suppliers & Procurement** | `suppliers`, `import-requisitions`, `purchase-orders`, `shipments` | Suppliers, import requisitions, POs (`purchase_order_line.procurementPurpose`: `CKD_ASSEMBLY`, `SKD_ASSEMBLY`, `SPARE_PARTS`, `GENERAL_PURCHASE`, `OTHER`), multi-stage shipments, landed cost, goods receipts (`shipment_receipt` auto-classifies `assemblyType` & `isAssemblyMaterial`) |
| **Inventory & Vehicles** | `inventory`, `vehicles`, `spare-parts` | `StockBalance` (`quantityOnHand`, `quantityReserved`, `quantityOnHold`, `quantityAvailable`), stock receipts/transfers/adjustments, vehicle units, spare parts |
| **CKD/SKD Integration (WP1)** | `ckd-skd` | `CkdSkdBatch`, `CkdSkdBatchReceipt`, `CustomsClearance`, `CkdSkdSerial` (`VIN`, `MOTOR`, `ENGINE`, `BATTERY`, `CONTROLLER`), `Bom`, `BomLine`, `IntegrationEvent` |
| **Production & Assembly (WP2–WP4)** | `production` | See Section 4 below |
| **Sales & Finance** | `customers`, `enquiries`, `bookings`, `allotments`, `payments`, `ledger`, `invoices`, `deliveries`, `excess`, `refunds`, `approvals`, `documents`, `reports`, `company-profile` | CRM, bookings, PAS/BRV payments, customer SOA ledger, invoicing, PDI & gate pass deliveries, refunds/excess, management & cross-tab BI reports |

---

## 4. Assembly & Manufacturing Modules (WP1 – WP4 Deep Dive)

**Core Architectural Principle:** Existing **Import** and **Inventory (`stock_balance`)** remain the single source of truth. No duplicate stock ledgers are maintained.

### WP1 — CKD/SKD Import & Inventory Integration (`KMSICAMS-19`)
* **Backend:** `d:\kanab\backend\src\modules\ckd-skd\` + `purchase-orders` + `shipments` (`receiveLine`)
* **Frontend:** `CkdSkdIntegrationPage.tsx`, `PurchaseOrdersPage.tsx`, `ProductsPage.tsx`
* **Key Rules:**
  * `purchase_order_line.procurement_purpose` is validated against `product_item.item_type` on PO creation/update and against `shipment.ckd_skd_classification` during `receiveLine()`.
  * `shipment_receipt` automatically records `po_line_id`, `procurement_purpose`, `assembly_type` (`CKD`, `SKD`, or `NULL`), `is_assembly_material`, and `ckd_skd_batch_id`.
  * Bonded stock (`BONDED`) cannot be reserved for production until customs clearance (`CLEARED` / `PARTIAL_CLEARED`) and transfer to a `PRODUCTION` warehouse.

### WP2 — Production Planning, BOM & Production Orders
* **Backend:** `production.controller.ts`, `bom-management.service.ts`, `production-planning.service.ts`, `production-order.service.ts`, `material-availability.service.ts`
* **Frontend:** `ProductionManagementPage.tsx`, `ProductionOrderDetailModal.tsx`

### WP3 — Material Reservation, Kitting, Line Feeding & Satellite Stores (`KMSICAMS-21`)
* **Backend:**
  * Controller: `d:\kanab\backend\src\modules\production\material-execution.controller.ts` (`/api/production/wp3/*`)
  * Service: `d:\kanab\backend\src\modules\production\services\material-execution.service.ts`
  * Entities: `MaterialPickingList`, `MaterialPickingListLine`, `MaterialIssue`, `MaterialIssueLine`, `SatelliteStoreConfig`, `LineSideTransfer`, `LineSideTransferLine`, `ToolCustody`, `MaterialConsumption`, `MaterialReturn`, `MaterialLoss`, `MaterialMovementLog` + extensions on `ProductionOrderMaterial` and `MaterialReservation`.
* **Frontend:** `d:\kanab\frontend\src\pages\production\MaterialExecutionPage.tsx` (Sidebar: **Line Feeding & Stores**)
  * 6 tabs: Requirements & Reservations, Picking & Issuance, Satellite Stores & Transfers, Tools Custody, Consumption/Returns/Losses, Traceability & Variance.
* **Key Controls:**
  * Atomic reservations use `pessimistic_write` lock on `stock_balance`.
  * `Net Issued = Issued - Returned`; `Consumption Variance = Consumed - Required`.
  * Note: `production_unit` PK is `production_unit_id` (not `unit_id`).

### WP4 — Shop-Floor Assembly Operations & Labour Management
* **Backend:** `assembly-operations.controller.ts` (`/api/production/assembly/*`), `assembly-operations.service.ts`, `AssemblyStage`, `AssemblyWorkstation`, `AssemblyTeam`, `AssemblyTeamMember`, `JobCard`, `JobCardWorkSession`, `JobCardLabourEntry`, `JobCardAssignmentHistory`, `JobCardStatusHistory`
* **Frontend:** `d:\kanab\frontend\src\pages\production\AssemblyOperationsPage.tsx`

---

## 5. Frontend Pages & Navigation (`d:\kanab\frontend\src\pages\`)

* **Auth:** `auth/LoginPage.tsx`
* **Executive & BI:** `dashboard/DashboardPage.tsx`, `reports/ReportsHubPage.tsx`, `reports/ProcurementReportsPage.tsx`
* **Operations & Inventory:** `inventory/InventoryPage.tsx`, `allotment/AllotmentPage.tsx`, `invoices/InvoicesPage.tsx`, `deliveries/DeliveriesPage.tsx`, `approvals/ApprovalsPage.tsx`, `documents/DocumentsPage.tsx`
* **Procurement & Import:** `procurement/ImportRequisitionsPage.tsx`, `procurement/PurchaseOrdersPage.tsx`, `procurement/SuppliersPage.tsx`, `shipments/ShipmentsPage.tsx`, `shipments/ShipmentDetailPage.tsx`
* **Manufacturing & Assembly:** `ckd-skd/CkdSkdIntegrationPage.tsx`, `production/ProductionManagementPage.tsx`, `production/MaterialExecutionPage.tsx`, `production/AssemblyOperationsPage.tsx`
* **Sales & Finance:** `customers/CustomersPage.tsx`, `enquiries/EnquiriesPage.tsx`, `bookings/BookingsPage.tsx`, `payments/PaymentsPage.tsx`, `ledger/StatementOfAccountPage.tsx`, `settlement/SettlementPage.tsx`
* **Master & Admin:** `products/ProductsPage.tsx`, `spare-parts/SparePartsPage.tsx`, `vehicles/VehiclesPage.tsx`, `users/UsersPage.tsx`, `audit/AuditLogsPage.tsx`, `settings/CompanyProfilePage.tsx`

---

## 6. Seeded Demo Accounts & Deployment Commands

### Seeded Accounts
| Role | Username / Email | Password |
|---|---|---|
| **Admin** | `admin` / `admin@kanabmotors.com` | `Admin@123` |
| **Procurement** | `procurement` / `procurement@kanabmotors.com` | `Procure@123` |
| **Inventory** | `inventory` / `inventory@kanabmotors.com` | `Inventory@123` |
| **Finance** | `finance` / `finance@kanabmotors.com` | `Finance@123` |
| **Sales** | `sales` / `sales@kanabmotors.com` | `Sales@123` |

### Build & Docker Hub Push (Local Windows PowerShell)
```powershell
cd d:\kanab\backend; npm run build
cd d:\kanab\frontend; npm run build

cd d:\kanab; docker build -t poggab/kanab-backend:latest ./backend; if ($LASTEXITCODE -eq 0) { docker push poggab/kanab-backend:latest }
cd d:\kanab; docker build -t poggab/kanab-frontend:latest ./frontend; if ($LASTEXITCODE -eq 0) { docker push poggab/kanab-frontend:latest }
```

### VPS Deploy
```bash
docker compose pull && docker compose up -d
```

### Existing Testing Guides in `d:\kanab`
* `TESTING_GUIDE_KMSICAMS_19_CKD_SKD_12_STORIES.md` (WP1 — 12 stories)
* `TESTING_GUIDE_MANAGER_REVIEW_CKD_SKD_IDENTIFICATION.md` (WP1 Manager Review)
* `TESTING_GUIDE_WP2_PRODUCTION_MANAGEMENT.md` (WP2)
* `TESTING_GUIDE_WP3_MATERIAL_EXECUTION.md` (WP3)
* `TESTING_GUIDE_WP4_ASSEMBLY_OPERATIONS_LABOUR.md` (WP4)
* `END_TO_END_CLIENT_DEMO_TESTING_GUIDE.md` & `HOSTINGER_VPS_DEPLOYMENT_GUIDE.md`
