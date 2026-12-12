# End-to-End Testing Guide: KMSICAMS-19 (Work Package 1 – CKD/SKD Import & Inventory Integration, All 12 Stories)

This guide provides detailed, step-by-step test cases (`TC-1.1` through `TC-12.7`), navigation paths, exact sample data to insert, and expected results covering **Stories 1 through 12** of **KMSICAMS-19** in the **KANAB Motors ERP**.

---

## 0. Prerequisites & Master Data Setup (What to Insert First)

Before running the test suites, prepare the following baseline records:

### 0.1 User Accounts
* **Procurement / Import Officer:** User with Purchase Order, Import Shipment, and Goods Receipt permissions.
* **Warehouse / Customs Officer:** User with Inventory, Warehouse Transfer, and CKD/SKD Customs Clearance permissions.
* **Production Planner:** User with CKD/SKD Integration, BOM, and Production Reservation permissions.

### 0.2 Warehouses (Inventory & Warehouses)
Ensure these warehouses exist (and verify/set their classification under **CKD/SKD Integration → 2. Customs & Bonded Control / Warehouses**):
1. **Warehouse 1 (Bonded):** `WH-BONDED-01` — *Modjo Bonded Customs Warehouse* (Type / Classification = `BONDED`, `is_bonded = true`, `is_production_eligible = false`).
2. **Warehouse 2 (Production):** `WH-PROD-01` — *Main Assembly Plant Warehouse* (Type / Classification = `PRODUCTION`, `is_bonded = false`, `is_production_eligible = true`).
3. **Warehouse 3 (General / Spare Parts):** `WH-GEN-01` — *Central Spare Parts Warehouse* (Type / Classification = `GENERAL` / `SALES`).

### 0.3 Products (Products → Add Product)
Insert the following 6 products with exact classifications:
| Item Code | Item Name | Product Classification (`itemType`) | UoM | Selling Price |
|---|---|---|---|---|
| `VEH-KANAB-EV1` | `KANAB EV1 Sedan (Finished Vehicle)` | `Finished Vehicle (VEHICLE)` | `UNIT` | `25000` |
| `CKD-EV1-KIT` | `KANAB EV1 CKD Body & Chassis Kit` | `CKD Kit (CKD_KIT)` | `KIT` | `14500` |
| `SKD-EV1-KIT` | `KANAB EV1 SKD Semi-Knocked Kit` | `SKD Kit (SKD_KIT)` | `KIT` | `18500` |
| `CMP-EV1-BAT` | `EV1 60kWh LFP Battery Pack` | `Assembly Component (CKD_COMPONENT)` | `PCS` | `4200` |
| `CMP-EV1-MOT` | `EV1 150kW Electric Drive Motor` | `Assembly Component (CKD_COMPONENT)` | `PCS` | `2100` |
| `SPR-FILTER-01` | `EV1 Cabin Air Filter (Spare Part)` | `Spare Part (SPARE_PART)` | `PCS` | `35` |

### 0.4 Supplier & BOM Setup
* **Supplier:** `SUP-CN-01` — *Shanghai EV Auto Components Ltd.* (Currency: `USD`).
* **BOM for `VEH-KANAB-EV1`:**
  * Line 1: `CKD-EV1-KIT`, Qty `1`
  * Line 2: `CMP-EV1-BAT`, Qty `1`
  * Line 3: `CMP-EV1-MOT`, Qty `1`

---

## Navigation Entry Points
* **Products:** Left sidebar → **Products**
* **Purchase Orders:** Left sidebar → **Procurement → Purchase Orders**
* **Import Shipments & Receipts:** Left sidebar → **Import Shipments**
* **Inventory & Transfers:** Left sidebar → **Inventory / Warehouses**
* **CKD/SKD Integration (WP1):** Left sidebar → **CKD/SKD Integration** (Tabs: `1. Batches & Receipts`, `2. Customs & Bonded Control`, `3. Release to Production`, `4. VIN & Component Serials`, `5. BOM & Stock Eligibility`, `6. Integration Events & Map`)

---

## Test Suite 1: Story 1 – Architecture & Existing Module Mapping

### TC-1.1: Verify Reuse of Existing Import & Inventory Modules (No Duplicate Stock Ledger)
* **Steps:**
  1. Open **CKD/SKD Integration** → **6. Integration Events & Map** tab.
  2. Inspect the **Integration Architecture / Module Mapping** panel.
* **Expected Result:**
  * Confirms direct integration with existing tables/modules: `purchase_order`, `purchase_order_line`, `import_shipment`, `shipment_line`, `shipment_receipt`, `landed_cost`, `inventory_balance`, and `stock_movement`.
  * No separate standalone "assembly stock balance" table is maintained; all quantities reflect `inventory_balance`.

---

## Test Suite 2: Story 2 – CKD/SKD Batch & Import Traceability Data Model

### TC-2.1: Create Mixed-Line Purchase Order & Import Shipment
* **Steps:**
  1. Go to **Procurement → Purchase Orders → Create Purchase Order**.
  2. Select Supplier `SUP-CN-01`, Currency `USD`, Order Date = Today.
  3. Add 4 lines:
     * Line 1: `CKD-EV1-KIT`, Qty `5`, Unit Price `12000`, **Purpose:** `CKD Assembly` (`CKD_ASSEMBLY`)
     * Line 2: `CMP-EV1-BAT`, Qty `5`, Unit Price `3500`, **Purpose:** `CKD Assembly` (`CKD_ASSEMBLY`)
     * Line 3: `CMP-EV1-MOT`, Qty `5`, Unit Price `1800`, **Purpose:** `CKD Assembly` (`CKD_ASSEMBLY`)
     * Line 4: `SPR-FILTER-01`, Qty `10`, Unit Price `20`, **Purpose:** `Spare Parts` (`SPARE_PARTS`)
  4. Save and **Approve/Confirm** the PO (note PO number, e.g. `PO-2026-001`).
  5. Go to **Import Shipments → Create Shipment**:
     * **Shipment / BL No:** `BL-CKD-2026-001`
     * **Classification:** `CKD`
     * **Origin / Port:** `Shanghai -> Djibouti -> Modjo`
     * Add all 4 lines from `PO-2026-001`.
* **Expected Result:**
  * PO and Shipment are saved and linked (`shipment_line.po_line_id` → `purchase_order_line.po_line_id`).

### TC-2.2: Receive Shipment (Partial + Full) & Verify Automatic Receipt Traceability
* **Steps:**
  1. Open shipment `BL-CKD-2026-001` → **Receive Goods** into `WH-BONDED-01` (*Modjo Bonded Customs Warehouse*).
  2. **First Partial Receipt:** Receive `CKD-EV1-KIT` Qty = `3` (leave `2` pending).
  3. **Second Receipt (Remaining):** Receive `CKD-EV1-KIT` Qty = `2`, `CMP-EV1-BAT` Qty = `5`, `CMP-EV1-MOT` Qty = `5`, and `SPR-FILTER-01` Qty = `10`.
* **Expected Result:**
  * Two separate receipts exist against `BL-CKD-2026-001` for `CKD-EV1-KIT` (3 + 2 = 5).
  * Each receipt automatically records `po_line_id`, `procurement_purpose = CKD_ASSEMBLY`, `assembly_type = CKD`, `is_assembly_material = true` (and for `SPR-FILTER-01`: `procurement_purpose = SPARE_PARTS`, `assembly_type = NULL`, `is_assembly_material = false`).

### TC-2.3: Create Multiple CKD/SKD Batches Against One Shipment & Link Receipts
* **Steps:**
  1. Go to **CKD/SKD Integration → 1. Batches & Receipts**.
  2. Click **Create Batch** (#1) and insert:
     * **Batch Code:** `CKD-BATCH-2026-001A`
     * **Kit Type:** `CKD (Completely Knocked Down)`
     * **Planned Quantity:** `3`
     * **Import Shipment:** `BL-CKD-2026-001`
     * **Vehicle Model / Product Item:** `CKD-EV1-KIT`
  3. Click **Create Batch** (#2) and insert:
     * **Batch Code:** `CKD-BATCH-2026-001B`
     * **Kit Type:** `CKD (Completely Knocked Down)`
     * **Planned Quantity:** `2`
     * **Import Shipment:** `BL-CKD-2026-001`
     * **Vehicle Model / Product Item:** `CKD-EV1-KIT`
  4. Click **Link Goods Receipt**:
     * Link Receipt #1 (Qty `3`, tagged `[CKD]` + `PO-2026-001`) to `CKD-BATCH-2026-001A`.
     * Link Receipt #2 (Qty `2`, tagged `[CKD]` + `PO-2026-001`) to `CKD-BATCH-2026-001B`.
* **Expected Result:**
  * Both batches are created under the same shipment `BL-CKD-2026-001`.
  * Each receipt stores `ckd_skd_batch_id` pointing to its respective batch.

---

## Test Suite 3: Story 3 – Bonded Warehouse Control

### TC-3.1: Verify Bonded Stock Visibility & Production Exclusion After Receipt
* **Steps:**
  1. Go to **Inventory / Stock Balances** and filter for `WH-BONDED-01`.
  2. Go to **CKD/SKD Integration → 5. BOM & Stock Eligibility** and select `VEH-KANAB-EV1` (Qty `5`).
* **Expected Result:**
  * `WH-BONDED-01` shows `CKD-EV1-KIT = 5`, `CMP-EV1-BAT = 5`, `CMP-EV1-MOT = 5`.
  * **BOM & Stock Eligibility** shows **Production-Eligible Available Qty = `0`** and **Bonded / Uncleared Qty = `5`** for each component.

---

## Test Suite 4: Story 4 – Customs Clearance Validation & Release Gate

### TC-4.1: Negative – Attempt Transfer / Production Release Before Customs Clearance
* **Steps:**
  1. Go to **CKD/SKD Integration → 3. Release to Production**.
  2. Attempt to transfer `CKD-EV1-KIT` (Qty `3`) for `CKD-BATCH-2026-001A` from `WH-BONDED-01` to `WH-PROD-01` before customs clearance is completed.
* **Expected Result:**
  * **Blocked:** Error message indicates customs clearance has not been approved/cleared for the batch/shipment.

### TC-4.2: Partial Customs Clearance & Full Customs Clearance
* **Steps:**
  1. Go to **CKD/SKD Integration → 2. Customs & Bonded Control**.
  2. Locate `BL-CKD-2026-001` / `CKD-BATCH-2026-001A` and submit **Partial Customs Clearance**:
     * **Customs Declaration No:** `CUS-2026-001-PART1`
     * **Customs Status:** `PARTIAL_CLEARED`
     * **Cleared Quantity:** `3`
     * **Notes:** `"First 3 CKD kits cleared by Ethiopian Customs"`
  3. Verify `CKD-BATCH-2026-001A` (Qty `3`) is cleared while `CKD-BATCH-2026-001B` (Qty `2`) remains `PENDING` / `BONDED`.
  4. Later, submit clearance for `CKD-BATCH-2026-001B`:
     * **Customs Declaration No:** `CUS-2026-001-PART2`
     * **Customs Status:** `CLEARED`
     * **Cleared Quantity:** `2`
* **Expected Result:**
  * Partial clearance unlocks only the cleared quantity (`3`); remaining `2` stay locked under customs control until the second clearance.

---

## Test Suite 5: Story 5 – Bonded-to-Production Warehouse Transfer

### TC-5.1: Transfer Cleared Stock via Existing Inventory Movement
* **Steps:**
  1. Go to **CKD/SKD Integration → 3. Release to Production**.
  2. Select `CKD-BATCH-2026-001A` (Cleared Qty `3`), insert:
     * **Source Warehouse:** `WH-BONDED-01`
     * **Destination Warehouse:** `WH-PROD-01`
     * **Quantity:** `3`
     * **Reference:** `REL-CKD-2026-001A`
  3. Submit transfer. Also transfer `CMP-EV1-BAT` (Qty `3`) and `CMP-EV1-MOT` (Qty `3`) after clearing them.
* **Expected Result:**
  * `WH-BONDED-01` balance decreases by `3`; `WH-PROD-01` balance increases by `3`.
  * Standard `stock_movement` transaction is created with reference `REL-CKD-2026-001A` and source batch/shipment IDs.

---

## Test Suite 6: Story 6 – VIN, Chassis, Motor & Battery Serial-Number Management

### TC-6.1: Capture Individual Serial Numbers & Bulk Import Serial List
* **Steps:**
  1. Go to **CKD/SKD Integration → 4. VIN & Component Serials**.
  2. Register **Unit 1** individually for `CKD-BATCH-2026-001A`:
     * **VIN / Chassis Number:** `KNBEV120260000001`
     * **Engine / Motor Serial:** `MTR-EV1-2026-001`
     * **Battery Serial:** `BAT-EV1-2026-001`
  3. Use **Bulk Import Serials** (or add Units 2 & 3):
     * Unit 2: VIN `KNBEV120260000002`, Motor `MTR-EV1-2026-002`, Battery `BAT-EV1-2026-002`
     * Unit 3: VIN `KNBEV120260000003`, Motor `MTR-EV1-2026-003`, Battery `BAT-EV1-2026-003`
* **Expected Result:**
  * All 3 serial sets appear with status `AVAILABLE` / `RECEIVED`, linked to `CKD-BATCH-2026-001A` and `BL-CKD-2026-001`.

### TC-6.2: Negative – Duplicate & Missing Mandatory Serial Validation
* **Steps:**
  1. Attempt to register a new unit with duplicate VIN `KNBEV120260000001` or duplicate Battery `BAT-EV1-2026-001`.
  2. Attempt to submit a serialized vehicle unit with blank/missing mandatory VIN.
* **Expected Result:**
  * Both attempts are **rejected** with explicit validation errors (duplicate serial blocked; missing mandatory serial blocked).

### TC-6.3: Retrieve Serials by Batch & Shipment
* **Steps:**
  1. Filter the Serials table by **Batch:** `CKD-BATCH-2026-001A` and by **Shipment:** `BL-CKD-2026-001`.
* **Expected Result:**
  * Displays the exact matching 3 serial records without manual re-entry.

---

## Test Suite 7: Story 7 – BOM Integration & Material Requirements Calculation

### TC-7.1: Retrieve BOM, Calculate Requirements & Detect Missing Components
* **Steps:**
  1. Go to **CKD/SKD Integration → 5. BOM & Stock Eligibility**.
  2. Select **Vehicle Model:** `VEH-KANAB-EV1` and enter **Planned Production Qty:** `5`.
* **Expected Result:**
  * System retrieves the existing BOM (`CKD-EV1-KIT`, `CMP-EV1-BAT`, `CMP-EV1-MOT`).
  * Calculates total required = `5` each.
  * Shows `WH-PROD-01` Available = `3`, Missing / Shortage = `2` (because `2` units are still in `WH-BONDED-01` or un-transferred).

---

## Test Suite 8 & 9: Stories 8 & 9 – Production Eligibility, Reservation Rules & Status Visibility

### TC-8.1: Positive – Reserve Cleared & Production-Available Stock
* **Steps:**
  1. In **5. BOM & Stock Eligibility** (or **Production Orders**), reserve `2` units of `CKD-EV1-KIT`, `CMP-EV1-BAT`, and `CMP-EV1-MOT` from `WH-PROD-01`.
* **Expected Result:**
  * Reservation succeeds.
  * Stock visibility for `CKD-EV1-KIT` now reads:
    * **Bonded (`WH-BONDED-01`):** `2`
    * **Production On-Hand (`WH-PROD-01`):** `3`
    * **Reserved:** `2`
    * **Available for Production:** `1`

### TC-8.2: Negative – Attempt to Reserve Uncleared, Unavailable, or Already-Reserved Stock
* **Steps:**
  1. **Uncleared / Bonded Stock:** Attempt to reserve `CKD-EV1-KIT` from `WH-BONDED-01`.
  2. **Already-Reserved / Insufficient Unreserved Stock:** Attempt to reserve `2` more units from `WH-PROD-01` (only `1` unreserved unit remains).
  3. **Zero / Unavailable Stock:** Attempt to reserve an item with `0` stock in `WH-PROD-01`.
* **Expected Result:**
  * All 3 attempts are **rejected** with clear eligibility/shortage errors.

---

## Test Suite 10 & 11: Stories 10 & 11 – Landed Cost Integrity & Audit Trail

### TC-10.1: Landed Cost Allocation & Historical Preservation
* **Steps:**
  1. Open **Import Shipments → `BL-CKD-2026-001` → Landed Cost Allocation**.
  2. Insert landed costs:
     * **Ocean Freight:** `2500`
     * **Marine Insurance:** `450`
     * **Customs Duty & Port Fees:** `4200`
  3. Allocate landed cost and save.
  4. Perform a warehouse transfer or reservation in **CKD/SKD Integration**, then re-check the Landed Cost tab.
* **Expected Result:**
  * Landed cost totals and per-unit allocations remain intact and unchanged by production release/reservation operations.

### TC-11.1: Verify Audit Trail (`integration_event` & Historical Records)
* **Steps:**
  1. Go to **CKD/SKD Integration → 6. Integration Events & Map**.
  2. Inspect the event log table.
* **Expected Result:**
  * Every action is recorded with **Actor**, **Timestamp**, **Event Type**, **Source Reference**, and **Outcome** (including customs clearance changes, release approvals, transfers, serial captures, reservation decisions, and blocked failure attempts).
  * Original PO, Shipment, Goods Receipt, and Landed Cost records remain intact without deletion or overwrite.

---

## Test Suite 12: Story 12 – Receipt Cancellation/Reversal & Full Regression Checklist

### TC-12.1: Receipt Cancellation / Reversal Consistency
* **Steps:**
  1. Create a test PO (`1` unit of `SPR-FILTER-01`, Purpose `SPARE_PARTS`), create a shipment, and receive it into `WH-GEN-01`.
  2. Cancel / reverse the goods receipt using the existing receipt reversal workflow.
* **Expected Result:**
  * Inventory balance reverts cleanly to `0`, movement history retains the original receipt + reversal audit entry, and no orphaned stock remains.

### TC-12.2: Existing Non-CKD Workflows Regression Checklist
Verify all existing workflows continue operating normally:
- [ ] Standard **Purchase Order** creation, edit, approval, and cancellation.
- [ ] Standard **Import Shipment** staging and PO consolidation.
- [ ] Standard **Goods Receipt** for `SPARE_PARTS` / `GENERAL_PURCHASE` (`is_assembly_material = false`).
- [ ] Standard **Landed Cost Allocation** and cost reporting.
- [ ] Standard **Warehouse Transfer** between non-bonded warehouses.
- [ ] **Stock Valuation & Inventory Reporting** accuracy.
