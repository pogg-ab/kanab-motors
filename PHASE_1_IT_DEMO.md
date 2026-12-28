# Kanab Motors SIMS | Phase 1 — From system setup to a confirmed purchase order

**Opening line** — “We’ll set up the importing company and user access, then follow a request for one pickup through approval and purchase order confirmation.”

**Demo target** — One finished pickup for **USD 25,000**. Keep the generated requisition and purchase order numbers visible so the IT representative can trace the handoff.

## Pages in presentation order

| Order | Page | Tabs or actions to open |
|---|---|---|
| 1 | Sign In | Sign in with a demo administrator account |
| 2 | Company & Importer Profile | Company Legal Profile → Importer Licenses → Importer Bank Accounts |
| 3 | Users & Permissions | Corporate Users → Role & Permission Matrix (18 × 9) → Live RBAC Evaluator & QA |
| 4 | Audit Trail Logs | All Entities → customer (Customer) → Refresh |
| 5 | Master Registries preview | Customers & Dealers → Product Master Data → Vehicle Units & Chassis |
| 6 | Suppliers Master | Register Supplier |
| 7 | Import Pipeline & Reports | Baseline Exchange Rates (NBE) |
| 8 | Import Requisitions | New Import Requisition → Submit for Approval → Approve Requisition |
| 9 | Import Requisitions | Convert to PO → Generate Purchase Order |
| 10 | Purchase Orders | Review terms and lines → Save payment schedule → Submit PO → Confirm |

Pages 2–4 are under **Governance & Controls**. Steps 6–10 are under **Import Logistics**. Use an existing finished pickup from Product Master Data with a valid unit of measure. The example assumes a Toyota Hilux Double Cab 4×4. Substitute the same available model throughout.

**Before presenting** — Use a test database. The sample company, registration and banking details are fictional. If the environment already has a configured company, show its existing settings and skip saving replacements. Have one customer with an audit entry ready. On repeat runs, reuse the demo records or replace `01` with a fresh suffix in unique identifiers.

## 1. Sign In

| Input | Enter |
|---|---|
| Corporate Email or Username | The demo administrator’s username or email |
| Password | The administrator’s password, entered privately |

Click **Sign In**. Expand **Governance & Controls**. Show the three menu entries and explain that access depends on the signed-in user's permissions.

## 2. Company & Importer Profile

### 2.1 Company Legal Profile

Fields marked **\*** are required on the form. Use these values for a fresh demo setup.

| Input | Demo value |
|---|---|
| Registered Company Name * | Kanab Motors Demo PLC |
| Trading Name / Brand Name | Kanab Demo |
| Company Registration No. | DEMO/AA/2026/01 |
| TIN (Tax Identification No.) * | 0000000001 |
| VAT Registration No. | VAT-DEMO-01 |
| Company Logo | Leave unchanged or select a demo PNG up to 5 MB |
| Full Registered Address | Demo Building, Bole, Addis Ababa, Ethiopia |
| City | Addis Ababa |
| Country | Ethiopia |
| Official Phone | Select Ethiopia (+251) and enter 911000001 |
| Official Email | imports01@example.com |
| Website | https://example.com |
| Importer IEC No. | DEMO-IEC-01 |
| Importer AD Code | DEMO-AD-01 |

Click **Save Profile Changes**. Reopen the tab and point out the saved company name, TIN and importer codes.

### 2.2 Importer Licenses → Add Importer License

| Input | Demo value |
|---|---|
| Importer / License Division Name * | Demo Vehicle Imports 01 |
| Importer IEC No. * | DEMO-IEC-01 |
| Importer AD Code * | DEMO-AD-01 |
| Operational Scope / Description | Import of finished passenger vehicles |
| Designate as Primary Default Importer License | Check only in a fresh demo setup |
| License Active | Checked |

Click **Add License**. Show the **Active** status. Explain that a default license is automatically selected on purchase orders. If the same license already exists, open it for review.

### 2.3 Importer Bank Accounts → Add Bank Account

| Input | Demo value |
|---|---|
| Account Holder Name * | Kanab Motors Demo PLC |
| Bank Name * | Demo Trade Bank |
| Currency * | USD (US Dollar) |
| Account Number * | 000000000001 |
| Branch Name | Addis Ababa Demo Branch |
| SWIFT Code | DEMOETAA |
| IFSC Code (Optional) | Leave blank |
| Designate as Primary Default Account for Import POs | Check only in a fresh demo setup |
| Account Active | Checked |

Click **Add Bank Account**. Show the currency and active status. Point out which account Procurement will select in step 9.

## 3. Users & Permissions

### 3.1 Corporate Users → Register New User

Use the existing **Sales Manager** role for the main demo. Keep the administrator session open for the evaluator and audit log.

| Input | Demo value |
|---|---|
| Full Name * | Hana Bekele Demo |
| Username * | hana_sales_01 |
| Corporate Email * | hana.sales01@example.com |
| Initial Password * | Generate a private temporary password with at least 12 characters, uppercase and lowercase letters, a digit and a symbol |
| Force user to change password upon first login | Checked |
| Assigned Primary Role * | Sales Manager (SALES_MANAGER) |
| Granular Privileges | Keep the role’s preselected permissions. Leave individual overrides untouched. |

Click **Create User**. Use the following directory controls to locate the account.

| Control | Selection |
|---|---|
| Search by name, email, or username | hana_sales_01 |
| Role | Sales Manager |
| Status | Active Only |

Show the user’s name, role and status. If the row is missing, switch to **All Status** and check the account status. Clear the search and restore **All Roles** and **All Status** after the demonstration.

### 3.2 Corporate Users → Edit Privileges

Open **Edit Privileges** on Hana’s row. To demonstrate an update, change only the name.

| Input | Demo value |
|---|---|
| Full Name | Hana Bekele Demo 01 |
| Corporate Email | hana.sales01@example.com |
| Role | Keep Sales Manager |
| Reset Password | Leave blank |
| Active status | Keep checked |
| Granular Privileges & Authorization Matrix | Keep existing selections |

Click **Save Privileges**. Find `hana_sales_01` again and show the updated name.

### 3.3 Role & Permission Matrix (18 × 9)

Select **Sales Manager** in the role dropdown. Find the customer and user administration rows. Read the **View** and **Create** settings aloud. Leave all cells unchanged. The matrix shows role permissions, while the next tab checks an individual user.

### 3.4 Live RBAC Evaluator & QA

RBAC means role-based access control. For each row, search for the subject user, choose the module and action, then click **Run Real-time RBAC Evaluation**.

| Select Subject User | Target Functional Module | Target System Action | Expected with standard Sales Manager permissions |
|---|---|---|---|
| hana_sales_01 | Customer CRM | View | Allowed |
| hana_sales_01 | Customer CRM | Create | Allowed |
| hana_sales_01 | User & Role RBAC | Create | Denied |

Show the decision and explanation after each run. If a result differs, compare the selected role in the matrix with Hana’s individual privileges. Report the decision shown on screen.

### 3.5 Optional demonstration — Create Role

Open **Create Role** if the IT representative wants to see a custom department role. This example is independent of Hana’s account.

| Input | Demo value |
|---|---|
| Role Code * | DEMO_CUSTOMER_READER_01 |
| Display Name | Demo Customer Reader 01 |
| Description | Sales support staff who review customer profiles |
| Permissions | Select only the customer viewing permission (CUSTOMERS_VIEW). Leave every other box clear. |

Click **Create Role** in the test environment. Select the new role in the role matrix and confirm that customer viewing is enabled and customer creation is disabled.

## 4. Audit Trail Logs

**Presenter line** — “If someone asks who changed a customer record, we can use the record ID and the activity history to investigate.”

| Step | Control | Input or action |
|---|---|---|
| 1 | Entity dropdown | Select **All Entities** and click **Refresh**. |
| 2 | Entity dropdown | Select **customer (Customer)**. Locate a known demo customer by entity ID. |
| 3 | Activity table | Point out the audit ID, action, entity ID, user, time and any displayed change details. |
| 4 | Entity dropdown | Return to **All Entities**. |

Other available selections are **vehicle unit (VehicleUnit)**, **product item (ProductItem)**, **customer payment (Payment)** and **shipment (Shipment)**. If the customer list is empty, use an existing event from All Entities and select its matching category where available. If the entire log is empty, revisit it after the first business record is saved.

## 5. Shared records and handoff to Procurement

Open **Master Registries** as the administrator. Use existing demo records for this brief preview. No new entries are needed.

| Page | What to point out |
|---|---|
| Customers & Dealers | The customer name and ID that Sales will use for an enquiry |
| Product Master Data | The model and product code that Procurement will select on the purchase order |
| Vehicle Units & Chassis | The unique chassis number that distinguishes one physical vehicle from others of the same model |

**Handoff to Procurement** — “We know which model we need. Procurement will request one unit, obtain approval and issue the order to a supplier.”

Use a demo administrator or a buyer with purchase order creation access and an approver with confirmation access. Hana’s Sales account was used to demonstrate permissions. Keep the model name, product code and unit of measure from step 5 handy.

## 6. Suppliers Master → Register Supplier

Search for **Demo Gulf Vehicle Exports 01** first. If the active record already exists, review it and continue to step 7. Otherwise click **Register Supplier**.

| Input | Demo value |
|---|---|
| Supplier / Manufacturer Name * | Demo Gulf Vehicle Exports 01 |
| Country of Origin * | United Arab Emirates |
| Contact Person | Samir Demo |
| Phone / WhatsApp | +971 50 000 0001 |
| Email Address | exports01@example.com |
| Factory / Corporate Address | Demo Warehouse 01, Jebel Ali, Dubai, UAE |
| Exporter IEC No. | DEMO-EXP-01 |
| Exporter AD Code | DEMO-AD-UAE-01 |
| Supplier Status * | Active – available for purchase orders |

Click **Register Supplier**. Search for the supplier by name and show the active status.

## 7. Import Pipeline & Reports → Baseline Exchange Rates (NBE)

Find **USD** and read the saved ETB rate. Keep the existing rate. If USD is missing in a fresh test database, enter the following fictional test rate.

| Input | Demo value |
|---|---|
| Code | USD |
| Rate to ETB | 125.0000 |

Click **Add Currency** only when adding a missing rate. At the sample rate, USD 25,000 equals ETB 3,125,000. The order itself stays in USD.

## 8. Import Requisitions → New Import Requisition

**Presenter line** — “The requesting department specifies what it needs and the estimated cost. The approver can review stock and outstanding orders before authorizing the purchase.”

### 8.1 Enter the request

| Input | Demo value |
|---|---|
| Requesting Business Unit * | Commercial Vehicle Sales |
| Request Date * | Today |
| Required Delivery Date | 45 calendar days from today |
| Procurement Currency * | USD |
| Estimated Budget | 25000 |
| Business Justification / Project Rationale | Replenish one double-cab pickup for the commercial sales fleet. |

### 8.2 Complete one product line

| Input | Demo value |
|---|---|
| Product * | Select the pickup recorded in step 5 |
| Qty Requested * | 1 |
| Estimated Unit Price | 25000 |
| Technical Specification | Toyota Hilux Double Cab 4×4, finished vehicle |
| Quality Requirements | New vehicle with manufacturer inspection report |
| Intended Application | Commercial fleet sale |
| Line Notes | One complete vehicle, demo request 01 |
| Supplier MOQ | 1 |
| Lead Time (days) | 30 |
| Demand Assumptions / Rationale | One unit requested for the next sales cycle |

Select **View Live Stock & Pipeline Review** on the line. Show the quantities already in stock and on order. Close the review, check the estimated total of **USD 25,000**, then click **Create Draft Requisition**.

### 8.3 Submit and approve

| Who | Action | Expected result |
|---|---|---|
| Buyer | Find the request under **Draft** and copy its generated number. | DRAFT |
| Buyer | Click **Submit for Approval** on that row. | SUBMITTED |
| Approver | Open **Submitted**, search by that number and review the model, quantity and total. Click **Approve Requisition**. | APPROVED |

## 9. Import Requisitions → Approved → Convert to PO

Open the approved request by its number and click **Convert to PO**. The product, quantity, price and currency carry over from the requisition.

| Input | Demo value |
|---|---|
| Select Foreign Supplier / Manufacturer * | Demo Gulf Vehicle Exports 01 |
| Importer Bank Account * | Demo Trade Bank, USD account ending 0001 from step 2.3 |
| Incoterms * | FOB – Free on Board |
| Mode of Shipment * | SEA Container |
| Port of Loading | Jebel Ali, UAE |
| Port of Discharge | Djibouti |
| Agreed Commercial Payment Terms | 30% advance by T/T, 70% against bill of lading |

Click **Generate Purchase Order** once. Copy the PO number from the success message. Show the request under **Converted** and find the generated order under **Purchase Orders → Draft**. If the message disappears, search by supplier. Continue with that same draft to avoid a duplicate order.

## 10. Purchase Orders → Draft → Confirmed

### 10.1 Review the generated order

Search by PO number. Check the supplier, PO date, USD currency, two ports, bank account and **1 × USD 25,000 = USD 25,000**. Open the order details and expand **Import Terms, Extended Commercial Controls & Payment Schedules**.

### 10.2 Delivery and Commercial Rules

| Input | Demo value |
|---|---|
| Named delivery place | Jebel Ali Port, UAE |
| Destination country | Ethiopia |
| Country of origin | Thailand, assuming a Thai-built demo pickup. Use the selected vehicle’s actual origin when known. |
| Payment method | TELEGRAPHIC_TRANSFER |
| Delivery lead time (Days) | 30 |
| Day calculation | CALENDAR |
| Delivery trigger | ISSUANCE_AND_ADVANCE |
| Proforma Invoice Number | PI-DEMO-01 |
| Proforma Invoice Date | Today |
| Contract / Agreement Ref | CONTRACT-DEMO-01 |
| Export Packing Requirements | Secure vehicle for container transport |
| Warranty Terms & Conditions | Demo supplier warranty, 12 months |
| Commercial Remarks & Special Terms | Quote covers one complete pickup, FOB Jebel Ali |
| Inspection required | Checked |
| Inspection Instructions & Standards | Verify chassis number, condition and manufacturer inspection report before dispatch. |
| Commercial Item Description | Toyota Hilux Double Cab 4×4, finished vehicle |
| HSN / SAC Code | Copy the configured code for the selected model. Leave blank if optional and unavailable. |
| Unit of Measure (UOM) | Use the registered unit from step 5, such as PCS if configured |
| Quantity Ordered | 1 |
| Contract Unit Rate (USD) | 25000 |

Click **Save Commercial Rules & Lines**. Confirm the contractual total is **USD 25,000**. Reopen the extended controls if the panel closes.

### 10.3 Contractual Payment Schedule

Use the two existing milestones. Fill in both due dates before confirmation. The amounts below are calculated from the percentages.

| Milestone name | Percentage | Method | Due date | Advance | Expected amount |
|---|---:|---|---|---|---:|
| 30% Mandatory Advance Payment | 30 | TELEGRAPHIC_TRANSFER | PO date + 2 days | Checked | USD 7,500 |
| 70% Balance against Shipping Documents (B/L) | 70 | TELEGRAPHIC_TRANSFER | PO date + 32 days | Unchecked | USD 17,500 |

Click **Save Complete Schedule (100%)**. Reopen the order and verify both due dates. These are planned payments. No funds move during this demonstration.

### 10.4 Submit and confirm

1. Review the regulatory checklist. If the demo environment requires a permit or supporting evidence at PO confirmation, have the authorized reviewer complete that requirement first.
2. Return to the **Draft** list. On the same order, click **Submit PO**. Find it under **Submitted**.
3. With the approver account, check the PO number and total, then click **Confirm** (tooltip **Confirm & Authorize PO**).
4. Open **Confirmed**, search for the same number and verify **CONFIRMED**. If validation fails, read the displayed message and check the line description, UOM, ports, bank, payment dates and any required approvals.

**Closing line** — “The original request for one pickup is now linked to a confirmed USD 25,000 purchase order. The buyer and approver can trace the quantity, commercial terms and planned payments before Logistics starts shipment tracking.”

| Record to retain for the next phase | Fill in during the demo |
|---|---|
| Requisition number | ____________________ |
| Purchase order number | ____________________ |
| Product code | ____________________ |
| Confirmed amount | USD 25,000 |
