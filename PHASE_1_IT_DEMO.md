# Kanab Motors SIMS | Phase 1 — From system setup to a confirmed purchase order

**Opening line** — “We’ll set up the company and user access, register a customer, create a pickup model and record one vehicle already in the yard. Then we’ll order another pickup of the same model and follow the request through approval.”

**Demo target** — One finished pickup for **USD 25,000**. Keep the generated requisition and purchase order numbers visible so the IT representative can trace the handoff.

## Pages in presentation order

| Order | Page | Tabs or actions to open |
|---|---|---|
| 1 | Sign In | Sign in with a demo administrator account |
| 2 | Company & Importer Profile | Company Legal Profile → Importer Licenses → Importer Bank Accounts |
| 3 | Users & Permissions | Corporate Users → Role & Permission Matrix (18 × 9) → Live RBAC Evaluator & QA |
| 4 | Audit Trail Logs | All Entities → customer (Customer) → Refresh |
| 5.1 | Customers & Dealers | Register Customer / Dealer → Add Bank Account → Register Customer |
| 5.2 | Product Master Data | Check catalog options → New Product Item → Register Item |
| 5.3 | Vehicle Units & Chassis | Check warehouse → Register Unit → Confirm Registration |
| 5.4 | Audit Trail Logs | Trace the customer, product and vehicle records |
| 6 | Suppliers Master | Register Supplier |
| 7 | Import Pipeline & Reports | Baseline Exchange Rates (NBE) |
| 8 | Import Requisitions | New Import Requisition → Submit for Approval → Approve Requisition |
| 9 | Import Requisitions | Convert to PO → Generate Purchase Order |
| 10 | Purchase Orders | Review terms and lines → Save payment schedule → Submit PO → Confirm |

Pages 2–4 and step 5.4 are under **Governance & Controls**. Steps 5.1–5.3 are under **Master Registries**. Steps 6–10 are under **Import Logistics**.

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

## 5. Register the customer, product and physical vehicle

Open **Master Registries** with a demo user who can create all three records. Use one model and two distinct units across the two phases.

| Record | Identifier | When to create it |
|---|---|---|
| Customer for the later sales demo | Demo Bole Motors PLC | Step 5.1 |
| Shared product model | KM-HLX-DC-01 | Step 5.2 |
| Pickup already in the yard | KMD12345XRA000001 | Step 5.3, manual registration |
| Additional pickup being purchased | KMD12345XRA000002 | [Phase 2, step 10](PHASE_2_SHIPMENT_DEMO.md), during shipment receipt only |

### 5.1 Sales — Customers & Dealers

Click **Register Customer / Dealer**. Select **Dealer** to demonstrate the mandatory TIN field. The customer is a prospective buyer for a later sale. The supplier in step 6 is the company selling vehicles to Kanab Motors.

| Input | Enter or select |
|---|---|
| Customer Category * | Dealer |
| Full Name / Organization Name * | Demo Bole Motors PLC |
| Mobile Number * | Choose Ethiopia (+251) and enter 911000021. Check that the complete number reads +251911000021. |
| TIN Number * | 0012345601 — keep both leading zeros |
| Region | Addis Ababa |
| Contact Person | Amina Demo |
| Email Address | amina.dealer01@example.com |
| Business / Occupation | Vehicle dealership |
| Preferred Contact Method | Phone Call |
| Address / Town | Demo Showroom 01, Bole, Addis Ababa |
| Withholding Tax (WHT) Applicable | Checked for this fictional withholding-agent example |

**Optional bank details** — Click **Add Bank Account** once to show how a customer’s account is linked to the profile.

| Input | Enter |
|---|---|
| Bank Name | Demo Commercial Bank |
| Account Number | 000000000021 |
| Holder Name | Demo Bole Motors PLC |
| Branch | Bole Demo Branch |

**Validation to show** — Before saving, switch between **Direct / POS**, **Government** and **Dealer**. The form requires a TIN for Dealer and Government. Direct / POS allows it to be blank. Any supplied TIN must contain exactly 10 digits. Return to **Dealer** and check the values.

Click **Register Customer**. Select **Dealers**, search for **Demo Bole Motors PLC**, and open the saved profile. Show the customer code, active status, contact details, WHT indicator and bank account. Copy the customer code into the handoff table at the end.

### 5.2 Product administration — Product Master Data

**Presenter line** — “We’ll create the catalog model once. Purchasing uses its product code, Sales uses its selling price, and the warehouse links each physical pickup to that model.”

Check the available dropdown values. In a fresh test database, use the following controls only for missing entries. Reuse matching entries on repeat runs.

| Control | Value | Action |
|---|---|---|
| + Category | IMPORTED_VEHICLE | + Add Category |
| + Brand | Toyota | + Add Brand |
| + Color | Silver Metallic | + Add Color |
| + Tax Rate | Review the available VAT configurations. Use the existing demo VAT entry if available. | Close after review |

If a test VAT entry is needed, open **+ Tax Rate**. Enter **Demo VAT 01** for Tax Name, **15** for Rate %, **VAT (Value Added)** for Tax Type, **IMPORTED_VEHICLE** for Applicable Category / Vehicle, **ALL** for Applicable Customer Type and **Demo pickup VAT** for Description. Click **+ Add Tax**. This is sample pricing data for the test database.

Click **New Product Item** to open **Register Product Item (Model)**.

| Input | Enter or select |
|---|---|
| Item Code (SKU / Model Code) * | KM-HLX-DC-01 |
| Item Name * | Toyota Hilux Double Cab 4×4 |
| Vehicle Category * | IMPORTED_VEHICLE |
| Brand | Toyota |
| Model Specifics | Double Cab 4×4, 2.8 L diesel, automatic |
| Unit of Measure (UoM) * | UNIT if available, otherwise the configured single-vehicle unit. Copy the selected value for the PO. |
| Product Classification * | Finished Vehicle (VEHICLE) |
| Vehicle Colour | Silver Metallic |
| Engine / Motor Capacity | 2755 cc |
| Battery Power (kWh) | Leave blank for this diesel pickup |
| Selling Price (ETB) * | 4500000 |
| VAT / Tax Configuration | Select the demo VAT entry reviewed above |
| Reorder Level (Alert Threshold) | 2 |
| Weight per Unit (KG) | 2200 |
| Model Year | 2026 |
| Powertrain | ICE (Internal Combustion) |
| Condition (New / Used) | Brand New |
| Fuel / Energy Type | Diesel |
| Driving Range (km) | Leave blank |

Click **Register Item**. Search for **KM-HLX-DC-01**. Reopen the saved model and verify its classification, unit, price and specifications. The ETB 4,500,000 selling price is for Sales. Procurement enters the supplier’s USD 25,000 price in step 8.

### 5.3 Warehouse — Vehicle Units & Chassis

**Check the warehouse first.** Click **+ Warehouse** to open **Manage Warehouses & Storage Hubs**. Reuse an active receiving yard. If a demo location is needed, enter **Demo Kality Receiving Yard 01** in **Warehouse Name** and **Kality Industrial Zone, Addis Ababa** in **Location / Address**. Click **Save Warehouse**, verify the row and close the window.

Search for **KMD12345XRA000001** and **ENGKM000001** separately. If the matching unit already exists from a previous run, show it and continue to step 5.4. For a new unit, clear the search and click **Register Unit** to open **Register Physical Vehicle Unit**.

| Input | Enter or select |
|---|---|
| Product Model * | KM-HLX-DC-01 — Toyota Hilux Double Cab 4×4 |
| Chassis Number (VIN) * | KMD12345XRA000001 |
| Engine Number * | ENGKM000001 |
| Initial Warehouse | Demo Kality Receiving Yard 01 or the active yard selected above |
| Import / Production Information | Opening stock demo 01. Pickup physically present in the yard before the new purchase order. |

Click **Confirm Registration**. Select the warehouse and **RECEIVED** status, then search by the VIN. Open the matching row and show the product, chassis, engine, location and lifecycle status. Search by engine number to show that it retrieves the same unit.

**Presenter line** — “This pickup is already in the yard. We’ll use the same model code to order another unit. The warehouse will record the second chassis when that shipment arrives.”

### 5.4 IT — Trace the saved records

Return to **Governance & Controls → Audit Trail Logs**. Click **Refresh**. Select **customer (Customer)**, **product item (ProductItem)** and **vehicle unit (VehicleUnit)** in turn. For each new entry, compare the entity ID, action, user and time with the record just saved. If a log is absent, reopen the relevant directory to verify the record and note the missing audit entry for IT.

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
| Product * | KM-HLX-DC-01 — Toyota Hilux Double Cab 4×4 from step 5.2 |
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
| Unit of Measure (UOM) | Use the exact unit selected in step 5.2, such as UNIT |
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
| Customer code for Sales | ____________________ |
| Product code | KM-HLX-DC-01 |
| Unit of measure | ____________________ |
| Warehouse | ____________________ |
| Existing yard vehicle | KMD12345XRA000001 / ENGKM000001 |
| Reserved demo identifiers for Phase 2 receipt | KMD12345XRA000002 / ENGKM000002 |
| Confirmed amount | USD 25,000 |
