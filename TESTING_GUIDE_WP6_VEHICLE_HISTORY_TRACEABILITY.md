# End-to-End Testing Guide: Package 6 – VIN-Based Digital Vehicle History & Component Traceability

This guide provides detailed, step-by-step test cases (`TC-1.1` through `TC-9.2`), exact UI navigation paths, **every form field and sample value to insert**, negative validation tests, and expected results covering **Sections 3.1 through 3.14** of **Package 6 (VIN-Based Digital Vehicle History & Component Traceability)** in the **KANAB Motors ERP**.

---

## 0. Foundation & Prerequisites (Master Data Setup)

Before testing **Package 6**, ensure the following baseline data exists from **Work Packages 1–5** and **Sales/Inventory**:

### 0.1 User Accounts & Role Permissions (`Users & Roles`)
1. **Admin / Supervisor User:** `admin` / `Admin@123` (has `VEHICLES_VIEW`, `VEHICLES_MANAGE`, `PRODUCTS_MANAGE`, `JOB_CARDS_MANAGE`, `INVENTORY_MANAGE`, `WAREHOUSES_MANAGE`).

### 0.2 Warehouses (`Inventory / Warehouses`)
1. **Eligible Warehouse:** `Kality Assembly Plant Warehouse` (`warehouseClassification = PRODUCTION`).
2. **Bonded Warehouse (Negative Test):** `2 Main warehouse` (`warehouseClassification = BONDED`).

### 0.3 Products & Registered Component Serials (`Product Master` & `CKD/SKD Assembly Sync`)
1. **Vehicle Model:** `BP-002 — kanab-0032` (or `KB-000111 — BM 200 Motorcycle`).
2. **Serialized Component Products:**
   * Battery item (e.g. `BAT-72V` or any active component)
   * Motor item (e.g. `MOT-3KW`)
   * Controller item (e.g. `CTRL-72V`)
3. **Registered Serials in `CKD/SKD Assembly Sync → 4. VIN & Component Serials`:**
   * **2 VINs** assigned to production units / vehicles (e.g. `KNB322026000001`, `KNB322026000002`).
   * **At least 2 Battery serials** in `RECEIVED` / `AVAILABLE` status in an eligible warehouse (e.g. `BAT-2026-0001`, `BAT-2026-0002`).
   * **At least 1 Motor serial** (e.g. `MTR-2026-0001`) and **1 Controller serial** (e.g. `CTRL-2026-0001`) in `RECEIVED` / `AVAILABLE` status.
   * **1 Bonded Serial (Negative Test):** 1 component serial linked to a `BONDED` warehouse (`2 Main warehouse`).

---

## Navigation Entry Point
1. Log into the frontend (`admin` / `Admin@123`).
2. In the left sidebar, click **VIN Digital History** (*Lifecycle & Component Traceability*).
3. Verify the main tabs are visible:
   * **Unified VIN & Serial Search**
   * **Component Traceability Config**
   * *(Once a vehicle is opened)* **Vehicle Profile: `<VIN>`** with **10 section tabs** (`1. Overview` through `10. Timeline`).

---

## Test Suite 1: Component Serial Traceability Configuration (Section 3.3)

### TC-1.1: Configure Mandatory Serialized Components (Battery, Motor, Controller)
* **Navigation:** **VIN Digital History → Component Traceability Config** tab.
* **Steps:**
  1. Click **Configure Component** and enter:
     * **Component Product:** Select your Battery product (e.g. `BAT-72V`)
     * **Category:** `BATTERY`
     * **Installation Checkpoint:** `OP-BAT-02`
     * **Serial Tracking Required:** Checked | **Mandatory for Vehicle:** Checked | **Replacement Allowed:** Checked
  2. Click **Save Configuration**.
  3. Repeat for **Motor** (`CATEGORY = MOTOR`, Checkpoint = `OP-10`) and **Controller** (`CATEGORY = CONTROLLER`, Checkpoint = `OP-BAT-02`).
* **Expected Result:**
  * All 3 component configurations appear in the table with `Serial Required = Yes`, `Mandatory = Yes`, `Replacement Allowed = Yes`, and status **`ACTIVE`**.

### TC-1.2: Configure Additional Custom Component Category
* **Steps:**
  1. Click **Configure Component**, select an instrument cluster / charger product, set **Category** = `CLUSTER`, uncheck **Mandatory for Vehicle**, and save.
* **Expected Result:**
  * `CLUSTER` rule is saved and active, proving configurability beyond the 3 mandatory components.

---

## Test Suite 2: Component Installation & Eligibility Validation (Sections 3.4 & 3.5)

### TC-2.1: Positive – Install Battery, Motor & Controller Serials onto a VIN
* **Navigation:** **VIN Digital History → Unified VIN & Serial Search** → click **Open Digital History** on `KNB322026000001`.
* **Steps:**
  1. Open tab **`3. Components`** (or click **Install Component** in the header).
  2. Select **`BAT-2026-0001`** from **Select Registered Component Serial**, enter **Remarks:** `Primary 72V battery installed`, and click **Install Component**.
  3. Repeat to install **`MTR-2026-0001`** (`MOTOR`) and **`CTRL-2026-0001`** (`CONTROLLER`).
* **Expected Result:**
  * Success banner: `Component installed and traced to VIN.`
  * All 3 components appear in **Serialized Component Assignments** with status **`ACTIVE`**, installer name, and timestamp.
  * In **CKD/SKD Assembly Sync → 4. VIN & Component Serials**, those serials are now marked **`INSTALLED`**.
  * Tab **`10. Timeline`** records `COMPONENT_INSTALLED` events for each serial.

### TC-2.2: Negative – Reject Installing Same Active Serial into a Second Vehicle
* **Steps:**
  1. Go back to **Unified VIN & Serial Search** and open **`KNB322026000002`**.
  2. Click **Install Component**, type **`BAT-2026-0001`** in **Or Scan / Enter Serial Number**, and click **Install Component**.
* **Expected Result:**
  * **Rejected (400):** Error banner rejects the duplicate installation (serial is `INSTALLED` / already actively installed in `KNB322026000001`).

### TC-2.3: Negative – Reject Installing Serial Held in Bonded Warehouse
* **Steps:**
  1. On **`KNB322026000002`**, click **Install Component** and enter/select the serial whose `warehouse_id` is a `BONDED` warehouse (`2 Main warehouse`).
* **Expected Result:**
  * **Rejected (400):** Error banner states the serial is in a bonded warehouse and cannot be installed.

---

## Test Suite 3: Component Removal & Controlled Replacement (Section 3.6)

### TC-3.1: Replace Active Component Without Losing Historical Assignment
* **Navigation:** Open **`KNB322026000001` → `3. Components`** tab.
* **Steps:**
  1. On the **`ACTIVE`** `BAT-2026-0001` row, click **Replace**.
  2. Fill in the **Replace Component** modal:
     * **Old Component Condition:** `DEFECTIVE`
     * **Replacement Reason:** `Cell imbalance detected during voltage check`
     * **New Component Serial:** Select **`BAT-2026-0002`**
  3. Click **Confirm Replacement**.
* **Expected Result:**
  * Success banner: `Component replaced; both old and new serials preserved in history.`
  * **`BAT-2026-0001`** remains visible with status **`REPLACED`** and removal condition `DEFECTIVE`.
  * **`BAT-2026-0002`** appears as **`ACTIVE`**.
  * Tab **`10. Timeline`** logs both `COMPONENT_REMOVED` and `COMPONENT_INSTALLED`.

### TC-3.2: Remove Active Component with Serviceable Condition
* **Steps:**
  1. On **`KNB322026000001` → `3. Components`**, click **Remove** on `MTR-2026-0001`.
  2. Select **Condition:** `SERVICEABLE`, **Removal Reason:** `Removed for bench calibration`, and click **Confirm Removal**.
* **Expected Result:**
  * `MTR-2026-0001` changes to **`REMOVED`** (`SERVICEABLE`), and its serial status returns to `AVAILABLE` so it can be reinstalled or reused.

---

## Test Suite 4: Vehicle Overview & Import / CKD-SKD Traceability (Sections 3.1 & 3.2)

### TC-4.1: Verify Vehicle Digital Profile & Derived Lifecycle Status
* **Navigation:** Open **`KNB322026000001` → `1. Overview`** tab (and compare with a delivered vehicle such as `CHS-UAT-01`).
* **Steps:**
  1. Inspect header cards (**Current Stage**, **Quality Status**, **Current Warehouse**, **Customer / Dealer**) and the **Vehicle Digital Profile** grid.
* **Expected Result:**
  * Displays permanent VIN, model/variant, production order, CKD/SKD batch, production completion date, and derived lifecycle badge (`PRODUCTION_COMPLETED`, `FINISHED_GOODS`, `DELIVERED`, etc.).

### TC-4.2: Verify Import, Purchase Order, Shipment, Receipt & Customs Trail
* **Navigation:** Open **`KNB322026000001` → `2. Import & CKD/SKD`** tab.
* **Expected Result:**
  * Displays linked **PO Number**, **Supplier**, **Shipment**, **B/L Number**, **Batch Code**, **Goods Receipts**, and **Customs Clearances** from Work Package 1.

---

## Test Suite 5: Non-Serialized BOM & Batch/Lot Traceability (Section 3.7)

### TC-5.1: Verify BOM & Batch/Lot Material Traceability
* **Navigation:** Open **`KNB322026000001` → `3. Components`** tab (bottom table: **BOM & Batch/Lot Material Traceability**).
* **Expected Result:**
  * Lists each BOM component (`SP-BJ-CLUTCH`, etc.) with `Qty/Veh`, `Total Req`, and any posted **Consumption #** and **Batch** reference (showing `Order-level` when consumed in bulk rather than falsely claiming a specific VIN batch).

---

## Test Suite 6: Assembly, Quality/Rework & EOL/PDI History (Sections 3.8, 3.9 & 3.10)

### TC-6.1: Verify Assembly Job Cards & Labour Rollup
* **Navigation:** Open **`KNB322026000001` → `4. Assembly`** tab.
* **Expected Result:**
  * Displays all job cards (`TC41-ASM`, `OP-10`, `OP-20`), stages, workstations, assignees, statuses, logged labour hours, and **Total Labour** badge (`1 hrs`).

### TC-6.2: Verify Quality Inspections, Defects, Rework & EOL/PDI Tabs
* **Navigation:** Open **`5. Quality & Rework`** and **`6. EOL & PDI`** tabs.
* **Expected Result:**
  * **`5. Quality & Rework`** displays all WP5 inspections (including failed inspections and rework history without hiding earlier failures).
  * **`6. EOL & PDI`** displays End-of-Line quality checkpoints and PDI inspection records with inspector and result.

---

## Test Suite 7: Finished Goods, Sales, Dispatch & Delivery (Section 3.11)

### TC-7.1: Verify Finished Goods Inventory & Sales/Delivery Traceability
* **Navigation:** Open a finished/delivered vehicle (e.g. `CHS-UAT-01`) → **`7. Finished Goods`** and **`8. Sales & Delivery`** tabs.
* **Expected Result:**
  * **`7. Finished Goods`** displays current warehouse, inventory status (`DELIVERED` / `AVAILABLE_FOR_SALE`), inspection hold flag, and ownership status from Inventory.
  * **`8. Sales & Delivery`** displays linked **Allotment #**, **Customer / Dealer**, **Invoice #**, **Delivery #**, **Delivery Status**, and **Delivered At** timestamp.

---

## Test Suite 8: Warranty & After-Sales Service Integration (Section 3.12)

### TC-8.1: Log Warranty Policy & Service Order Against VIN
* **Navigation:** Open **`KNB322026000001` → `9. Warranty & Service`** tab.
* **Steps:**
  1. Click **Add Warranty / Service Record** and enter:
     * **Record Type:** `WARRANTY_POLICY`
     * **Reference #:** `WP-2026-0001`
     * **Service Center / Dealer:** `Kality Flagship Service Center`
     * **Fault / Policy Details:** `24-Month / 20,000 km Powertrain & Battery Warranty`
  2. Click **Save Record**.
  3. Click **Add Warranty / Service Record** again and enter:
     * **Record Type:** `SERVICE_ORDER`
     * **Reference #:** `SRV-2026-001`
     * **Service Center / Dealer:** `Kality Flagship Service Center`
     * **Replaced Serial #:** `BAT-2026-0002`
     * **Fault / Policy Details:** `1,000 km first scheduled inspection & firmware check`
  4. Click **Save Record**.
* **Expected Result:**
  * Both records appear in **`9. Warranty & Service`**.
  * Both `WARRANTY_POLICY` and `SERVICE_ORDER` events appear in **`10. Timeline`**.
  * Vehicle derived lifecycle status updates to **`IN_SERVICE`**.

---

## Test Suite 9: Unified Search & Complete Filterable Timeline (Sections 3.13 & 3.14)

### TC-9.1: Unified Search by Component Serial (Current & Historical), Batch, Order & Customer
* **Navigation:** **VIN Digital History → Unified VIN & Serial Search** tab.
* **Steps:**
  1. Select Search Key = **`Battery / Motor / Controller Serial`**, enter **`BAT-2026-0001`**, and click **Search**.
     * **Expected:** **Component Serial Traceability Matches** displays `BAT-2026-0001` linked to `KNB322026000001` with status **`REPLACED`** (historical association).
  2. Search **`BAT-2026-0002`** → **Expected:** displays **`CURRENT (ACTIVE)`** on `KNB322026000001`.
  3. Test searching by:
     * **VIN / Chassis Number:** `KNB322026000001`
     * **CKD/SKD Batch:** `CKD-BATCH-2026-5125`
     * **Production Order:** `MO-2026-00009`
     * **Customer / Dealer:** *(customer name from `CHS-UAT-01`)*
* **Expected Result:**
  * Every search key returns the matching vehicle(s) and opens their 10-tab Digital Profile cleanly.

### TC-9.2: Filter Complete Lifecycle Timeline by Module
* **Navigation:** Open **`KNB322026000001` → `10. Timeline`** tab.
* **Steps:**
  1. Inspect chronological events across all modules (`All Modules`).
  2. Filter the dropdown by **`Component Traceability`**, **`Assembly`**, and **`Warranty & Service`**.
* **Expected Result:**
  * Timeline filters accurately to show only events from the selected source module in reverse-chronological order.
