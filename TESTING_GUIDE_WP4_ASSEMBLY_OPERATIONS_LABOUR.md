# End-to-End Testing Guide: Package 4 – Assembly Operations, Job Cards & Labour Management

This guide provides detailed, step-by-step test cases (`TC-1.1` through `TC-11.1`, 22 test cases across 11 suites), exact UI navigation paths, **every form field and sample value to insert**, negative validation tests, and expected results covering **Sections 2.1 through 2.11** of **Package 4 (Assembly Operations, Job Cards & Labour Management)** in the **KANAB Motors ERP**.

---

## 0. Foundation & Prerequisites (Master Data Setup)

Before testing **Package 4**, ensure the following baseline data exists from **Work Packages 1, 2, and 3**:

### 0.1 User Accounts & Role Permissions (`Users & Roles`)
1. **Supervisor / Admin User:** `admin` / `Admin@123` (has `JOB_CARDS_VIEW`, `JOB_CARDS_MANAGE`, `PRODUCTION_ORDERS_APPROVE`, `WAREHOUSES_MANAGE`).
2. **Technician User A (Certified):** e.g., `tech1@kanabmotors.com` (skills will include `HV_ELECTRICAL`, `TORQUE_CERTIFIED`).
3. **Technician User B (Uncertified — Negative Test):** e.g., `tech2@kanabmotors.com` (skills: `MECHANICAL_BASIC` only — used to verify skill validation).

### 0.2 Warehouses & Stores (`Inventory / Warehouses`)
1. **Main Production Warehouse:** `WH-PROD-01` — *Main Assembly Plant Warehouse* (`warehouseClassification = PRODUCTION`).
2. **Line-Side Satellite Store:** `WH-SAT-LINE1` — *Assembly Line 1 Satellite Store* (`warehouseClassification = SATELLITE_STORE`).

### 0.3 Vehicle Model, Serials & Approved BOM (`Products`, `CKD/SKD Assembly Sync`, `Production & BOM`)
1. **Vehicle Model:** `VEH-KANAB-EV1` — *KANAB EV1 Sedan* (`itemType = VEHICLE`, active).
2. **Serialized Components & VINs (from WP1):**
   * At least **2 VINs** in `CKD/SKD Assembly Sync → Serials` (e.g., `KANAB2026EV001`, `KANAB2026EV002`, linked to batch `CKD-BATCH-2026-001A`).
   * At least **2 Battery / Motor Serials** (`BAT-72V`, `MOT-3KW`) in `AVAILABLE` / `ISSUED` status.
3. **Approved BOM (from WP2):** Approved BOM `v1.0` for `VEH-KANAB-EV1` containing `BAT-72V` (1), `MOT-3KW` (1), `CTRL-72V` (1).

### 0.4 Released Production Order & Materials (from WP2 & WP3)
1. **Production Order:** `MO-2026-001` for `VEH-KANAB-EV1`, Planned Quantity = `2`, Warehouse = `WH-PROD-01`, Production Line = `Assembly Line 1`.
2. **Status:** Approved, Materials Reserved, VINs Assigned (`PU-MO-2026-001-001` → `KANAB2026EV001`, `PU-MO-2026-001-002` → `KANAB2026EV002`), and **Released** (`RELEASED`).
3. **(Optional WP3 Link):** At least 1 material consumption record posted against `MO-2026-001` (from **Line Feeding & Stores → 5. Consumption, Returns & Losses**) to verify consumption traceability inside Job Cards and VIN History.

---

## Navigation Entry Points

1. Log into the frontend (`admin` / `Admin@123`).
2. **Assembly & Job Cards** (left sidebar under *Production & BOM*) opens the 5-tab operations workspace:
   * **Supervisor Dashboard**
   * **Vehicle / VIN Progress**
   * **Assembly Stages**
   * **Workstations & Teams**
   * **Labour & Timesheets**
3. **Production & BOM → Operation Templates** is used to create, edit, approve, clone, and view the hierarchical sequence of assembly operation templates.
4. **Production & BOM → Production Orders** is used to release orders, generate job cards, and inspect **VIN Assembly History**.

---

## Test Suite 1: Assembly Stage & Operation Template Management (Section 2.1)

### TC-1.1: Create, Edit & Activate/Deactivate Assembly Stages
* **Navigation:** **Assembly & Job Cards → Assembly Stages** tab.
* **Steps:**
  1. Click **Add Assembly Stage** and enter:
     * **Stage Code:** `STG-01-CHASSIS`
     * **Stage Name:** `Chassis & Frame Prep`
     * **Sequence No:** `1`
     * **Vehicle Model (Optional):** `VEH-KANAB-EV1 — KANAB EV1 Sedan`
     * **Responsible Department:** `Mechanical Assembly`
     * **Description:** `Primary frame mounting and axle sub-assembly`
  2. Click **Save Stage**.
  3. Repeat to create Stage 2 (`STG-02-POWERTRAIN` — `Powertrain & HV Battery`, Seq `2`, `Electrical & Powertrain`) and Stage 3 (`STG-03-QC` — `Final Quality Inspection`, Seq `3`, `Quality Assurance`).
  4. Click **Edit** on `STG-01-CHASSIS`, update **Description**, and click **Update Stage**.
  5. Click **Deactivate** on a stage, verify status changes to `INACTIVE`, then click **Activate** to restore `ACTIVE`.
* **Expected Result:**
  * All 3 stages appear in **Assembly Stages** sorted by `Sequence No` (`1`, `2`, `3`), and **Edit / Activate / Deactivate** updates persist cleanly.

### TC-1.2: Create Versioned Operation Templates with Prerequisites, Skills & Checklists
* **Navigation:** **Production & BOM → Operation Templates** tab.
* **Steps:**
  1. Click **New Operation Template** and enter **Operation 1**:
     * **Vehicle Model:** `VEH-KANAB-EV1 — KANAB EV1 Sedan`
     * **Assembly Stage:** `STG-01-CHASSIS — Chassis & Frame Prep`
     * **Operation Code:** `OP-FRAME-01`
     * **Operation Name:** `Chassis Frame Mounting`
     * **Sequence No:** `1`
     * **Version:** `1.0`
     * **Expected Duration (min):** `45`
     * **Stage Weight:** `1.0`
     * **Tracking Mode:** `UNIT`
     * **Effective From:** Today
     * **Required Skills (comma-separated):** `TORQUE_CERTIFIED`
     * **Checklist Items (one per line or comma-separated):** `Verify frame VIN stamp, Torque main bolts to 85 Nm`
     * **Mandatory:** Checked | **Quality Checkpoint:** Unchecked
  2. Click **Save Operation Template**.
  3. Click **New Operation Template** and enter **Operation 2** (depends on Operation 1):
     * **Vehicle Model:** `VEH-KANAB-EV1 — KANAB EV1 Sedan`
     * **Assembly Stage:** `STG-02-POWERTRAIN — Powertrain & HV Battery`
     * **Operation Code:** `OP-BAT-02`
     * **Operation Name:** `HV Battery & Motor Installation`
     * **Sequence No:** `2`
     * **Version:** `1.0`
     * **Expected Duration (min):** `60`
     * **Stage Weight:** `2.0`
     * **Tracking Mode:** `UNIT`
     * **Prerequisite Templates:** Select `OP-FRAME-01`
     * **Required Skills:** `HV_ELECTRICAL`
     * **Checklist Items:** `Check 72V insulation resistance, Seat battery lock pins, Connect controller harness`
     * **Mandatory:** Checked | **Quality Checkpoint:** Unchecked
  4. Click **New Operation Template** and enter **Operation 3 (QC Checkpoint)**:
     * **Vehicle Model:** `VEH-KANAB-EV1 — KANAB EV1 Sedan`
     * **Assembly Stage:** `STG-03-QC — Final Quality Inspection`
     * **Operation Code:** `OP-QC-03`
     * **Operation Name:** `Final Roadworthiness & Electrical QC`
     * **Sequence No:** `3`
     * **Version:** `1.0`
     * **Expected Duration (min):** `30`
     * **Stage Weight:** `1.0`
     * **Tracking Mode:** `UNIT`
     * **Prerequisite Templates:** Select `OP-BAT-02`
     * **Mandatory:** Checked | **Quality Checkpoint:** **Checked**
* **Expected Result:**
  * All 3 templates appear in the Operation Templates table with their linked stage, version `1.0`, skills, and prerequisite count.

### TC-1.3: Edit, Approve, Clone Version & Inspect Operation Sequence
* **Steps:**
  1. On a `DRAFT` template, click **Edit**, update **Expected Duration** to `50`, and save.
  2. Click **Approve** on any `DRAFT` template → status becomes `APPROVED`.
  3. Click **Clone** on `OP-BAT-02` (`v1.0`) and enter new version `2.0` → new draft version `2.0` is created while `1.0` remains intact.
  4. Click **Operation Sequence** (in **Operation Templates** or **Assembly Stages**) and select `VEH-KANAB-EV1`.
* **Expected Result:**
  * Hierarchical **Stage → Operations & Dependencies** view displays Stages `1 → 2 → 3`, each operation's sequence, duration, prerequisites, and QC checkpoint badge.

### TC-1.4: Negative – Prevent Editing Template Used in Active Released Order
* **Steps:**
  1. After generating job cards for a released order using `OP-FRAME-01` (see Test Suite 3), attempt to **Edit** `OP-FRAME-01` (`PUT /production/assembly/templates/:id`).
* **Expected Result:**
  * **Rejected (400):** System blocks modification of a template referenced by job cards on a released/in-production order and instructs the user to clone a new version instead.

---

## Test Suite 2: Workstation & Production Line Management (Section 2.2)

### TC-2.1: Create & Edit Workstations Linked to Stage & Satellite Store
* **Navigation:** **Assembly & Job Cards → Workstations & Teams** tab.
* **Steps:**
  1. Click **New Workstation** and enter:
     * **Workstation Code:** `WS-CHASSIS-01`
     * **Workstation Name:** `Line 1 Chassis Bay A`
     * **Production Line:** `Assembly Line 1`
     * **Assembly Stage:** `STG-01-CHASSIS`
     * **Workstation Type:** `MECHANICAL_BAY`
     * **Line-Side Store (Warehouse):** `WH-SAT-LINE1`
     * **Supervisor:** `admin`
     * **Capacity:** `2`
     * **Status:** `AVAILABLE`
     * **Applicable Vehicle Models:** `VEH-KANAB-EV1`
     * **Operation Codes:** `OP-FRAME-01`
  2. Click **Save Workstation**.
  3. Create a second workstation `WS-HV-01` (*Line 1 HV Battery Bay*, Stage `STG-02-POWERTRAIN`, Type `ELECTRICAL_BAY`, Store `WH-SAT-LINE1`, Operation Codes `OP-BAT-02`).
  4. Click **Edit** on `WS-CHASSIS-01`, change **Physical Location** to `Bay A - North Wing`, and save.
* **Expected Result:**
  * Both workstations appear with status `AVAILABLE`, linked stage, and linked satellite store.

### TC-2.2: Inspect Workstation Workload
* **Steps:**
  1. Click **Workload** on `WS-CHASSIS-01`.
* **Expected Result:**
  * Workload drawer/modal displays capacity, status, and counts/list of `ASSIGNED`, `IN_PROGRESS`, `PENDING`, and `COMPLETED` job cards assigned to `WS-CHASSIS-01`.

---

## Test Suite 3: Automatic Job Card Generation & Order Release Integration (Section 2.3)

### TC-3.1: Generate Unit-Level Job Cards on Order Release
* **Navigation:** **Production & BOM → Production Orders**.
* **Steps:**
  1. Open an approved Production Order `MO-2026-001` (Qty = `2`, VINs assigned) and click **Release Order** (or open a `RELEASED` order and click **Sync / Generate Job Cards** in the **Job Cards** tab).
* **Expected Result:**
  * Because `MO-2026-001` has `2` units and `3` `UNIT`-mode operation templates (`OP-FRAME-01`, `OP-BAT-02`, `OP-QC-03`), **6 job cards** are generated automatically:
    * `JC-MO-2026-001-OP-FRAME-01-001`, `JC-MO-2026-001-OP-BAT-02-001`, `JC-MO-2026-001-OP-QC-03-001` (for Unit `001`)
    * `JC-MO-2026-001-OP-FRAME-01-002`, `JC-MO-2026-001-OP-BAT-02-002`, `JC-MO-2026-001-OP-QC-03-002` (for Unit `002`)
  * Re-clicking **Sync / Generate Job Cards** is idempotent and does **not** create duplicate job cards.

---

## Test Suite 4: Assembly Teams, Skills & Job Card Assignment (Section 2.4)

### TC-4.1: Create Assembly Team & Add Members with Skills & Hourly Rates
* **Navigation:** **Assembly & Job Cards → Workstations & Teams** tab.
* **Steps:**
  1. Click **New Assembly Team** and enter:
     * **Team Code:** `TEAM-HV-01`
     * **Team Name:** `High-Voltage & Powertrain Team`
     * **Production Line:** `Assembly Line 1`
     * **Supervisor:** `admin`
  2. Click **Add Member** on `TEAM-HV-01`:
     * Add `tech1@kanabmotors.com` | **Role:** `LEAD_TECHNICIAN` | **Skills:** `HV_ELECTRICAL, TORQUE_CERTIFIED` | **Hourly Rate:** `25.00`.
     * Add `tech2@kanabmotors.com` | **Role:** `HELPER` | **Skills:** `MECHANICAL_BASIC` | **Hourly Rate:** `12.00`.
* **Expected Result:**
  * `TEAM-HV-01` shows `2` active members with their skill tags and hourly rates.

### TC-4.2: Negative – Reject Assignment When Employee Lacks Required Template Skills
* **Navigation:** **Assembly & Job Cards → Supervisor Dashboard** tab.
* **Steps:**
  1. Click **Open / Execute** on `JC-MO-2026-001-OP-BAT-02-001` (which requires skill `HV_ELECTRICAL`).
  2. In **Assign Personnel & Workstation**, select **Employee:** `tech2@kanabmotors.com` (who only has `MECHANICAL_BASIC`), **Workstation:** `WS-HV-01`, and click **Assign Job Card**.
* **Expected Result:**
  * **Rejected (400):** Error banner states employee lacks required skill(s): `HV_ELECTRICAL`.

### TC-4.3: Positive – Assign Qualified Technician, Team & Workstation
* **Steps:**
  1. On `JC-MO-2026-001-OP-BAT-02-001`, select **Employee:** `tech1@kanabmotors.com`, **Team:** `TEAM-HV-01`, **Workstation:** `WS-HV-01`, and click **Assign Job Card**.
  2. Also assign `JC-MO-2026-001-OP-FRAME-01-001` to `tech1@kanabmotors.com` and `WS-CHASSIS-01`.
* **Expected Result:**
  * Job card status transitions `PENDING → ASSIGNED`.
  * **Assignment History** inside the Job Card modal records the assignee, team, workstation, assigner, and timestamp.

---

## Test Suite 5: Job Card Lifecycle & Prerequisite Enforcement (Section 2.5)

### TC-5.1: Negative – Block Starting Operation Before Prerequisite Completes
* **Steps:**
  1. Open `JC-MO-2026-001-OP-BAT-02-001` (which has prerequisite `OP-FRAME-01`, currently `ASSIGNED`).
  2. Click **Start Work** (`IN_PROGRESS`).
* **Expected Result:**
  * **Rejected (400):** Error states prerequisite operation `OP-FRAME-01` must be completed first.

### TC-5.2: Positive – Start, Hold, Resume & Complete Job Card
* **Steps:**
  1. Open `JC-MO-2026-001-OP-FRAME-01-001` and click **Start Work** → status becomes **`IN_PROGRESS`** and Production Order `MO-2026-001` automatically transitions to **`IN_PRODUCTION`**.
  2. Click **Put On Hold**, enter **Reason:** `Waiting for calibrated torque socket`, and confirm → status becomes **`ON_HOLD`**.
  3. Click **Resume / Start Work** → status returns to **`IN_PROGRESS`**.
  4. Check all **Checklist Items**, enter **Completion Comments:** `Chassis mounted and torqued to spec`, and click **Complete Operation** → status becomes **`COMPLETED`**.
* **Expected Result:**
  * Status transitions `ASSIGNED → IN_PROGRESS → ON_HOLD → IN_PROGRESS → COMPLETED` are all recorded in **Status History**.
  * `JC-MO-2026-001-OP-BAT-02-001` is now unblocked and can be started.

### TC-5.3: Positive – Cancel an Unstarted Job Card with Reason
* **Steps:**
  1. Open a `PENDING` or `ASSIGNED` job card (e.g., on Unit `002` if testing cancellation), click **Cancel Job Card**, enter **Reason:** `Re-scheduled to next shift`, and confirm.
* **Expected Result:**
  * Status transitions to **`CANCELLED`** with reason audited in **Status History**.

### TC-5.4: Negative – Prevent Multiple Concurrent Active Sessions for Same Employee
* **Steps:**
  1. Start `JC-MO-2026-001-OP-BAT-02-001` as `tech1@kanabmotors.com` (now `IN_PROGRESS`).
  2. Attempt to start a second job card assigned to the same user while the first session is still `ACTIVE`.
* **Expected Result:**
  * **Rejected (400):** System prevents starting a second active work session until the active one is paused (`ON_HOLD`) or completed.

---

## Test Suite 6: Work Sessions & Manual Time Correction (Section 2.6)

### TC-6.1: Inspect Work Sessions & Submit Supervisor Time Correction
* **Steps:**
  1. Open completed job card `JC-MO-2026-001-OP-FRAME-01-001`.
  2. Scroll to **Work Sessions** and verify the session shows `startedAt`, `endedAt`, `activeMinutes`, and `holdMinutes`.
  3. Click **Correct Time** on the work session and enter:
     * **Started At:** Adjust by `-15` minutes
     * **Ended At:** Keep original
     * **Active Minutes:** `60`
     * **Correction Reason:** `Technician forgot to tap Start when beginning frame alignment`
  4. Click **Save Correction**.
* **Expected Result:**
  * Work session updates with `isCorrected = true`, `activeMinutes = 60`, and displays the `correctionReason` badge.
  * Submitting without a `correctionReason` is rejected (`400`).

---

## Test Suite 7: Labour Hours & Timesheet Approval (Section 2.7)

### TC-7.1: Log Labour Entry Against Job Card
* **Steps:**
  1. Inside `JC-MO-2026-001-OP-FRAME-01-001`, go to **Labour Entries** and click **Log Labour**:
     * **Employee:** `tech1@kanabmotors.com`
     * **Start Time / End Time:** `1.0` hour span
     * **Active Hours:** `1.0`
     * **Idle Hours:** `0.0`
     * **Overtime Hours:** `0.0`
     * **Notes:** `Standard chassis assembly labour`
  2. Click **Submit Labour**.
* **Expected Result:**
  * Labour entry is created with `hourlyRate = 25.00`, `labourCost = 25.00`, and `approvalStatus = PENDING`.

### TC-7.2: Approve / Reject Labour Entry in Timesheets Tab
* **Navigation:** **Assembly & Job Cards → Labour & Timesheets** tab.
* **Steps:**
  1. Locate the `PENDING` labour entry for `tech1@kanabmotors.com`.
  2. Click **Approve** (or test **Reject** on a second entry with remarks `Duplicate entry`).
* **Expected Result:**
  * Status changes to `APPROVED` (or `REJECTED`).
  * Approved labour hours roll up into the job card's `totalLabourMinutes` and the unit's **Total Labour Hours**.

---

## Test Suite 8: Vehicle / VIN Progress Tracking & Stage Completion (Section 2.8)

### TC-8.1: Monitor Vehicle / VIN Progress Across Stages
* **Navigation:** **Assembly & Job Cards → Vehicle / VIN Progress** tab.
* **Steps:**
  1. Filter by **Production Order:** `MO-2026-001`.
  2. Filter by **Current Assembly Stage:** `STG-02-POWERTRAIN`.
  3. Click **Assembly History** on Unit `PU-MO-2026-001-001` (`KANAB2026EV001`).
* **Expected Result:**
  * Displays Unit `PU-MO-2026-001-001` (`KANAB2026EV001`) with current stage `STG-02-POWERTRAIN`, weighted completion `%`, completed vs. total operations, and opens the **VIN Assembly History** modal directly from the row action.

---

## Test Suite 9: Operation Completion Evidence, Serials, Attachments & Consumptions (Section 2.9)

### TC-9.1: Complete Operation with Installed Serials, Issues & Photo/Document Attachment
* **Steps:**
  1. Open `JC-MO-2026-001-OP-BAT-02-001` (`IN_PROGRESS`).
  2. Complete all **Checklist Items**.
  3. Enter **Installed Serial IDs:** Select/enter the `BAT-72V` and `MOT-3KW` serial IDs installed on `KANAB2026EV001`.
  4. Enter **Issues Encountered:** `Minor harness clip replaced` | **Completion Comments:** `Battery & motor installed`.
  5. Click **Attachments** and upload a test inspection photo/PDF (`entityType = job_card`).
  6. Click **Complete Operation**.
* **Expected Result:**
  * Job card transitions to `COMPLETED` with checklist responses, `installedSerialIds`, `issuesEncountered`, and attachment preserved.
  * Any WP3 **Material Consumptions** linked to this job card or order appear in the **Linked Material Consumptions** section of the Job Card modal.

### TC-9.2: Quality Checkpoint Gate & Production Order Auto-Completion
* **Steps:**
  1. Open `JC-MO-2026-001-OP-QC-03-001` (marked `isQualityCheckpoint = true`), start it, and click **Complete Operation** with comment `Passed all QC checks`.
  2. Complete all remaining job cards for Unit `002` (or verify `OP-QC-03` on Unit `002`).
* **Expected Result:**
  * When all mandatory job cards on a unit are `COMPLETED`, the Production Unit transitions to `COMPLETED`.
  * When all units on `MO-2026-001` are completed, the Production Order automatically updates `completedQuantity = 2` and `status = COMPLETED`.

---

## Test Suite 10: Supervisor Monitoring, Delay Alerts & CSV Export (Section 2.10)

### TC-10.1: Filter Supervisor Dashboard, Inspect Bottlenecks & Export CSV
* **Navigation:** **Assembly & Job Cards → Supervisor Dashboard** tab.
* **Steps:**
  1. Verify KPI summary cards (`Total`, `Pending`, `In Progress`, `On Hold`, `Delayed`, `Completed`) and **Workstation / Employee Workload** summary cards.
  2. Test filters:
     * **Production Order:** `MO-2026-001`
     * **VIN:** `KANAB2026EV001`
     * **Vehicle Model:** `VEH-KANAB-EV1`
     * **Stage:** `STG-02-POWERTRAIN`
     * **Team:** `TEAM-HV-01`
     * **Status:** `IN_PROGRESS` / `ON_HOLD` / `COMPLETED`
  3. For any card with `plannedEndDate < today` and status not `COMPLETED`/`CANCELLED`, verify the **Delayed (`Xd overdue`)** badge appears.
  4. For any card waiting on an incomplete prerequisite, verify the **Waiting Prereq** badge appears.
  5. Click **Export CSV**.
* **Expected Result:**
  * Table filters accurately across all dimensions and downloads a `.csv` report containing job card numbers, VINs, stages, assignees, status, delay days, and labour minutes.

---

## Test Suite 11: End-to-End VIN Assembly History & Traceability (Section 2.11)

### TC-11.1: Inspect Complete VIN Assembly History
* **Navigation:** **Assembly & Job Cards → Vehicle / VIN Progress** (or **Production & BOM → Production Orders →** open `MO-2026-001` → **Production Units & VINs** tab).
* **Steps:**
  1. Click **Assembly History** on Unit `PU-MO-2026-001-001` (`KANAB2026EV001`).
* **Expected Result:**
  * Modal displays the complete vehicle birth record:
    * **VIN / Chassis:** `KANAB2026EV001` and **CKD/SKD Batch Reference** (from WP1).
    * **Progress Summary:** `100%` weighted completion and **Total Labour Hours**.
    * **Operations Timeline:** All 3 operations (`OP-FRAME-01`, `OP-BAT-02`, `OP-QC-03`) with sequence, workstation, assignee, duration, **Hold/Correction reasons**, and **Installed Serial IDs**.
    * **Labour Entries:** All logged technicians, hours, and approval statuses.
    * **Linked Material Consumptions:** Component names, serial numbers, quantities, and consumption numbers from WP3.
