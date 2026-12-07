# End-to-End Frontend Testing Guide: Work Package 2 – Production Planning, BOM & Production Order Management

This guide provides step-by-step frontend test scenarios, navigation paths, inputs, and expected results covering **Sections 2.1 through 2.10** of **Work Package 2** in the **KANAB Motors ERP**.

---

## 0. Prerequisites & Test Data Setup

Before executing the test cases, ensure the following baseline data exists:

1. **Two User Accounts** (to verify **Segregation of Duties**):
   * **User A (Planner / Creator)**: e.g., `planner@kanab.com` (or any user with `INVENTORY_VIEW` / `WAREHOUSES_MANAGE` / `PRODUCTION_*` permissions).
   * **User B (Approver / Admin)**: e.g., `admin@kanab.com` (or a second user with approval permissions).
2. **Warehouses** (configured under **CKD/SKD Assembly Sync → Warehouses** or **Inventory & Warehouses**):
   * **Warehouse 1 (Eligible)**: Classification = `PRODUCTION` (e.g., *Main Assembly Plant*).
   * **Warehouse 2 (Excluded)**: Classification = `BONDED` (e.g., *Modjo Bonded Warehouse*).
3. **Products** (configured under **Products Master**):
   * **Vehicle Model 1**: Active, `itemType = VEHICLE`, `usageType = BOTH` or `ASSEMBLY_ONLY` (e.g., `MOTO-EV-150 – Kanab E-Moto 150`).
   * **Vehicle Model 2**: Active, `itemType = VEHICLE` (e.g., `TRIKE-3W-200 – Kanab 3-Wheeler Cargo`).
   * **Components**: Active, `usageType = BOTH` or `ASSEMBLY_ONLY`:
     * `BAT-72V` (Battery — serialized `BATTERY`)
     * `MOT-3KW` (Motor — serialized `MOTOR`)
     * `CTRL-72V` (Controller — serialized `CONTROLLER`)
     * `BRK-ASSY` (Brake Assembly — non-serialized)
   * **Sales-Only Item (for negative test)**: Active, `usageType = SALES_ONLY` (e.g., `HELMET-01`).
4. **Stock & WP1 Serials**:
   * Stock received into the `PRODUCTION` warehouse for `BAT-72V`, `MOT-3KW`, `CTRL-72V`, `BRK-ASSY`.
   * At least 2 available `VIN` serials registered in **CKD/SKD Assembly Sync → Serials** (status `AVAILABLE` or `RECEIVED`).

---

## Navigation Entry Point
1. Log into the frontend (`http://localhost:5173` or your deployed URL).
2. In the left sidebar, click **Production & BOM** (badge: `WP2`).
3. Verify the 5 top tabs are visible:
   * **Production Dashboard**
   * **Production Plans**
   * **BOM Management**
   * **Production Orders**
   * **Operation Templates**

---

## Test Suite 1: Bill of Materials (BOM) Management (Section 2.3)

### TC-1.1: Create Draft BOM with Validation Rules
* **Steps**:
  1. Go to **BOM Management** tab and click **Create BOM**.
  2. Select Vehicle Model `MOTO-EV-150`, Version `1.0`, Effective From = today, Notes = `Standard 2026 spec`.
  3. Add component lines:
     * Line 1: `BAT-72V`, Qty `1`, Waste `0`, Spec `72V 40Ah`, check **Crit**, Serialized = `BATTERY`.
     * Line 2: `BRK-ASSY`, Qty `2`, Waste `5` (5% wastage), Spec `Hydraulic`, uncheck **Crit**.
  4. Click **Save Draft BOM**.
* **Expected Result**:
  * Success banner: `Draft BOM created`.
  * New BOM appears in the BOM table with status badge **`DRAFT`**, `v1.0`, and `2 lines`.

### TC-1.2: Negative – BOM Validation (Zero Qty, Duplicate Line, Sales-Only Component)
* **Steps**:
  1. Click **Create BOM** (or **Edit** on a `DRAFT` BOM).
  2. Try saving with Qty `0` → **Expected**: Error alert (`All BOM component required quantities must be greater than zero`).
  3. Try adding two lines with the exact same component and same Spec/Variant → **Expected**: Error alert (`Duplicate BOM component line... Differentiate by specification or variant`).
  4. Try adding a `SALES_ONLY` product → **Expected**: Component is excluded from dropdown (or rejected by backend if sent).

### TC-1.3: View BOM Lines & Edit Draft BOM
* **Steps**:
  1. Click **Lines** on the `DRAFT` BOM.
  2. Verify all component codes, Qty/Vehicle, Wastage %, Spec/Variant, and Critical/Optional/Serialized badges display accurately. Close modal.
  3. Click **Edit** on the `DRAFT` BOM, add `MOT-3KW` (Qty `1`, Serialized `MOTOR`), and click **Update Draft BOM**.
* **Expected Result**:
  * Success banner: `Draft BOM updated`. Line count updates to `3 lines`.

### TC-1.4: Approve BOM & Verify Immutability
* **Steps**:
  1. Click **Approve** on the `DRAFT` BOM.
* **Expected Result**:
  * Status changes to **`APPROVED`** (emerald badge).
  * **Edit** and **Approve** buttons are no longer shown for this BOM (approved BOMs cannot be overwritten).

### TC-1.5: Clone to New Version & Compare Versions
* **Steps**:
  1. On the `APPROVED` `v1.0` BOM, click **New Version**.
  2. Enter `2.0` in the prompt and confirm.
  3. On the new `v2.0` (`DRAFT`), click **Edit**, change `BRK-ASSY` Qty from `2` to `3`, and save.
  4. Click **Compare Versions** at the top of the BOM tab.
  5. Select `v1.0` as Version A and `v2.0` as Version B, then click **Compare**.
* **Expected Result**:
  * Comparison table highlights `BRK-ASSY` as **`MODIFIED`** (`Qty A: 2` → `Qty B: 3`) and unchanged lines as **`UNCHANGED`**.

### TC-1.6: Mark BOM Obsolete
* **Steps**:
  1. Approve `v2.0`, then click **Obsolete** on `v1.0`.
* **Expected Result**:
  * `v1.0` status changes to **`OBSOLETE`**. It will no longer appear in Approved BOM dropdowns for new plans/orders.

---

## Test Suite 2: Production Planning Management (Section 2.1)

### TC-2.1: Create Multi-Model Production Plan
* **Steps**:
  1. Go to **Production Plans** tab and click **Create Plan**.
  2. Enter Plan Name `Dec 2026 Assembly Plan`, Period `2026-12`, Start = today, Completion = +14 days, Warehouse = `Main Assembly Plant (PRODUCTION)`, Priority = `HIGH`, Description & Remarks.
  3. Line 1: Vehicle `MOTO-EV-150`, Approved BOM `v2.0`, Qty `10`, dates within plan range.
  4. Click **+ Add Vehicle Line** → Line 2: Vehicle `TRIKE-3W-200`, Approved BOM, Qty `5`.
  5. Click **Save Draft Plan**.
* **Expected Result**:
  * Plan is created with system-generated number `PP-2026-00001`, status **`DRAFT`**, `Rev 1`, and 2 vehicle model lines.

### TC-2.2: Calendar / Timeline View & Plan Material Check
* **Steps**:
  1. Click **Calendar / Timeline View**.
  2. Verify both plan lines appear sorted by `Start Date` with `Planned Qty` and `Remaining`. Switch back to **List View**.
  3. Click **Material Check** on `PP-2026-00001`.
* **Expected Result**:
  * Modal opens showing aggregated component demand across all lines in the plan vs. eligible warehouse stock (`AVAILABLE` or `SHORTAGE`).

### TC-2.3: Submit, Approve & Segregation of Duties
* **Steps**:
  1. Logged in as **User A**, click **Submit** on `PP-2026-00001` → Status becomes **`SUBMITTED`**.
  2. Still logged in as **User A**, click **Approve** → **Expected**: Error alert (`Segregation of duties: submitter cannot approve their own production plan`).
  3. Log in as **User B**, navigate to **Production & BOM → Production Plans**, and click **Approve** on `PP-2026-00001`.
* **Expected Result**:
  * Status changes to **`APPROVED`**.

### TC-2.4: Revise Approved Plan & Inspect Revision History
* **Steps**:
  1. Click **Revise** on the `APPROVED` plan `PP-2026-00001`.
  2. Update `Plan Name` or `Priority`, enter Revision Change Summary `Increased priority for Q4 delivery`, and click **Save Revision**.
  3. Click **Revisions** on `PP-2026-00001`.
* **Expected Result**:
  * Plan badge updates to **`Rev 2`**.
  * Revision History modal lists `v2`, summary `Increased priority for Q4 delivery`, user, and timestamp.

### TC-2.5: Plan Attachments & Generating Production Orders from Plan Line
* **Steps**:
  1. Click **Files** on `PP-2026-00001`, upload a sample PDF/image, and close.
  2. On Line 1 (`MOTO-EV-150`, Qty `10`), click **Generate Order (10)**.
* **Expected Result**:
  * Success banner: `Production Order generated for 10 units`.
  * Line 1 `Ordered Qty` updates to `10` (and the Generate Order button disappears since remaining = `0`).
  * Plan status transitions to **`IN_PROGRESS`**.

### TC-2.6: Cancel Plan with Reason
* **Steps**:
  1. Create a second `DRAFT` plan, click **Cancel**, and enter reason `Superseded by revised forecast`.
* **Expected Result**:
  * Status changes to **`CANCELLED`**; audit trail records the reason.

---

## Test Suite 3: Production Order Creation, Pre-Release Edit & BOM Explosion (Sections 2.2 & 2.4)

### TC-3.1: Create Direct Production Order
* **Steps**:
  1. Go to **Production Orders** tab and click **New Production Order**.
  2. Select `MOTO-EV-150`, Approved BOM `v2.0`, Quantity `4`, Warehouse = `Main Assembly Plant`, Dates, Production Line `Line A`, Priority `URGENT`, Remarks `Urgent dealer batch`.
  3. Click **Create Order**.
* **Expected Result**:
  * Order is created with unique number `MO-2026-xxxxx`, status **`PLANNED`**, Qty `0 / 0 / 4 / 0` (Done / Rel / Plan / Can).

### TC-3.2: Inspect BOM Explosion & Wastage Calculation
* **Steps**:
  1. Click **Manage** on the new `MO-2026-xxxxx` order.
  2. Open the **BOM Explosion & Availability** tab.
* **Expected Result**:
  * Displays `BOM Explosion (Rev 1)`.
  * For `BRK-ASSY` (Qty per vehicle `3`, Wastage `5%`, Order Qty `4`):
    * `Per Veh` = `3`
    * `Gross` = `12` (`4 × 3`)
    * `Wastage` = `0.6 (5%)`
    * `Total Req` = `12.6`

### TC-3.3: Pre-Release Edit & Automatic Re-Explosion
* **Steps**:
  1. In **Overview & Lifecycle** tab, click **Edit Order**.
  2. Change `Planned Quantity` from `4` to `5` and click **Save Changes**.
  3. Switch back to **BOM Explosion & Availability**.
* **Expected Result**:
  * Header shows **`Rev 2`** of BOM explosion; `BRK-ASSY` `Gross` updates to `15` and `Total Req` updates to `15.75`.

---

## Test Suite 4: Inventory Availability & Material Shortage Analysis (Section 2.5)

### TC-4.1: Verify Bonded Stock Exclusion & Shortage Reasons
* **Steps**:
  1. Ensure `BAT-72V` has `10` units in a `BONDED` warehouse and `2` units in `Main Assembly Plant (PRODUCTION)` while the order requires `5`.
  2. Open **BOM Explosion & Availability** tab on the order and click **Refresh Availability**.
* **Expected Result**:
  * `Eligible Avail` = `2` (the `10` units in `BONDED` are excluded).
  * `Shortage` = `3`.
  * Status = **`SHORTAGE`**, with reason tags such as `CUSTOMS_PENDING` / `INSUFFICIENT_STOCK` and per-warehouse breakdown showing `elig 0` for `BONDED`.
  * Inventory balances remain unchanged.

---

## Test Suite 5: Production Order Approval Workflow (Section 2.6)

### TC-5.1: Submit, Segregation of Duties, Reject & Approve
* **Steps**:
  1. Logged in as **User A**, open **Overview & Lifecycle** on `MO-2026-xxxxx` and click **Submit for Approval**.
     * **Expected**: Status becomes **`SUBMITTED_FOR_APPROVAL`**.
  2. Still as **User A**, click **Approve Order**.
     * **Expected**: Error alert (`Segregation of duties: submitter cannot approve their own production order`).
  3. Log in as **User B**, open the order, enter rejection reason `Reduce qty to match battery stock`, and click **Reject**.
     * **Expected**: Status returns to **`PLANNED`**; Status Audit History logs the rejection.
  4. Resubmit as **User A** (`Submit for Approval`), then log in as **User B**, inspect the **BOM Explosion & Availability** tab, return to **Overview & Lifecycle**, and click **Approve Order**.
* **Expected Result**:
  * Status changes to **`APPROVED`**.

---

## Test Suite 6: Material Reservation, Exceptions & Release (Section 2.7)

### TC-6.1: Negative – Release Blocked When Mandatory Materials Unreserved
* **Steps**:
  1. On an **`APPROVED`** order (before reserving materials), click **Release to Assembly**.
* **Expected Result**:
  * Error alert (`Mandatory materials are not fully reserved... Reserve materials or record an authorized partial release exception first.`).

### TC-6.2: Transactional Reservation & Idempotency
* **Steps**:
  1. Ensure sufficient stock in `Main Assembly Plant` (e.g., transfer/receive stock via Inventory/CKD-SKD so all components are `AVAILABLE`).
  2. Open **Reservations & Exceptions** tab and click **Reserve Materials Now**.
* **Expected Result**:
  * Success banner: `Materials reserved transactionally in Inventory`.
  * Active rows appear in **Material Reservations** (with `ACTIVE` status and reserved serial numbers for serialized components).
  * Order status automatically transitions to **`MATERIALS_RESERVED`**.
  * In **Inventory & Warehouses**, `quantity_reserved` increases and `quantity_available` decreases accordingly.

### TC-6.3: Partial Release / Material Substitution Exception
* **Steps**:
  1. On an `APPROVED` order with a shortage, select `MATERIAL_SUBSTITUTION` in **Authorized Release / Substitution Exceptions**, pick Original Component & Substitute Component, enter reason `Approved alternate brake caliper`, and click **Record Exception**.
  2. Or select `PARTIAL_RELEASE` with reason `Remaining batteries arriving tomorrow`.
* **Expected Result**:
  * Exception is logged with timestamp and approver; order can now be released.

### TC-6.4: Release to Assembly & Order Cancellation Unreserving Stock
* **Steps**:
  1. Click **Release to Assembly** on the `MATERIALS_RESERVED` order.
     * **Expected**: Status becomes **`RELEASED`**. Production Units and Job Cards are automatically generated.
  2. Verify post-release immutability: **Edit Order** button is no longer visible.
  3. *(On a separate `MATERIALS_RESERVED` test order)*: Enter a cancellation reason and click **Cancel Order**.
     * **Expected**: Order status becomes **`CANCELLED`**, reservation rows become **`RELEASED`**, and `stock_balance.quantity_reserved` is decremented back to `0`.

---

## Test Suite 7: VIN/Chassis Assignment to Production Units (Section 2.8)

### TC-7.1: Assign WP1 Import VIN & Manual VIN
* **Steps**:
  1. Open **Production Units & VINs** tab on the `RELEASED` order.
  2. On `PU-MO-...-001`, select an available **WP1 Import VIN** from the dropdown and click **Assign**.
  3. On `PU-MO-...-002`, type a manual VIN `KANAB2026MOTO002` and click **Assign**.
* **Expected Result**:
  * Both units update to status **`VIN_ASSIGNED`** with their assigned VINs.
  * **VIN Assignment History** table logs both `ASSIGNED` events.

### TC-7.2: Negative – Format & Global Uniqueness Validation
* **Steps**:
  1. On `PU-MO-...-003`, enter `123` (too short) and click **Assign** → **Expected**: Error (`Invalid VIN/chassis format`).
  2. Enter `KANAB2026MOTO002` (already used on unit 002) and click **Assign** → **Expected**: Error (`VIN/Chassis ... is already assigned to another active production unit`).

### TC-7.3: Bulk VIN Assignment
* **Steps**:
  1. In the **Bulk VINs** input box, enter `KANAB2026MOTO003, KANAB2026MOTO004` and click **Bulk Assign VINs**.
* **Expected Result**:
  * Unassigned units `003` and `004` are assigned in order, and history records both entries.

---

## Test Suite 8: Operation Templates & Job Card Execution (Section 2.9)

### TC-8.1: Create Assembly Operation Templates (Including QC Gate)
* **Steps**:
  1. Close the order modal and go to **Operation Templates** tab.
  2. Create Template 1: Model = `MOTO-EV-150`, Code `OP-10`, Name `Chassis & Motor Mount`, Seq `10`, Duration `45`, Workstation `Bay 1`, Tracking `UNIT`, check **Mandatory**.
  3. Create Template 2: Model = `MOTO-EV-150`, Code `OP-20`, Name `Final QC Inspection`, Seq `20`, Duration `20`, Workstation `QC Bay`, Tracking `UNIT`, check **Mandatory** + **Quality Checkpoint**.
* **Expected Result**:
  * Both templates appear in sequence (`10`, `20`).

### TC-8.2: Generate Job Cards, Assign Personnel & Sequence Enforcement
* **Steps**:
  1. Open a `RELEASED` order for `MOTO-EV-150` → **Job Cards** tab (if templates were added after release, click **Sync / Generate Job Cards**; otherwise they are auto-generated on release).
  2. Click **Sync / Generate Job Cards** a second time → **Expected**: No duplicate job cards are created (idempotent).
  3. On `OP-10` for Unit `001`, select an Assignee and Workstation `Bay 1`, then click **Assign** → Status becomes **`ASSIGNED`**.
  4. Try starting & completing `OP-20` (QC Gate) **before** `OP-10` is completed → **Expected**: Error alert (`Cannot complete quality checkpoint OP-20 before prerequisite operation(s): OP-10`).
  5. Click **Start** on `OP-10` → Order header status automatically transitions from **`RELEASED`** to **`IN_PRODUCTION`**.
  6. Test **Hold** → status becomes **`ON_HOLD`**, then **Start** again.
  7. Enter comments `Torqued to spec` and duration `40`, then click **Complete** on `OP-10`, followed by **Start** and **Complete** on `OP-20` for Unit `001`.
* **Expected Result**:
  * Unit `001` status becomes **`COMPLETED`** and order `Completed` count increments to `1` (partial completion).
  * Once all units' mandatory job cards are completed, order status automatically transitions to **`COMPLETED`**.

---

## Test Suite 9: Production Dashboard, Filters & Attachments (Section 2.10)

### TC-9.1: Dashboard KPIs & Material Shortage Summary
* **Steps**:
  1. Navigate to **Production Dashboard** tab and click **Refresh**.
* **Expected Result**:
  * KPI cards accurately reflect `Planned Production Qty`, `Approved Orders`, `Awaiting Materials`, `Ready for Release`, `Orders In Production`, `Completed Units`, `Delayed Orders`, and `Approved Plans`.
  * **Material Shortage Summary** table lists top short components across active/planned orders.

### TC-9.2: Production Order Filters & Attachments
* **Steps**:
  1. Go to **Production Orders** tab.
  2. Filter by **Status** (`IN_PRODUCTION`), **Vehicle Model** (`MOTO-EV-150`), **Plan**, **Warehouse**, and **Date Range**.
  3. Open an order and click **Attachments** in the header, upload a document, and verify it persists.
* **Expected Result**:
  * Orders table dynamically filters to matching records; attachments are saved and downloadable.
