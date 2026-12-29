# Package 5 Testing Guide

**KMSICAMS-23 · In-Process Quality Control and Rework Management**

Follow **3.1–3.10** using the prepared local test data below. Each section tells you what to do and what you should see.

## Before you start

Open [the local app](http://127.0.0.1:5173/) and click **ADMIN** on the sign-in screen. All three orders are approved, have reserved materials, and already have VINs.

| Order | Order number | VINs |
| --- | --- | --- |
| A · fail and rework | `MO-2026-00001` | `WP5-LOCAL-A01`, spare `WP5-LOCAL-A02` |
| B · version comparison and final inspection | `MO-2026-00002` | `WP5-LOCAL-B01`, spare `WP5-LOCAL-B02` |
| C · different-model check | `MO-2026-00003` | `WP5-LOCAL-C01` |

For rework, choose **WP5 Technician**, **WP5 Rework Team**, and **QA Rework Bench**. Order A already has a posted issue for **WP5 Test Fastener** with four available pieces.

**The release order matters.** Create both checkpoints in **3.1**, release **Order A**, save the new brake checklist version, then release **Order B**. This gives A the original checklist and B the updated one. Do the main walkthrough on `WP5-LOCAL-A01` and `WP5-LOCAL-B01`. Use the spare VINs and Order C for the extra checks.

## 3.1 Configure the checkpoints

Go to **In-Process Quality → Configuration → New checkpoint**. Save the brake checkpoint first, then click **New checkpoint** to add the final checkpoint. Leave **Responsible role** at **Any authorized inspector** for this walkthrough.

| Field | Brake checkpoint | Final checkpoint |
| --- | --- | --- |
| Checkpoint code | `P5-BRAKE-QA` | `P5-TRIM-QA` |
| Checkpoint name | Brake assembly inspection | Final appearance inspection |
| Vehicle model | BM 200 Motorcycle | BM 200 Motorcycle |
| Assembly stage | Chassis & Frame Prep | Final Assembly |
| Operation | Chassis Frame Mounting (v1.0) | Close Assembly (v1.0) |
| Inspection type | In-process | Final assembly |
| Sampling / Inspection sequence | `100` / `10` | `100` / `20` |
| Checkpoint options | **Mandatory** checked | **Mandatory** checked |
| Criterion code and description | `HFTC-56` · Brake lever operates | `TRIM_FINISH` · Trim fit and finish |
| Criterion response type | Pass fail | Pass fail |
| Defect category / Severity | Mechanical / Major | Paint / appearance / Minor |
| Criterion options | **Mandatory** checked | **Mandatory**, **Evidence required**, and **Allow conditional disposition** checked |

Click **Save version** for each checkpoint.

**Pass if** both checkpoints show **Active**, **Version 1**, and **BM 200 Motorcycle**.

## 3.2 Add a criterion and check the versions

1. Open **Production & BOM → Production Orders → MO-2026-00001 → Manage → Overview & Lifecycle**. Click **Release to Assembly**. This is **Order A**.
2. Go to **In-Process Quality → Configuration**, find `P5-BRAKE-QA`, and click **New version**. Keep `HFTC-56`. Click **Add criterion** and enter the following values.

| Field | Value |
| --- | --- |
| Code | `BRAKE_CLEARANCE` |
| Description | Brake clearance measurement |
| Section | Mechanical |
| Instructions | Enter the measured clearance in mm |
| Response type | Measurement |
| Minimum / Maximum | `2` / `4` |
| Unit of measure | `mm` |
| Defect category / Severity | Mechanical / Major |
| Mandatory | Checked |

3. Click **Save version**. Open **Production Orders → MO-2026-00002 → Manage → Overview & Lifecycle → Release to Assembly**. This is **Order B**.
4. Go to **Assembly & Job Cards → Supervisor Dashboard**. Open **Chassis Frame Mounting** for `WP5-LOCAL-A01` and click **Start**, then **Complete**. Repeat for `WP5-LOCAL-B01`. Then go to **In-Process Quality → Inspections**, click **Refresh**, and look up both VINs.

**Pass if** both VINs have a **Pending** inspection. A01 shows **v1** with `HFTC-56`. B01 shows **v2** with `HFTC-56` and `BRAKE_CLEARANCE`.

## 3.3 Submit the inspections

1. In **Inspections**, search `WP5-LOCAL-B01` and click **Inspect**. Check the VIN, checkpoint, job card, and version.
2. Try submitting with the measurement blank. It should be blocked.
3. Answer the original criterion with `PASS`, enter `3.0` for the measurement, add a remark, and submit.
4. Search `WP5-LOCAL-A01` and click **Inspect**. Set `HFTC-56` to `FAIL`, add `Test defect: lever binds` in **Criterion notes**, and submit.

**Pass if** Order B shows **Pass**, Order A shows **Fail**, and opening either result with **View** shows the saved answers.

## 3.4 Find the defect

Go to **Defects & rework** and search for **Order A's VIN**. Record the `QD-` defect number. Select **Inspection** to check that it opens the original failed record.

**Pass if** there is one defect for the failed criterion, with its configured category and severity. A held unit shows **Progress blocked**.

## 3.5 Assign a corrective action

On the defect, select **Assign**. Enter **Correct lever alignment and verify return travel**. Choose **WP5 Technician** as the employee, **WP5 Rework Team** as the team, and **WP5 Supervisor** as the supervisor. Set a future due date, choose **High** priority, and click **Assign corrective action**.

**Pass if** the defect shows **Assigned** with the right person and due date.

## 3.6 Perform the rework

1. On the assigned defect, select **Create rework**. Enter `Correct lever alignment`, select **QA Rework Bench**, and save. Write down the new rework job-card number.
2. Under **Rework job cards**, select **Update status → In progress**.
3. While the card is in progress, select **Post material**. Choose **WP5 Test Fastener** from Order A's posted issue, enter quantity `1`, and save. The remaining quantity should go from `4` to `3` on your first posting.
4. Use **Record labour** to enter a start and end time that don't overlap another entry for that employee. Then use **Update status → Completed** and add a completion remark.

**Pass if** the rework has its own job card and timestamps, the material use is posted once, and the labour entry appears in **Assembly & Job Cards → Labour & Timesheets** under that card. The original assembly job card and inspection remain in history.

## 3.7 Re-inspect after rework

1. Go to **Inspections**, search for **Order A's VIN**, and open the new **Re-inspection**. Before submitting it, try the next operation as described in 3.8.
2. Submit `FAIL` for the criterion being rechecked. Confirm the hold stays on. Reassign the defect and create, start, and complete a second rework card.
3. Open the second re-inspection and submit `PASS`.

**Pass if** the first re-inspection leaves the defect open and the second marks it **Verified**. Both attempts and the original failure should remain visible.

## 3.8 Check the holds and disposition

You can do the first two checks while Order A is still waiting for its re-inspection.

| When | Do this | Expected |
| --- | --- | --- |
| **Order A** has an open defect or pending re-inspection. | In **Assembly & Job Cards**, try to start the next operation. | The backend blocks the start. |
| **Order A** is still held, or **Order B** is waiting for its final inspection. | Open **Production & BOM → Production Orders → [order] → Production Units & VINs** and try **Complete Unit** if shown. | The unit stays incomplete. |
| **Order A** has passed re-inspection. | Try to start the next operation again. | It can start once all blockers for that operation are cleared. |
| **Order B** has passed brakes. | Start and complete **Close Assembly** for `WP5-LOCAL-B01`. In **Inspections**, submit `TRIM_FINISH = FAIL` with a test photo or PDF. | A cosmetic defect appears and final completion stays blocked. Submitting without the required evidence should be blocked first. |
| **Order B's** cosmetic defect is open. | As an authorized approver, select **Defects & rework → Disposition**. Enter a reason and conditions, such as `Approved test mark on this VIN only`. | The defect becomes **Waived**. The original inspection still shows **Fail**, and the unit can complete once all other blockers are cleared. |

## 3.9 Check VIN history

Open **In-Process Quality → VIN history** and search for each VIN.

- For **Order A**, check the original failure, defect, assigned employee, two rework cards, posted material, labour, re-inspection results, and hold and release events.
- For **Order B**, check the newer checklist version and the final cosmetic disposition, including the reason and approver.
- To test reopening, use **Defects & rework → Reopen** on Order A's verified defect **after checking the release**. Do this before the VIN is received into finished inventory. Enter a reason and confirm the hold returns and the earlier resolution stays in the timeline.

**Pass if** you can trace the work and decisions from each VIN without losing the original inspection results.

## 3.10 Check the dashboard

Go to **In-Process Quality → Overview → Refresh**. Compare the numbers with your test records. On shared test data, compare changes from the numbers you saw before the test.

| Look at | Check |
| --- | --- |
| Inspection summary and re-inspection outcomes | Your initial pass, initial failures, failed re-inspection, and successful re-inspection appear in the relevant counts. |
| Open defects and quality holds | A held VIN appears with a reason. It drops off the hold list once cleared and returns if you reopen a blocker. |
| Rework, model, stage, and employee/team results | The cards and counts match the test VINs, defect stages, and assignees. |
| First-pass yield | A successful re-inspection does not turn an initial failure into a first pass. The final reporting definition needs KANAB Quality sign-off. |

## Extra checks for sign-off

Do these on spare test units so they don't interrupt the walkthrough.

| Check | What to verify |
| --- | --- |
| Model scope and deactivation | A different model does not receive the BM 200 checkpoint. Deactivating a checkpoint keeps historical records and affects new releases. Safety-critical checkpoints require mandatory 100% sampling. |
| Criterion validation | `5.0 mm` fails the `2–4 mm` measurement. A minimum above the maximum is rejected. For dropdown or serial criteria, test one matching and one mismatching answer. Use an optional criterion that allows **Not applicable** to check that the system requests a reason. |
| Multiple failures and critical holds | Fail two mandatory criteria on the same inspection and verify two separate defects. Use a QA checkpoint with a **Critical** criterion to verify immediate hold and rejection of a waiver. |
| Authorization | A user with only `QUALITY_VIEW` can read, but cannot submit or approve a disposition. A QA administrator can verify denied write attempts in the audit records. |
| Duplicate requests and concurrent release | A QA engineer can retry the same inspection or rework request and send two disposition requests together. Verify one record or approval for a given action and no release with a remaining mandatory blocker. |
| Assignment and history | Try using an inactive employee or an unrelated team. Verify the system rejects the assignment. Confirm corrective action hold and cancellation require a reason, and existing history is retained. |

**Known gaps:** Checklists are versioned per checkpoint. A reusable template library, direct links from specific order/vehicle/job-card records, rework-linked returns and damage, defect notifications, and some report details remain pending. Record these as gaps during UAT.

**Record each result:** Section · Pass / Fail / Gap · VIN or defect number · What you saw.
