# Detailed Testing Guide: Manager Review Enhancements (PO Line Purpose, Product Classification & Receipt Auto-Identification)

This guide covers every requirement from the manager's review comment on **KMSICAMS-19**, with exact sample records to insert, positive and negative test cases (`TC-M1` through `TC-M12`), expected validation errors, and SQL verification queries.

---

## 0. Master Sample Data to Insert

### 0.1 Products (Products → Add Product)
Create these **6 products** so every product classification value is tested:

| # | Item Code | Item Name | Product Classification (`itemType`) | UoM | Selling Price |
|---|---|---|---|---|---|
| 1 | `VEH-EV1-FIN` | `KANAB EV1 Finished Sedan` | `Finished Vehicle (VEHICLE)` | `UNIT` | `26000` |
| 2 | `CKD-EV1-KIT` | `EV1 Complete CKD Kit` | `CKD Kit (CKD_KIT)` | `KIT` | `14500` |
| 3 | `SKD-EV1-KIT` | `EV1 Semi-Knocked SKD Kit` | `SKD Kit (SKD_KIT)` | `KIT` | `18500` |
| 4 | `CMP-EV1-BAT` | `EV1 60kWh Battery Pack` | `Assembly Component (CKD_COMPONENT)` | `PCS` | `4200` |
| 5 | `SPR-PAD-01` | `EV1 Brake Pad Set` | `Spare Part (SPARE_PART)` | `SET` | `85` |
| 6 | `GEN-BOLT-10` | `M10 Workshop Bolt Box` | `General Inventory Item (GENERAL_ITEM)` | `BOX` | `15` |

### 0.2 Warehouse & Supplier
* **Supplier:** Any active supplier (e.g. `Shanghai EV Auto Parts Co.`, Currency `USD`).
* **Receiving Warehouse:** Any active warehouse (e.g. `Bonded Customs Warehouse` for CKD/SKD, or `Main Warehouse`).

---

## Test Suite 1: Product Master Classification (`product_item.item_type`)

### TC-M1: Create & Edit All 6 Product Classifications
* **Steps:**
  1. Go to **Products → Add Product**.
  2. Verify the **Product Classification \*** dropdown contains all 6 options (`VEHICLE`, `CKD_KIT`, `SKD_KIT`, `CKD_COMPONENT`, `SPARE_PART`, `GENERAL_ITEM`).
  3. Insert all 6 products from **Section 0.1**.
  4. Click **Edit** on `CKD-EV1-KIT`, `CMP-EV1-BAT`, and `SPR-PAD-01`, and verify the saved classification is pre-selected.
  5. Temporarily change `GEN-BOLT-10` from `GENERAL_ITEM` to `SPARE_PART`, save, then edit it back to `GENERAL_ITEM` and save.
* **Expected Result:**
  * All 6 classifications save and reload accurately without truncation (`VARCHAR(30)`).

---

## Test Suite 2: Purchase Order Line `procurement_purpose` & Mismatch Validation

Go to **Procurement → Purchase Orders → Create Purchase Order**.

### TC-M2: Negative Matrix – Reject Mismatched PO Purpose vs. Product Classification
Test each of the following invalid combinations individually (click **Submit / Create PO**):

| Case | Item Code | Product `itemType` | PO Line **PURPOSE \*** | Qty | Unit Price | Expected Validation Behavior |
|---|---|---|---|---|---|---|
| **N1** | `SPR-PAD-01` | `SPARE_PART` | `CKD Assembly` (`CKD_ASSEMBLY`) | `10` | `50` | **Rejected (400):** Spare Part cannot be ordered under `CKD_ASSEMBLY` |
| **N2** | `SPR-PAD-01` | `SPARE_PART` | `SKD Assembly` (`SKD_ASSEMBLY`) | `10` | `50` | **Rejected (400):** Spare Part cannot be ordered under `SKD_ASSEMBLY` |
| **N3** | `CKD-EV1-KIT` | `CKD_KIT` | `Spare Parts` (`SPARE_PARTS`) | `2` | `12000` | **Rejected (400):** CKD Kit cannot be ordered under `SPARE_PARTS` |
| **N4** | `CKD-EV1-KIT` | `CKD_KIT` | `SKD Assembly` (`SKD_ASSEMBLY`) | `2` | `12000` | **Rejected (400):** CKD Kit conflicts with `SKD_ASSEMBLY` |
| **N5** | `SKD-EV1-KIT` | `SKD_KIT` | `CKD Assembly` (`CKD_ASSEMBLY`) | `2` | `15000` | **Rejected (400):** SKD Kit conflicts with `CKD_ASSEMBLY` |
| **N6** | `SKD-EV1-KIT` | `SKD_KIT` | `General Purchase` (`GENERAL_PURCHASE`) | `2` | `15000` | **Rejected (400):** SKD Kit conflicts with `GENERAL_PURCHASE` |

### TC-M3: Positive – Create Multi-Line PO with Different Purposes Per Line
* **Steps:**
  1. Create a new PO with the same Supplier (`USD`) and add **4 lines on the same PO**:
     * **Line 1:** Item `CKD-EV1-KIT` | Qty `4` | Unit Price `12000` | **Purpose:** `CKD Assembly (CKD_ASSEMBLY)`
     * **Line 2:** Item `CMP-EV1-BAT` | Qty `4` | Unit Price `3500` | **Purpose:** `CKD Assembly (CKD_ASSEMBLY)`
     * **Line 3:** Item `SPR-PAD-01` | Qty `20` | Unit Price `50` | **Purpose:** `Spare Parts (SPARE_PARTS)`
     * **Line 4:** Item `GEN-BOLT-10` | Qty `5` | Unit Price `10` | **Purpose:** `General Purchase (GENERAL_PURCHASE)`
  2. Click **Create Purchase Order**.
  3. Open the PO detail view and inspect the **Line Items** table.
  4. **Approve / Confirm** this PO (note its `PO Number`, e.g. `PO-2026-101`).
* **Expected Result:**
  * PO saves cleanly with all 4 lines.
  * Each line shows its own **PURPOSE** badge (`CKD_ASSEMBLY`, `CKD_ASSEMBLY`, `SPARE_PARTS`, `GENERAL_PURCHASE`).

### TC-M4: Positive – Create Separate SKD Purchase Order
* **Steps:**
  1. Create a second PO with **1 line**:
     * **Line 1:** Item `SKD-EV1-KIT` | Qty `3` | Unit Price `15500` | **Purpose:** `SKD Assembly (SKD_ASSEMBLY)`
  2. Save and **Approve / Confirm** this PO (note its `PO Number`, e.g. `PO-2026-102`).
* **Expected Result:**
  * Saved cleanly with `procurement_purpose = SKD_ASSEMBLY`.

---

## Test Suite 3: Goods Receipt Auto-Identification & Mismatch Checks (`shipment_receipt`)

### TC-M5: Negative – Shipment Classification Mismatch (`SKD` Shipment vs. `CKD_ASSEMBLY` PO Line)
* **Steps:**
  1. Go to **Import Shipments → Create Shipment**.
  2. Insert:
     * **Shipment / BL No:** `BL-MISMATCH-01`
     * **CKD/SKD Classification:** `SKD`
     * Add **Line 1** from `PO-2026-101` (`CKD-EV1-KIT`, whose PO line purpose is `CKD_ASSEMBLY`).
  3. Attempt to **Receive** `CKD-EV1-KIT` on `BL-MISMATCH-01`.
* **Expected Result:**
  * **Rejected (400):** System flags the mismatch between the shipment classification (`SKD`) and PO line purpose (`CKD_ASSEMBLY`) instead of silently classifying the receipt.

### TC-M6: Positive – Receive Mixed-Purpose Shipment & Verify Auto-Classification (No Manual Tagging)
* **Steps:**
  1. Go to **Import Shipments → Create Shipment**.
  2. Insert:
     * **Shipment / BL No:** `BL-CKD-MIX-2026`
     * **CKD/SKD Classification:** `CKD`
     * Add all 4 lines from `PO-2026-101` (`CKD-EV1-KIT`, `CMP-EV1-BAT`, `SPR-PAD-01`, `GEN-BOLT-10`).
  3. Receive all 4 lines into your receiving warehouse **without entering any manual CKD/SKD flags on the receipt form**:
     * Receive `CKD-EV1-KIT` Qty `4`
     * Receive `CMP-EV1-BAT` Qty `4`
     * Receive `SPR-PAD-01` Qty `20`
     * Receive `GEN-BOLT-10` Qty `5`
* **Expected Result:**
  The backend retrieves `purchase_order_line` + `product_item` and automatically populates `shipment_receipt`:
  * **Line 1 (`CKD-EV1-KIT`):** `po_line_id` populated | `procurement_purpose = CKD_ASSEMBLY` | `assembly_type = CKD` | `is_assembly_material = true`
  * **Line 2 (`CMP-EV1-BAT`):** `po_line_id` populated | `procurement_purpose = CKD_ASSEMBLY` | `assembly_type = CKD` | `is_assembly_material = true`
  * **Line 3 (`SPR-PAD-01`):** `po_line_id` populated | `procurement_purpose = SPARE_PARTS` | `assembly_type = NULL` | `is_assembly_material = false`
  * **Line 4 (`GEN-BOLT-10`):** `po_line_id` populated | `procurement_purpose = GENERAL_PURCHASE` | `assembly_type = NULL` | `is_assembly_material = false`

### TC-M7: Positive – Receive SKD Shipment & Verify `SKD` Auto-Classification
* **Steps:**
  1. Create shipment `BL-SKD-2026` with **Classification:** `SKD` and add Line 1 from `PO-2026-102` (`SKD-EV1-KIT`, Qty `3`).
  2. Receive `SKD-EV1-KIT` Qty `3`.
* **Expected Result:**
  * Receipt automatically populates `po_line_id`, `procurement_purpose = SKD_ASSEMBLY`, `assembly_type = SKD`, `is_assembly_material = true`.

---

## Test Suite 4: CKD/SKD Batch Receipt Linking & Cross-Type Validation

### TC-M8: Verify Receipt Dropdown Tagging & PO Number Display
* **Steps:**
  1. Go to **CKD/SKD Integration → 1. Batches & Receipts**.
  2. Create two batches:
     * **Batch CKD:** Code `CKD-REV-001`, Kit Type `CKD`, Planned Qty `4`, Shipment `BL-CKD-MIX-2026`, Item `CKD-EV1-KIT`.
     * **Batch SKD:** Code `SKD-REV-001`, Kit Type `SKD`, Planned Qty `3`, Shipment `BL-SKD-2026`, Item `SKD-EV1-KIT`.
  3. Click **Link Goods Receipt** and open the **Goods Receipt** dropdown.
* **Expected Result:**
  * Dropdown options show classification tags and PO numbers, e.g.:
    * `[CKD]` + `PO-2026-101` for `CKD-EV1-KIT` and `CMP-EV1-BAT`
    * `[SKD]` + `PO-2026-102` for `SKD-EV1-KIT`
    * `[SPARE_PARTS]` and `[GENERAL_PURCHASE]` for the non-assembly receipts.

### TC-M9: Negative – Cross-Type Batch Linking Must Be Rejected
* **Steps:**
  1. In **Link Goods Receipt**, select **Batch SKD (`SKD-REV-001`)** and choose the `[CKD]` receipt for `CKD-EV1-KIT`.
  2. Click **Link**.
* **Expected Result:**
  * **Rejected (400):** Error indicates receipt `assembly_type` (`CKD`) does not match batch `kit_type` (`SKD`).

### TC-M10: Positive – Valid Batch Linking Persists `ckd_skd_batch_id`
* **Steps:**
  1. Link the `[CKD]` receipt (`CKD-EV1-KIT`) to **Batch CKD (`CKD-REV-001`)**.
  2. Link the `[SKD]` receipt (`SKD-EV1-KIT`) to **Batch SKD (`SKD-REV-001`)**.
* **Expected Result:**
  * Both links succeed and persist `ckd_skd_batch_id` onto `shipment_receipt`.

---

## Test Suite 5: SQL End-to-End Traceability Verification (PostgreSQL)

### TC-M11: Verify PO → PO Line → Receipt → Product → Batch Join
Run this SQL query directly against PostgreSQL:

```sql
SELECT
    sr.receipt_id,
    sr.receipt_date,
    po.po_number,
    pol.po_line_id,
    pol.procurement_purpose   AS po_line_purpose,
    pi.item_code,
    pi.item_type              AS product_classification,
    sr.procurement_purpose    AS receipt_purpose,
    sr.assembly_type,
    sr.is_assembly_material,
    sr.ckd_skd_batch_id,
    b.batch_code
FROM shipment_receipt sr
INNER JOIN purchase_order_line pol ON pol.po_line_id = sr.po_line_id
INNER JOIN purchase_order po       ON po.po_id = pol.po_id
INNER JOIN shipment_line sl        ON sl.shipment_line_id = sr.shipment_line_id
INNER JOIN product_item pi         ON pi.item_id = sl.item_id
LEFT JOIN ckd_skd_batch b          ON b.batch_id = sr.ckd_skd_batch_id
ORDER BY sr.receipt_id DESC
LIMIT 20;
```

* **Expected Result:**
  * Every receipt resolves cleanly back to its `purchase_order_line` and `purchase_order`.
  * `CKD_ASSEMBLY` receipts show `assembly_type = 'CKD'`, `is_assembly_material = true`, and `batch_code = 'CKD-REV-001'`.
  * `SKD_ASSEMBLY` receipts show `assembly_type = 'SKD'`, `is_assembly_material = true`, and `batch_code = 'SKD-REV-001'`.
  * `SPARE_PARTS` and `GENERAL_PURCHASE` receipts show `assembly_type IS NULL`, `is_assembly_material = false`, and `ckd_skd_batch_id IS NULL`.
