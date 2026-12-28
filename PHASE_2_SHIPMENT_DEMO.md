# Kanab Motors SIMS | Phase 2 — Shipment, landed cost and warehouse receipt

**Start with the confirmed purchase order from [Phase 1](PHASE_1_IT_DEMO.md).** Follow one USD 25,000 pickup from Jebel Ali through Djibouti and Ethiopian customs to the receiving warehouse. Finish by locating the vehicle by chassis number and reconciling its cost.

**Opening line** — “We ordered one pickup. Today we’ll show who arranges transport, how the team checks shipping documents, what the vehicle costs by the time it arrives, and how the warehouse records the actual vehicle.”

## Pages and presentation order

| Step | Department | Page or tab | Result to show |
|---|---|---|---|
| 1 | Procurement | Purchase Orders → Confirmed | One eligible PO line |
| 2 | Logistics | Suppliers Master → Freight Forwarders | Active forwarding agent |
| 3 | Logistics | Shipments & Landed Cost → Create Import Shipment | Shipment number linked to the PO |
| 4 | Logistics and approver | Control Center → Logistics & Booking | Approved freight quotation |
| 5 | Logistics | Bookings, containers, insurance and milestones | Shipment ready for departure |
| 6 | Import documentation | Document Centre (Gate) → Logistics & Booking | Files attached and records verified |
| 7 | Logistics and customs | Stage Tracking & History | Departure, port arrival, clearance and inland movement |
| 8 | Finance | Multi-Currency Costs (USD/ETB) | Five cost vouchers |
| 9 | Finance | Landed Cost Engine | Reconciled cost per vehicle |
| 10 | Warehouse | Inventory Receiving (VIN Matching) | One recorded vehicle and zero outstanding |
| 11 | IT and management | Vehicle Units & Chassis → Import Pipeline & Reports | Traceable receipt and shipment history |

Use **Import Logistics** in the sidebar for procurement and shipment pages. After opening **Control Center**, use its tabs for steps 4–10. Reopen the same shipment after each account switch.

## 1. Check the Phase 1 handoff

Open **Purchase Orders → Confirmed**. Search by the actual PO number. Keep this record visible while checking the following values.

| Check | Expected demo value |
|---|---|
| PO number | ____________________ |
| Supplier | Demo Gulf Vehicle Exports 01 |
| Product | Toyota Hilux Double Cab 4×4 or the finished pickup selected in Phase 1 |
| Ordered / available to ship | 1 / 1 |
| Unit price and total | USD 25,000 |
| Terms and mode | FOB Jebel Ali, SEA |
| Port of discharge / final destination | Djibouti / Ethiopia |
| Proforma reference | PI-DEMO-01 or the saved Phase 1 reference |
| Inspection | Phase 1 selected pre-shipment inspection. Prepare the matching certificate. |
| Exchange rate | Look up USD in **Import Pipeline & Reports → Baseline Exchange Rates (NBE)**. The worked example uses 125 ETB per USD. |

### Prepare the demo session

- Use a test database. The references, dates, costs and vehicle identifiers below are fictional. Use a fresh PO with one unshipped unit for each complete run. If resuming, search for the existing shipment by B/L or PO number.
- Prepare two users. The logistics user selects the quotation. A different authorized user approves it under the default policy. Have Finance and Warehouse access ready for allocation and receipt.
- Prepare sample PDF or image files for the records in step 6. Mark them as demo documents. Use the same references across the files and forms. Have an active receiving warehouse available.
- **D means the demo date.** For a same-day rehearsal, enter D in the date picker for completed events and explain that the transport timeline is compressed. D+14 means 14 calendar days later. For an existing shipment, use its recorded dates. Leave future actual events blank.
- Check the linked PO’s regulatory checklist for any required approvals at **SHIPMENT** or **CUSTOMS**. Review the Phase 1 payment schedule separately. A planned advance is not evidence of payment.

## 2. Register or select the freight forwarder

Open **Suppliers Master → Freight Forwarders**. Search for the name below. If it exists and is active, use it. Otherwise select **Register Freight Forwarder**.

| Input | Enter |
|---|---|
| Forwarder Company / Carrier Name | Demo Gulf Logistics 02 |
| Country / Primary Hub | United Arab Emirates |
| Contact Person | Samira Demo |
| Phone / Hotline | +971 50 000 0002 |
| Email Address | operations02@example.com |
| Branch / Port Office Address | Demo Office 02, Jebel Ali, Dubai, UAE |
| Forwarder Status | Active |

Click **Register Forwarder**. Show the active row. The vehicle supplier sells the pickup. The forwarder arranges transportation.

## 3. Create the shipment

Open **Shipments & Landed Cost → Create Import Shipment**.

| Input | Enter or select |
|---|---|
| Bill of Lading Number | BL-KM-DEMO-02 |
| Expected Arrival Date | D for the compressed demo |
| Landed Cost Apportionment | By Value (FOB CIF Price) |
| Select Confirmed PO Lines to Consolidate | Tick only the Phase 1 PO number and pickup model. Check the USD 25,000 price and remaining quantity of 1. |
| Ship Qty | 1 |
| Shipment Notes / Route Details | One finished pickup. Jebel Ali to Djibouti by sea, then inland to Ethiopia. Demo voyage KM02. |

Click **Initialize Shipment** once. Search for **BL-KM-DEMO-02**. Copy the system-generated shipment number here **____________________**. Click **Control Center**.

**Show the audience** — The shipment starts at **ORDERED**. The line should show shipped quantity 1, received 0 and remaining 1. The quantity here represents the unit assigned to this shipment. The departure stage comes later.

## 4. Obtain and approve freight pricing

### 4.1 Logistics user

Open **Logistics & Booking → Freight-Forwarder Quotations & Tariffs → Add Quotation**.

| Input | Enter |
|---|---|
| Freight Forwarder | Demo Gulf Logistics 02 |
| Quotation Reference | QTE-KM-02 |
| Currency | USD |
| Quotation Date | D |
| Valid Until Date | D+14 |
| Ocean / Air Freight Rate | 1500 |
| Destination Charges (Port/Terminal) | 300 |
| Estimated Transit Days | 7 |
| Additional Terms & Scope Remarks | Jebel Ali to Djibouti. Includes terminal handling. Insurance and inland transport excluded. |

Click **Save Quotation**. Check the USD 1,800 combined amount. If you have a sample quotation file, attach it under **Quotation Documents & Decision History**.

Click **Select for Approval**. Enter **Direct sailing, seven-day transit and USD 1,800 including terminal handling** under **Selection Justification / Notes**. Click **Submit Selection for Approval**. Show **Pending Approval**.

### 4.2 Authorized approver

Open the same shipment with the second account. Find **QTE-KM-02**, click **Approve**, enter **Reviewed freight, terminal charges and route against the demo PO**, and click **Approve Forwarder**.

Confirm the quotation is approved and the forwarder is assigned. Open the decision history to show the selection and approval users. Return to the logistics account.

## 5. Record the transport arrangements

Stay on **Logistics & Booking**. Review **Outstanding Logistics Actions & Pre-Shipment Checkpoints**. Use **Save Record** after each form. When editing a saved record, fill in **Mandatory Audit Change Reason** with the reason for that change.

### 5.1 Bookings & Vessel Schedules

Use the add button in this section. The booking uses the approved shipment forwarder.

| Input | Enter |
|---|---|
| Booking reference | BOOK-KM-02 |
| Carrier / Shipping Line | Demo Ocean Line |
| Vessel Name | Demo Horizon |
| Voyage Number | KM02 |
| Port of Loading (Origin) | Jebel Ali |
| Port of Discharge (Destination) | Djibouti |
| Estimated Departure (ETD) / Estimated Arrival (ETA) | D for both in this rehearsal |
| Actual Departure (ATD) / Actual Arrival (ATA) | Leave both blank until step 7 |
| Booking Status | CONFIRMED |
| Remarks / Operational Notes | One container for BL-KM-DEMO-02 |

### 5.2 Containers & Free-Time Deadlines

| Input | Enter |
|---|---|
| Container Number | MSCU6639871 or another unused test number |
| Container Type | 40ft HC |
| Customs Seal Number | SEAL-KM-02 |
| Payload Capacity (kg) | 26000 |
| Gross Cargo Weight (kg) | 2200 |
| Loading Date | D |
| Free-Time Allowance (Days) | 14 |
| Agreed Free-Time Start Date | D for the simulated port arrival |
| Free-Time Counting Convention | EXCLUSIVE |
| Empty-Return Due Date | D+14 |
| Actual Empty Return Date | Leave blank until the empty container is returned |
| Container Status | LOADED |
| Remarks / Operational Notes | One pickup loaded. Seal checked against packing list. |

Show the free-time deadline and empty-return deadline. The container has its own status and return date.

### 5.3 Marine Cargo Insurance Policies → Add Policy

For this FOB example, use buyer-arranged insurance. If the demo shipment is marked exempt and the scenario requires cover, use **Change Requirement**, select required, enter **Buyer arranges marine cover under this demo contract**, and click **Update Requirement**.

| Input | Enter |
|---|---|
| Insurance Policy Reference | INS-KM-02 |
| Insurance Underwriter / Company | Demo Marine Insurance |
| Insured Sum / Coverage Amount | 28000 |
| Policy Currency | USD |
| Insurance Premium Paid | 200 |
| Coverage Type | Marine cargo, all risks |
| Policy Effective Date / Policy Expiry Date | D / D+60 |
| Policy Active and Valid | Checked |
| Remarks / Operational Notes | Covers one pickup from Jebel Ali to the receiving yard. |

Show the active policy. Finance will use the **USD 200 premium** in step 8. The USD 28,000 coverage amount is the insured value.

### 5.4 Cargo Readiness & Logistics Milestones → Add Milestone

If the outstanding actions list specifies a milestone, copy its **exact name**. Otherwise use **Cargo ready for dispatch**. Set **Planned Target Date** and **Actual Completion Date** to D, check **Mark as Completed**, and enter **Pickup and inspection certificate checked** in the notes. Save. Repeat for each configured milestone when its event occurs.

### 5.5 ECTN & Regulatory Shipping Requirements → Add Requirement

Use this when the shipment has a tracking requirement. ECTN means electronic cargo tracking note. The example below demonstrates a configured requirement. Use the exact name shown in the outstanding actions.

| Input | Demo value |
|---|---|
| Document / Requirement Name | ECTN or the displayed requirement name |
| Certificate / Reference Number | ECTN-KM-02 |
| Validation Status | SUBMITTED while awaiting review, then APPROVED after the demo approval |
| Submission Date | D |
| Mandatory Submission Deadline / Vessel Cut-off Date | D / D |
| Remarks / Operational Notes | Tracking certificate linked to BL-KM-DEMO-02 |
| Mandatory Audit Change Reason on update | Certificate approval received and checked |

Save and verify the checkpoint clears. Repeat for any other applicable shipping requirements.

## 6. Upload and verify shipping documents

### 6.1 Document Centre (Gate)

On each document card, choose the matching file. Supported formats include PDF, JPEG, PNG and WebP. Wait for the uploaded status, then open the file to check its contents. Complete the customs row at port arrival in step 7.

| Document | Suggested demo filename | Reference for verification | When to show it |
|---|---|---|---|
| Commercial Invoice | invoice-02.pdf | PI-DEMO-01, matching the demo PO and sample invoice | Before departure |
| Packing List | packing-02.pdf | PL-KM-02 | Before departure |
| Bill of Lading | bill-of-lading-02.pdf | BL-KM-DEMO-02 | At departure |
| Insurance Certificate | insurance-02.pdf | INS-KM-02 | Before departure |
| Customs Declaration | customs-02.pdf | CD-KM-02 | Before entering Ethiopian customs |
| Certificate of Origin | origin-02.pdf | COO-KM-02 | When applicable |
| Pre-Shipment Inspection Certificate | inspection-02.pdf | PSI-KM-02 | Phase 1 inspection requirement |
| ECTN Certificate | ectn-02.pdf | ECTN-KM-02 | When applicable |

The first five document types have mandatory cards. Use **Other Import Documents** for supporting files without a dedicated upload card. Keep separate verification records for inspection and ECTN where applicable. Use the matching invoice cards for freight, port and inland charges and the customs assessment and payment cards when available.

### 6.2 Logistics & Booking → Shipping Document Lifecycle & Verification

For each applicable document, click **Update Status**. The file upload and verification are separate actions.

| Input | Enter |
|---|---|
| Document Type | Check the selected row. The form fills this field. |
| Document Reference # | Copy from the table and matching file. The B/L must match the shipment exactly. |
| Issue Date | D for the sample documents |
| Verification Status | PENDING during review, then VERIFIED once checked |
| Original Paper Status | RECEIVED if the original is present, otherwise NOT_RECEIVED |
| Verification Notes / Remarks | Checked reference, shipment number, quantity and supplier against the sample file. |

Click **Save Document Record**. Show the verifier and status. If consistency validation fails, compare the reference, PO and dates with the source file. Resolve discrepancies before proceeding.

## 7. Advance through each shipment stage

Use the **Advance Stage to …** button at the top of the shipment. After each move, open **Stage Tracking & History** and point out the previous stage, new stage, user and time. Use **Logistics & Booking** to update the operational records at each event.

| Order | Event and inputs | Click or verify |
|---|---|---|
| 1 | At **ORDERED**, check the approved forwarder, booking, loaded container, insurance, inspection and departure documents. Complete applicable PO shipment approvals. | Confirm the correct PO and B/L. |
| 2 | Edit the booking. Set ATD to D. Edit the container to IN_TRANSIT. Use **Vessel departed Jebel Ali** as the change reason on each edit. | **Advance Stage to SHIPPED** |
| 3 | Set booking ATA to D. Set the container to DISCHARGED. Enter **Discharge confirmed at Djibouti** as the change reason. Check the free-time countdown. | **Advance Stage to AT DJIBOUTI PORT** |
| 4 | Upload and verify CD-KM-02 using step 6. Check any customs-related PO approvals and shipping requirements. | **Advance Stage to ETHIOPIAN CUSTOMS CLEARANCE** |
| 5 | Record the applicable customs release milestone. After release, update container status to IN_TRANSIT with reason **Cleared for transport to receiving yard**. | **Advance Stage to IN TRANSIT INLAND** |
| 6 | At yard arrival, update the container to DELIVERED and booking to COMPLETED, with reason **Delivery confirmed at receiving yard**. | Keep the shipment at **IN_TRANSIT_INLAND** while Finance completes steps 8–9. |

**Optional control demonstration** — With the default customs rule active, attempt the customs transition while the declaration is still PENDING. Show the validation message and unchanged stage. Verify the declaration and retry. Follow any extra destination or shipment-mode rules displayed by the system.

## 8. Finance enters the cost vouchers

Open **Multi-Currency Costs (USD/ETB) → Add Cost Component**. Check existing rows first to avoid counting an invoice twice. For each missing expense, select **Cost Component Type**, select **Currency**, check **Exchange Rate to ETB**, enter **Amount** and **Voucher Notes / Invoice Ref**, then click **Save Cost Component**.

Use the equivalent configured expense type. If a type is missing in the test database, an authorized user can add it with **+ New Type**.

| Cost component | Amount | Currency | ETB rate | Voucher notes / invoice ref | Expected ETB |
|---|---:|---|---:|---|---:|
| Ocean freight | 1,500 | USD | 125 | FR-KM-02, ocean freight only | 187,500 |
| Port / terminal charges | 300 | USD | 125 | PORT-KM-02, destination handling | 37,500 |
| Insurance | 200 | USD | 125 | INS-KM-02, marine premium | 25,000 |
| Customs duty | 150,000 | ETB | 1 | DUTY-KM-02, fictional assessed amount | 150,000 |
| Inland transport | 50,000 | ETB | 1 | TR-KM-02, Djibouti to yard | 50,000 |
| **Total additional costs** | | | | **5 vouchers** | **450,000** |

The quotation’s USD 1,800 is split across freight and terminal charges. Exclude a separate USD 1,800 voucher. The purchase price already comes from the PO. The sample customs amount is for demonstration only.

## 9. Calculate and check the landed cost

Open **Landed Cost Engine**. Select **BY_VALUE**. Check the FOB value, five expenses and exchange rates, then click **Execute Hare-Niemeyer Zero-Drift Allocation**. Wait for **ALLOCATION ACTIVE** and inspect the line result.

| Reconciliation | Expected at 125 ETB/USD |
|---|---:|
| Pickup base cost, USD 25,000 × 125 | ETB 3,125,000 |
| USD expenses, USD 2,000 × 125 | ETB 250,000 |
| Local expenses | ETB 200,000 |
| **Total landed cost for one pickup** | **ETB 3,575,000** |
| Allocation share | 100% |
| Discrepancy | ETB 0.00 |

If the same USD rate applies to all entries, use **27,000 × USD rate + 200,000**. If vouchers have different rates, calculate each separately and add them to the converted PO value. The shipment list uses a fixed 158.5 rate in some summaries. Reconcile against the detailed allocation report and configured rates.

Click **Print Cost Sheet** to preview the breakdown. Correct any missing or duplicate vouchers before receiving. Adding or removing a cost invalidates the active allocation, so run it again after changes.

**Presenter line** — “The supplier price was USD 25,000. With these sample expenses and exchange rate, the warehouse will receive one vehicle valued at ETB 3,575,000.”

## 10. Receive the physical vehicle

**Before confirming** — Check the actual vehicle, warehouse, five cost entries, zero discrepancy, required documents and applicable approvals. The final receipt closes the shipment and locks cost changes.

Open **Inventory Receiving (VIN Matching)** directly or click **Commit to Inventory Asset Ledger** to open the receiving tab. That button opens the form. The warehouse records the physical receipt in the next step.

Find the pickup with **1 remaining**. Click **Receive Batch**.

| Input | Enter |
|---|---|
| Quantity to Receive | 1 |
| Receiving Warehouse | Select the active receiving yard used by the demo company. Record its exact name below. |
| Chassis / VIN #1 | **KMD12345XRA000002** — use a unique 17-character demo identifier if this one is already registered. |
| Engine Number #1 | ENGKM000002 |
| Receipt Notes | BL-KM-DEMO-02. One pickup received. Seal SEAL-KM-02 and identifiers checked. |

Click **Confirm Receipt & Stamp Stock** once. Refresh the shipment. Receiving the last outstanding unit automatically changes the shipment to **RECEIVED**. Use the receipt action for this step so the stock record includes the chassis and engine numbers.

**Expected result** — Shipped 1, received 1, remaining 0. Check **Stage Tracking & History** for the final transition and **Multi-Currency Costs** for the cost lock.

## 11. Verify the handoff and close the demo

| Page | Search or action | What to show |
|---|---|---|
| Shipments & Landed Cost | Search BL-KM-DEMO-02 and reopen Control Center | RECEIVED and the full stage history |
| Purchase Orders | Search the Phase 1 PO number | Fulfillment of the single ordered unit |
| Master Registries → Vehicle Units & Chassis | Search KMD12345XRA000002 | One received vehicle, matching engine number and warehouse |
| Import Pipeline & Reports | Search by shipment number or B/L. Include completed shipments and the demo dates. | Link between the PO, shipment and quantity received |
| Logistics & Booking → Containers & Free-Time Deadlines | When the empty container is actually returned, enter its return date, select RETURNED and enter **Empty return confirmed by carrier** as the change reason. | Return date compared with the due date |

**Closing line** — “We can now trace one chassis back to its warehouse receipt, shipping documents, freight approval and original purchase order. The warehouse team can continue with inspection and stock handling.”

### Record these values for Phase 3

| Record | Value from this run |
|---|---|
| PO and shipment numbers | ____________________ |
| Bill of lading | BL-KM-DEMO-02 |
| Warehouse | ____________________ |
| Chassis and engine | KMD12345XRA000002 / ENGKM000002 |
| Actual landed cost per unit | ETB ____________________ |
| Remaining quantity | 0 |

## Troubleshooting during the presentation

| Symptom | Check |
|---|---|
| PO line missing or disabled | Check confirmation, remaining quantity and existing shipment assignments. Resume the existing shipment if already allocated. |
| Approval unavailable | Check the approving user’s SHIPMENTS_QUOTATION_APPROVE permission, quotation validity and pending selection. Use a different approver from the selector. |
| Booking cannot be confirmed | Verify the approved quotation belongs to this shipment and the forwarder is active. |
| Stage change blocked | Read the named checkpoint. Check exact milestone names, approved tracking records, document verification, expiry dates and linked PO permits. |
| Cost result differs | Check the stored USD baseline, voucher rates, quantity, duplicate freight and whether the allocation is current. |
| Receive Batch unavailable | Check remaining quantity, an active warehouse and SHIPMENTS_RECEIVE_STOCK permission. Search for an existing receipt before retrying. |
| Session interrupted | Find the shipment by B/L, inspect its current stage and saved records, then resume at the first incomplete step. |
