# End-to-End Testing Guide: WP3 – Material Reservation, Kitting, Line Feeding & Satellite Store Management (KMSICAMS-21)

This guide provides detailed, step-by-step test cases (`TC-1.1` through `TC-12.2`), exact UI navigation paths, **every form field and exact sample value to insert**, negative validation tests, and expected results covering **Sections 2.1 through 2.12** of **Package 3 (KMSICAMS-21)** in the **KANAB Motors ERP**.

---

## 0. Prerequisites & Master Data Setup (What to Insert First)

Before testing **WP3**, ensure the following baseline data exists from **WP1** and **WP2**:

### 0.1 Warehouses & Locations (`Inventory / Warehouses`)
1. **Main Production Warehouse (Eligible):** `WH-PROD-01` — *Main Assembly Plant Warehouse* (`warehouseClassification = PRODUCTION`).
2. **Satellite Store (Eligible):** `WH-SAT-LINE1` — *Assembly Line 1 Satellite Store* (`warehouseClassification = SATELLITE_STORE`).
3. **Bonded Warehouse (Excluded — Negative Test):** `WH-BONDED-01` — *Modjo Bonded Customs Warehouse* (`warehouseClassification = BONDED`).

### 0.2 Products & Stock (`Products` & `Inventory`)
Ensure these items exist and have stock in `WH-PROD-01`:
| Item Code | Item Name | Role / Type | Initial Stock in `WH-PROD-01` |
|---|---|---|---|
| `VEH-KANAB-EV1` | `KANAB EV1 Sedan` | Finished Vehicle (`VEHICLE`) | `0` |
| `BAT-72V` | `72V 40Ah LFP Battery` | Serialized BOM Component (`CKD_COMPONENT`) | `100` |
| `MOT-3KW` | `3kW Drive Motor` | Serialized BOM Component (`CKD_COMPONENT`) | `100` |
| `CTRL-72V` | `72V Motor Controller` | Serialized BOM Component (`CKD_COMPONENT`) | `100` |
| `CONS-GREASE-01` | `Lithium Assembly Grease (Tube)` | Non-BOM Consumable (`GENERAL_ITEM`) | `50` |
| `TOOL-TORQUE-01` | `Digital Torque Wrench` | Reusable Tool (`GENERAL_ITEM`) | `5` |

### 0.3 Approved Production Order (`Production & BOM → Production Orders`)
Create & **Approve / Release** a Production Order for `VEH-KANAB-EV1`:
* **Order Number:** e.g. `PO-ASM-2026-001` (or `PRO-2026-001`)
* **Vehicle Model:** `VEH-KANAB-EV1`
* **Planned Quantity:** `100` (or `10` for smaller test runs — in this guide we use `100` to match the Section 2.7 battery example)
* **Warehouse:** `WH-PROD-01` (*Main Assembly Plant Warehouse*)
* **Production Line:** `Assembly Line 1`

---

## Navigation Entry Point
1. Log into the frontend (`admin` / `Admin@123`).
2. In the left sidebar, click **Line Feeding & Stores** (under *Production & BOM*).
3. Select your Production Order (`PRO-2026-001`) in the top-right **Production Order** dropdown.
4. Verify the 6 tabs are visible:
   * **1. Requirements & Reservations**
   * **2. Picking & Issuance**
   * **3. Satellite Stores & Transfers**
   * **4. Tools Custody**
   * **5. Consumption, Returns & Losses**
   * **6. Traceability & Variance**

---

## Test Suite 1: Material Requirement Integration & Supplementary Materials (Section 2.1)

### TC-1.1: Verify Order Material Requirement Balances
* **Steps:**
  1. Open **1. Requirements & Reservations** tab.
  2. Inspect the **2.1 Order Material Requirements & Balances** table for `PRO-2026-001`.
* **Expected Result:**
  * Displays each BOM component (`BAT-72V`, `MOT-3KW`, `CTRL-72V`) with:
    * `Required = 100`, `Reserved = 0`, `Issued = 0`, `Returned = 0`, `Net Issued = 0`, `Consumed = 0`, `Damaged = 0`, `Outstanding = 100`, `Type = BOM`.

### TC-1.2: Add Controlled Supplementary Non-BOM Material
* **Fields to Insert (Add Supplementary Material card):**
  * **Select Consumable / Item:** `CONS-GREASE-01 — Lithium Assembly Grease (Tube)`
  * **Quantity:** `10`
  * **Reason / Authorization note:** `Extra lithium grease needed for Line 1 axle assembly`
* **Steps:**
  1. Fill the fields above and click **Add Supplementary Requirement**.
* **Expected Result:**
  * Success banner: `Supplementary material added`.
  * `CONS-GREASE-01` appears in the **2.1 Order Material Requirements & Balances** table with `Required = 10`, `Outstanding = 10`, and badge **`Supplementary`**.
  * Original BOM version on the Production Order remains unchanged.

---

## Test Suite 2: Atomic Material Reservation Management (Section 2.2)

### TC-2.1: Negative – Reject Reservation from Bonded / Ineligible Warehouse
* **Fields to Insert (2.2 Atomic Material Reservation card):**
  * **Select Component:** `BAT-72V — 72V 40Ah LFP Battery`
  * **Select Eligible Warehouse:** `WH-BONDED-01 (BONDED)`
  * **Qty:** `10`
  * **Strategy:** `FIFO`
* **Steps:** Click **Reserve Stock Atomically**.
* **Expected Result:**
  * **Rejected (400):** Error banner states warehouse is `BONDED` and not eligible for production reservation.

### TC-2.2: Negative – Reject Over-Reservation Beyond Available Stock
* **Fields to Insert:**
  * **Select Component:** `BAT-72V — 72V 40Ah LFP Battery`
  * **Select Eligible Warehouse:** `WH-PROD-01 (PRODUCTION)`
  * **Qty:** `150` (more than available `100`)
  * **Strategy:** `FIFO`
* **Steps:** Click **Reserve Stock Atomically**.
* **Expected Result:**
  * **Rejected (400):** Error states `Insufficient eligible available stock. Requested: 150, Available: 100`.

### TC-2.3: Positive – Atomic Partial & Full Reservation (`FIFO` / `BATCH`)
* **Fields to Insert:**
  1. **First Partial Reservation:**
     * **Select Component:** `BAT-72V — 72V 40Ah LFP Battery`
     * **Select Eligible Warehouse:** `WH-PROD-01 (PRODUCTION)`
     * **Qty:** `60`
     * **Strategy:** `FIFO`
     * Click **Reserve Stock Atomically**.
  2. **Second Partial Reservation (Remaining):**
     * **Select Component:** `BAT-72V — 72V 40Ah LFP Battery`
     * **Select Eligible Warehouse:** `WH-PROD-01 (PRODUCTION)`
     * **Qty:** `40`
     * **Strategy:** `Specific Batch` (`BATCH`)
     * Click **Reserve Stock Atomically**.
* **Expected Result:**
  * Two reservation rows appear in **Active & Historical Reservations** (`60` + `40` = `100` reserved), `status = ACTIVE`.
  * `stock_balance.quantity_reserved` for `BAT-72V` in `WH-PROD-01` increases to `100`; `quantity_available` becomes `0`.
  * **2.1 Order Material Requirements & Balances** updates `Reserved = 100`.

---

## Test Suite 3: Material Picking List Generation & Execution (Section 2.3)

### TC-3.1: Generate Picking List from Active Reservations
* **Steps:**
  1. Go to **2. Picking & Issuance** tab.
* **Fields to Insert (2.3 Generate Picking List card):**
  * **Source Warehouse:** `WH-PROD-01 — Main Assembly Plant Warehouse`
  * **Destination Satellite Store (Optional):** `WH-SAT-LINE1 — Assembly Line 1 Satellite Store`
  * **Destination Line:** `Assembly Line 1`
  * **Priority:** `HIGH`
* **Steps (cont.):**
  2. Click **Generate Picking List**.
* **Expected Result:**
  * Success banner: `Picking list generated`.
  * New picking list `PICK-...` appears with status **`RELEASED_FOR_PICKING`**.
  * Lines show `BAT-72V` (`Reserved: 60` and `40`), `Picked: 0`, `Issued: 0`, and generated `Barcode` (`PK-...`).

### TC-3.2: Record Picked Quantities
* **Steps:**
  1. On the picking list card `PICK-...`, click **Mark All Picked**.
* **Expected Result:**
  * Status transitions to **`FULLY_PICKED`**, `Picked` equals `Reserved` (`60` and `40`), and `PICKING` movement entries are logged.

---

## Test Suite 4: Material Issuance & Reversal (Section 2.4)

### TC-4.1: Issue Picked Materials to Satellite Store / Assembly Line
* **Steps:**
  1. On the `FULLY_PICKED` picking list card, click **2.4 Issue Picked Materials**.
* **Expected Result:**
  * Success banner: `Issued materials for PICK-...`.
  * New **Material Issue Voucher** (`ISS-...`) appears in **2.4 Material Issue Vouchers** with status **`POSTED`**, showing `WH-PROD-01 → WH-SAT-LINE1` and `BAT-72V (100)`.
  * `WH-PROD-01` `quantity_on_hand` decreases by `100` (`100 → 0`) and `quantity_reserved` decreases by `100` (`100 → 0`).
  * `WH-SAT-LINE1` `quantity_on_hand` increases by `100` (`0 → 100`).
  * **2.1 Order Material Requirements** shows `Issued = 100`, `Net Issued = 100`, `Outstanding = 0` — while `Consumed` is still `0` (issuance ≠ consumption).

### TC-4.2: Issue Reversal (Optional Regression Check)
* **Steps:**
  1. On an unconsumed `ISS-...` voucher, click **Reverse** (or test on a separate small `CONS-GREASE-01` issue of `2` units so `BAT-72V` stays issued for Test Suite 7).
* **Expected Result:**
  * Voucher status becomes **`REVERSED`**, stock balances revert atomically, and a `REVERSAL` movement is logged.

---

## Test Suite 5: Satellite Store Configuration, Line Transfers & Replenishment (Section 2.5)

### TC-5.1: Configure Satellite Store with Min/Max/Reorder Thresholds
* **Steps:**
  1. Go to **3. Satellite Stores & Transfers** tab.
* **Fields to Insert (2.5 Configure Satellite Store / Line Location card):**
  * **Warehouse:** `WH-SAT-LINE1 (SATELLITE_STORE)`
  * **Store Role:** `Satellite Store` (`SATELLITE_STORE`)
  * **Production Line:** `Assembly Line 1`
  * **Workstation:** `Battery Station B1`
  * **Min Qty:** `20`
  * **Max Qty:** `100`
  * **Reorder Qty:** `50`
* **Steps (cont.):** Click **Save Satellite Store Config**.
* **Expected Result:**
  * Satellite store configuration is saved. When `WH-SAT-LINE1` stock for an item drops below `20`, a **Replenishment Alert** automatically appears at the top of Tab 3.

### TC-5.2: Create & Complete Line-Side Transfer (`SUBMITTED` → `APPROVED` → `IN_TRANSIT` → `COMPLETED`)
* **Fields to Insert (Create Line-Side / Satellite Transfer card):**
  * **Source Warehouse:** `WH-PROD-01`
  * **Destination Satellite Store:** `WH-SAT-LINE1`
  * **Component:** `CONS-GREASE-01 — Lithium Assembly Grease (Tube)`
  * **Qty:** `10`
  * **Line:** `Assembly Line 1`
* **Steps:**
  1. Click **Submit Line Transfer**.
  2. On the new `LTRF-...` row in **Line-Side Transfers**, click **Approve** → **Dispatch** → **Confirm Receipt**.
* **Expected Result:**
  * Status advances `SUBMITTED` → `APPROVED` → `IN_TRANSIT` → `COMPLETED`.
  * `WH-PROD-01` decreases by `10` (`50 → 40`) and `WH-SAT-LINE1` increases by `10` (`0 → 10`).

---

## Test Suite 6: Reusable Tool & Equipment Custody (Section 2.6)

### TC-6.1: Issue Tool & Return Without Consuming Inventory
* **Steps:**
  1. Go to **4. Tools Custody** tab.
* **Fields to Insert (2.6 Issue Reusable Tool / Equipment card):**
  * **Tool Item:** `TOOL-TORQUE-01 — Digital Torque Wrench`
  * **Warehouse:** `WH-PROD-01`
  * **Responsible Employee:** Select any operator/user (e.g., `admin` / `inventory`)
  * **Tool Serial Code:** `TQ-2026-009`
  * **Workstation:** `Battery Station B1`
* **Steps (cont.):**
  1. Click **Issue Tool** → verify `TOOL-...` row appears with status **`ISSUED`**.
  2. Click **Return Good** (or **Return Damaged** on a second test tool).
* **Expected Result:**
  * Status updates to **`RETURNED`** (`returnCondition = GOOD`), and `TOOL_ISSUANCE` + `TOOL_RETURN` are logged without treating the tool as consumed material.

---

## Test Suite 7: Actual Consumption, Unused Returns & Material Losses (Sections 2.7, 2.8, 2.9)

This suite reproduces the exact **Section 2.7 Example**: **100 batteries issued → 95 consumed, 3 unused/returned, 2 damaged**.

### TC-7.1: Record Actual Consumption (`95` Batteries Consumed)
* **Steps:**
  1. Go to **5. Consumption, Returns & Losses** tab.
* **Fields to Insert (2.7 Record Actual Consumption card):**
  * **From Issued Line:** Select `ISS-...: BAT-72V (Issued 100)`
  * **Component:** `BAT-72V` (auto-filled)
  * **Line / Warehouse:** `WH-SAT-LINE1` (auto-filled)
  * **Consumed Qty:** `95`
* **Steps (cont.):** Click **Post Consumption**.
* **Expected Result:**
  * `CONS-...` entry is posted (`POSTED`).
  * `WH-SAT-LINE1` `quantity_on_hand` drops by `95` (`100 → 5`).
  * Attempting to consume `10` more (`95 + 10 > 100`) is **rejected**.

### TC-7.2: Return Unused Materials (`3` Batteries Returned in `GOOD` Condition)
* **Fields to Insert (2.8 Return Unused Materials card):**
  * **Component:** `BAT-72V — 72V 40Ah LFP Battery`
  * **Destination Warehouse:** `WH-PROD-01 — Main Assembly Plant Warehouse`
  * **Return Qty:** `3`
  * **Condition:** `GOOD (Eligible Stock)`
  * **Reason:** `3 unused batteries returned from Line 1 after order completion`
* **Steps:** Click **Return to Warehouse**.
* **Expected Result:**
  * `RET-...` entry is created with condition `GOOD`.
  * `WH-PROD-01` eligible stock increases by `3` (`0 → 3`).

### TC-7.3: Report Damaged / Wasted Material & Approve Write-Off (`2` Batteries Damaged)
* **Fields to Insert (2.9 Damaged / Rejected / Wasted Material card):**
  * **Component:** `BAT-72V — 72V 40Ah LFP Battery`
  * **Warehouse:** `WH-SAT-LINE1 — Assembly Line 1 Satellite Store`
  * **Qty:** `2`
  * **Loss Category:** `Damaged during assembly` (`DAMAGED_ASSEMBLY`)
  * **Reason:** `2 battery casings cracked during Line 1 mounting`
* **Steps:**
  1. Click **Quarantine & Report Loss** → verify `LOSS-...` appears with status **`QUARANTINED`** (`quantity_on_hold` incremented by `2`, excluded from eligible stock).
  2. Click **Approve Write-Off**.
* **Expected Result:**
  * Status updates to **`WRITE_OFF_APPROVED`**, `quantity_on_hold` and `quantity_on_hand` decrement by `2`, and `SCRAP_WRITEOFF` is logged.

---

## Test Suite 8: End-to-End Movement History & Variance Reports (Sections 2.10, 2.11, 2.12)

### TC-8.1: Verify Complete Traceability & Variance Calculations
* **Steps:**
  1. Go to **6. Traceability & Variance** tab.
  2. Inspect **2.12 Material Availability, Unissued & Variance Report** for `PRO-2026-001` (`BAT-72V`).
  3. Inspect **2.11 End-to-End Material Movement History**.
* **Expected Result:**
  * **Variance Report (`BAT-72V`):**
    * `Required = 100`
    * `Reserved = 100`, `Unreserved = 0`
    * `Issued = 100`, `Returned = 3`, **`Net Issued = 97`** (`100 - 3`)
    * `Unissued = 3` (`100 - 97`)
    * `Consumed = 95`
    * `Damaged = 2`
    * **`Variance (Cons - Req) = -5`** (`95 - 100`)
  * **Movement History:** Displays chronological audit rows for `RESERVATION`, `PICKING`, `ISSUANCE`, `LINE_RECEIPT`, `TOOL_ISSUANCE`, `TOOL_RETURN`, `CONSUMPTION`, `RETURN`, `DAMAGE_QUARANTINE`, and `SCRAP_WRITEOFF`, each with transaction reference, source/destination warehouse, quantity, user, and timestamp.
