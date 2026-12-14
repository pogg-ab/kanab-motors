import { MigrationInterface, QueryRunner } from 'typeorm';

export class Package3MaterialExecution1711000000018 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE production_order_material
        ADD COLUMN IF NOT EXISTS is_supplementary BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS supplementary_reason TEXT,
        ADD COLUMN IF NOT EXISTS approved_by INT,
        ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;

      ALTER TABLE material_reservation
        ADD COLUMN IF NOT EXISTS picked_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS issued_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS reservation_strategy VARCHAR(20) NOT NULL DEFAULT 'FIFO';

      CREATE TABLE IF NOT EXISTS material_picking_list (
        picking_list_id BIGSERIAL PRIMARY KEY,
        picking_number VARCHAR(60) NOT NULL UNIQUE,
        order_id BIGINT NOT NULL REFERENCES production_order(order_id) ON DELETE CASCADE,
        scope_type VARCHAR(20) NOT NULL DEFAULT 'ORDER',
        batch_ref VARCHAR(80),
        unit_id BIGINT,
        source_warehouse_id INT NOT NULL REFERENCES warehouse(warehouse_id),
        destination_warehouse_id INT REFERENCES warehouse(warehouse_id),
        destination_line VARCHAR(100),
        priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
        status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
        remarks TEXT,
        cancel_reason TEXT,
        created_by INT NOT NULL REFERENCES app_user(user_id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS material_picking_list_line (
        picking_line_id BIGSERIAL PRIMARY KEY,
        picking_list_id BIGINT NOT NULL REFERENCES material_picking_list(picking_list_id) ON DELETE CASCADE,
        reservation_id BIGINT REFERENCES material_reservation(reservation_id),
        material_id BIGINT REFERENCES production_order_material(material_id),
        component_item_id BIGINT NOT NULL REFERENCES product_item(item_id),
        source_warehouse_id INT NOT NULL REFERENCES warehouse(warehouse_id),
        source_location_code VARCHAR(60),
        batch_id BIGINT,
        serial_id BIGINT,
        required_quantity NUMERIC(18,4) NOT NULL,
        reserved_quantity NUMERIC(18,4) NOT NULL,
        picked_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
        issued_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
        barcode_ref VARCHAR(120)
      );

      CREATE TABLE IF NOT EXISTS material_issue (
        issue_id BIGSERIAL PRIMARY KEY,
        issue_number VARCHAR(60) NOT NULL UNIQUE,
        order_id BIGINT NOT NULL REFERENCES production_order(order_id) ON DELETE CASCADE,
        picking_list_id BIGINT REFERENCES material_picking_list(picking_list_id),
        source_warehouse_id INT NOT NULL REFERENCES warehouse(warehouse_id),
        destination_warehouse_id INT REFERENCES warehouse(warehouse_id),
        destination_line VARCHAR(100),
        status VARCHAR(20) NOT NULL DEFAULT 'POSTED',
        idempotency_key VARCHAR(120),
        remarks TEXT,
        issued_by INT NOT NULL REFERENCES app_user(user_id),
        received_by INT REFERENCES app_user(user_id),
        issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        reversed_by INT,
        reversed_at TIMESTAMPTZ,
        reversal_reason TEXT
      );

      CREATE TABLE IF NOT EXISTS material_issue_line (
        issue_line_id BIGSERIAL PRIMARY KEY,
        issue_id BIGINT NOT NULL REFERENCES material_issue(issue_id) ON DELETE CASCADE,
        material_id BIGINT REFERENCES production_order_material(material_id),
        reservation_id BIGINT REFERENCES material_reservation(reservation_id),
        picking_line_id BIGINT REFERENCES material_picking_list_line(picking_line_id),
        component_item_id BIGINT NOT NULL REFERENCES product_item(item_id),
        batch_id BIGINT,
        serial_id BIGINT,
        issued_quantity NUMERIC(18,4) NOT NULL,
        returned_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
        consumed_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
        damaged_quantity NUMERIC(18,4) NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS satellite_store_config (
        config_id BIGSERIAL PRIMARY KEY,
        warehouse_id INT NOT NULL UNIQUE REFERENCES warehouse(warehouse_id),
        store_role VARCHAR(40) NOT NULL DEFAULT 'SATELLITE_STORE',
        production_line VARCHAR(100),
        workstation VARCHAR(100),
        storekeeper_user_id INT REFERENCES app_user(user_id),
        allowed_categories TEXT,
        min_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
        max_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
        reorder_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS line_side_transfer (
        transfer_id BIGSERIAL PRIMARY KEY,
        transfer_number VARCHAR(60) NOT NULL UNIQUE,
        order_id BIGINT REFERENCES production_order(order_id),
        source_warehouse_id INT NOT NULL REFERENCES warehouse(warehouse_id),
        destination_warehouse_id INT NOT NULL REFERENCES warehouse(warehouse_id),
        production_line VARCHAR(100),
        is_replenishment_request BOOLEAN NOT NULL DEFAULT FALSE,
        status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
        remarks TEXT,
        requested_by INT NOT NULL REFERENCES app_user(user_id),
        approved_by INT,
        approved_at TIMESTAMPTZ,
        received_by INT,
        received_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS line_side_transfer_line (
        transfer_line_id BIGSERIAL PRIMARY KEY,
        transfer_id BIGINT NOT NULL REFERENCES line_side_transfer(transfer_id) ON DELETE CASCADE,
        component_item_id BIGINT NOT NULL REFERENCES product_item(item_id),
        batch_id BIGINT,
        serial_id BIGINT,
        requested_quantity NUMERIC(18,4) NOT NULL,
        dispatched_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
        received_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
        discrepancy_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
        discrepancy_reason TEXT
      );

      CREATE TABLE IF NOT EXISTS tool_custody (
        custody_id BIGSERIAL PRIMARY KEY,
        custody_number VARCHAR(60) NOT NULL UNIQUE,
        tool_item_id BIGINT NOT NULL REFERENCES product_item(item_id),
        tool_serial_code VARCHAR(100),
        warehouse_id INT NOT NULL REFERENCES warehouse(warehouse_id),
        employee_user_id INT NOT NULL REFERENCES app_user(user_id),
        workstation VARCHAR(100),
        quantity NUMERIC(18,4) NOT NULL DEFAULT 1,
        status VARCHAR(20) NOT NULL DEFAULT 'ISSUED',
        issued_condition VARCHAR(60) NOT NULL DEFAULT 'GOOD',
        return_condition VARCHAR(60),
        remarks TEXT,
        issued_by INT NOT NULL,
        issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        returned_by INT,
        returned_at TIMESTAMPTZ
      );

      CREATE TABLE IF NOT EXISTS material_consumption (
        consumption_id BIGSERIAL PRIMARY KEY,
        consumption_number VARCHAR(60) NOT NULL UNIQUE,
        order_id BIGINT NOT NULL REFERENCES production_order(order_id) ON DELETE CASCADE,
        unit_id BIGINT REFERENCES production_unit(production_unit_id),
        job_card_id BIGINT,
        material_id BIGINT REFERENCES production_order_material(material_id),
        issue_line_id BIGINT REFERENCES material_issue_line(issue_line_id),
        component_item_id BIGINT NOT NULL REFERENCES product_item(item_id),
        warehouse_id INT NOT NULL REFERENCES warehouse(warehouse_id),
        batch_id BIGINT,
        serial_id BIGINT,
        consumed_quantity NUMERIC(18,4) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'POSTED',
        consumed_by INT NOT NULL REFERENCES app_user(user_id),
        consumed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        reversed_by INT,
        reversed_at TIMESTAMPTZ,
        reversal_reason TEXT,
        idempotency_key VARCHAR(120)
      );

      CREATE TABLE IF NOT EXISTS material_return (
        return_id BIGSERIAL PRIMARY KEY,
        return_number VARCHAR(60) NOT NULL UNIQUE,
        order_id BIGINT NOT NULL REFERENCES production_order(order_id) ON DELETE CASCADE,
        issue_line_id BIGINT REFERENCES material_issue_line(issue_line_id),
        component_item_id BIGINT NOT NULL REFERENCES product_item(item_id),
        source_warehouse_id INT REFERENCES warehouse(warehouse_id),
        destination_warehouse_id INT NOT NULL REFERENCES warehouse(warehouse_id),
        batch_id BIGINT,
        serial_id BIGINT,
        returned_quantity NUMERIC(18,4) NOT NULL,
        condition VARCHAR(30) NOT NULL DEFAULT 'GOOD',
        reason TEXT NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'COMPLETED',
        returned_by INT NOT NULL REFERENCES app_user(user_id),
        approved_by INT,
        returned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS material_loss (
        loss_id BIGSERIAL PRIMARY KEY,
        loss_number VARCHAR(60) NOT NULL UNIQUE,
        order_id BIGINT NOT NULL REFERENCES production_order(order_id) ON DELETE CASCADE,
        unit_id BIGINT REFERENCES production_unit(production_unit_id),
        issue_line_id BIGINT REFERENCES material_issue_line(issue_line_id),
        component_item_id BIGINT NOT NULL REFERENCES product_item(item_id),
        warehouse_id INT NOT NULL REFERENCES warehouse(warehouse_id),
        batch_id BIGINT,
        serial_id BIGINT,
        quantity NUMERIC(18,4) NOT NULL,
        loss_category VARCHAR(40) NOT NULL,
        reason TEXT NOT NULL,
        replacement_requested BOOLEAN NOT NULL DEFAULT FALSE,
        status VARCHAR(30) NOT NULL DEFAULT 'QUARANTINED',
        reported_by INT NOT NULL REFERENCES app_user(user_id),
        reviewed_by INT,
        reviewed_at TIMESTAMPTZ,
        reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS material_movement_log (
        movement_id BIGSERIAL PRIMARY KEY,
        movement_type VARCHAR(40) NOT NULL,
        order_id BIGINT REFERENCES production_order(order_id),
        unit_id BIGINT REFERENCES production_unit(production_unit_id),
        component_item_id BIGINT NOT NULL REFERENCES product_item(item_id),
        batch_id BIGINT,
        serial_id BIGINT,
        source_warehouse_id INT REFERENCES warehouse(warehouse_id),
        destination_warehouse_id INT REFERENCES warehouse(warehouse_id),
        quantity NUMERIC(18,4) NOT NULL,
        transaction_ref VARCHAR(80) NOT NULL,
        inventory_ref VARCHAR(80),
        notes TEXT,
        performed_by INT NOT NULL REFERENCES app_user(user_id),
        performed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_mat_mov_order ON material_movement_log(order_id);
      CREATE INDEX IF NOT EXISTS idx_mat_mov_item ON material_movement_log(component_item_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS material_movement_log;
      DROP TABLE IF EXISTS material_loss;
      DROP TABLE IF EXISTS material_return;
      DROP TABLE IF EXISTS material_consumption;
      DROP TABLE IF EXISTS tool_custody;
      DROP TABLE IF EXISTS line_side_transfer_line;
      DROP TABLE IF EXISTS line_side_transfer;
      DROP TABLE IF EXISTS satellite_store_config;
      DROP TABLE IF EXISTS material_issue_line;
      DROP TABLE IF EXISTS material_issue;
      DROP TABLE IF EXISTS material_picking_list_line;
      DROP TABLE IF EXISTS material_picking_list;
    `);
  }
}
