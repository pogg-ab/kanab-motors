import { MigrationInterface, QueryRunner } from 'typeorm';

export class ManagerReviewCkdSkdReceiptIdentification1711000000017 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE purchase_order_line
        ADD COLUMN IF NOT EXISTS procurement_purpose VARCHAR(30) NOT NULL DEFAULT 'GENERAL_PURCHASE';

      ALTER TABLE product_item
        ALTER COLUMN item_type TYPE VARCHAR(30);

      ALTER TABLE shipment_receipt
        ADD COLUMN IF NOT EXISTS po_line_id BIGINT,
        ADD COLUMN IF NOT EXISTS procurement_purpose VARCHAR(30),
        ADD COLUMN IF NOT EXISTS assembly_type VARCHAR(10),
        ADD COLUMN IF NOT EXISTS is_assembly_material BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS ckd_skd_batch_id BIGINT;

      CREATE INDEX IF NOT EXISTS idx_shipment_receipt_po_line ON shipment_receipt(po_line_id);
      CREATE INDEX IF NOT EXISTS idx_shipment_receipt_batch ON shipment_receipt(ckd_skd_batch_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE shipment_receipt
        DROP COLUMN IF EXISTS ckd_skd_batch_id,
        DROP COLUMN IF EXISTS is_assembly_material,
        DROP COLUMN IF EXISTS assembly_type,
        DROP COLUMN IF EXISTS procurement_purpose,
        DROP COLUMN IF EXISTS po_line_id;
      ALTER TABLE purchase_order_line
        DROP COLUMN IF EXISTS procurement_purpose;
    `);
  }
}
