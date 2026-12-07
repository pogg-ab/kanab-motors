import { MigrationInterface, QueryRunner } from 'typeorm';

export class WorkPackage2ProductionManagement1711000000016 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      -- =====================================================================
      -- 2.3 Extend BOM & BOM Line tables from Work Package 1
      -- =====================================================================
      ALTER TABLE bom
        ADD COLUMN IF NOT EXISTS effective_from DATE,
        ADD COLUMN IF NOT EXISTS effective_to DATE,
        ADD COLUMN IF NOT EXISTS approved_by INT REFERENCES app_user(user_id),
        ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;

      UPDATE bom SET status = 'APPROVED' WHERE status = 'ACTIVE';

      ALTER TABLE bom_line
        ADD COLUMN IF NOT EXISTS specification VARCHAR(250),
        ADD COLUMN IF NOT EXISTS is_optional BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS wastage_percent NUMERIC(6, 2) NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS is_critical BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS applicable_variant VARCHAR(100);

      -- =====================================================================
      -- 2.1 Production Planning
      -- =====================================================================
      CREATE TABLE IF NOT EXISTS production_plan (
        plan_id BIGSERIAL PRIMARY KEY,
        plan_number VARCHAR(60) NOT NULL UNIQUE,
        plan_name VARCHAR(200) NOT NULL,
        description TEXT,
        planning_period VARCHAR(60) NOT NULL,
        planned_start_date DATE NOT NULL,
        planned_completion_date DATE NOT NULL,
        warehouse_id INT NOT NULL REFERENCES warehouse(warehouse_id),
        manager_user_id INT REFERENCES app_user(user_id),
        priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL'
          CHECK (priority IN ('NORMAL', 'HIGH', 'URGENT')),
        status VARCHAR(25) NOT NULL DEFAULT 'DRAFT'
          CHECK (status IN ('DRAFT', 'SUBMITTED', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
        remarks TEXT,
        revision_number INT NOT NULL DEFAULT 1,
        submitted_by INT REFERENCES app_user(user_id),
        submitted_at TIMESTAMPTZ,
        approved_by INT REFERENCES app_user(user_id),
        approved_at TIMESTAMPTZ,
        cancelled_by INT REFERENCES app_user(user_id),
        cancelled_at TIMESTAMPTZ,
        cancellation_reason TEXT,
        created_by INT NOT NULL REFERENCES app_user(user_id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_by INT REFERENCES app_user(user_id),
        updated_at TIMESTAMPTZ
      );

      CREATE INDEX IF NOT EXISTS idx_production_plan_status ON production_plan(status);
      CREATE INDEX IF NOT EXISTS idx_production_plan_dates ON production_plan(planned_start_date, planned_completion_date);

      CREATE TABLE IF NOT EXISTS production_plan_line (
        plan_line_id BIGSERIAL PRIMARY KEY,
        plan_id BIGINT NOT NULL REFERENCES production_plan(plan_id) ON DELETE CASCADE,
        item_id BIGINT NOT NULL REFERENCES product_item(item_id),
        bom_id BIGINT NOT NULL REFERENCES bom(bom_id),
        planned_quantity NUMERIC(12, 2) NOT NULL CHECK (planned_quantity > 0),
        ordered_quantity NUMERIC(12, 2) NOT NULL DEFAULT 0,
        planned_start_date DATE NOT NULL,
        planned_completion_date DATE NOT NULL,
        production_line VARCHAR(100),
        remarks TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_plan_line_plan ON production_plan_line(plan_id);
      CREATE INDEX IF NOT EXISTS idx_plan_line_item ON production_plan_line(item_id);

      CREATE TABLE IF NOT EXISTS production_plan_revision (
        revision_id BIGSERIAL PRIMARY KEY,
        plan_id BIGINT NOT NULL REFERENCES production_plan(plan_id) ON DELETE CASCADE,
        revision_number INT NOT NULL,
        change_summary TEXT NOT NULL,
        previous_snapshot JSONB,
        new_snapshot JSONB,
        changed_by INT NOT NULL REFERENCES app_user(user_id),
        changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_plan_revision_plan ON production_plan_revision(plan_id);

      -- =====================================================================
      -- 2.2 Production Orders & Lifecycle
      -- =====================================================================
      CREATE TABLE IF NOT EXISTS production_order (
        order_id BIGSERIAL PRIMARY KEY,
        order_number VARCHAR(60) NOT NULL UNIQUE,
        plan_id BIGINT REFERENCES production_plan(plan_id),
        plan_line_id BIGINT REFERENCES production_plan_line(plan_line_id),
        item_id BIGINT NOT NULL REFERENCES product_item(item_id),
        bom_id BIGINT NOT NULL REFERENCES bom(bom_id),
        bom_version VARCHAR(20) NOT NULL,
        planned_quantity INT NOT NULL CHECK (planned_quantity > 0),
        released_quantity INT NOT NULL DEFAULT 0,
        completed_quantity INT NOT NULL DEFAULT 0,
        cancelled_quantity INT NOT NULL DEFAULT 0,
        planned_start_date DATE NOT NULL,
        planned_completion_date DATE NOT NULL,
        actual_start_date DATE,
        actual_completion_date DATE,
        warehouse_id INT NOT NULL REFERENCES warehouse(warehouse_id),
        production_line VARCHAR(100),
        priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL'
          CHECK (priority IN ('NORMAL', 'HIGH', 'URGENT')),
        manager_user_id INT REFERENCES app_user(user_id),
        status VARCHAR(30) NOT NULL DEFAULT 'DRAFT'
          CHECK (status IN (
            'DRAFT',
            'PLANNED',
            'SUBMITTED_FOR_APPROVAL',
            'APPROVED',
            'MATERIALS_RESERVED',
            'RELEASED',
            'IN_PRODUCTION',
            'COMPLETED',
            'CANCELLED'
          )),
        is_plan_exception BOOLEAN NOT NULL DEFAULT FALSE,
        plan_exception_reason TEXT,
        remarks TEXT,
        submitted_by INT REFERENCES app_user(user_id),
        submitted_at TIMESTAMPTZ,
        approved_by INT REFERENCES app_user(user_id),
        approved_at TIMESTAMPTZ,
        rejected_by INT REFERENCES app_user(user_id),
        rejected_at TIMESTAMPTZ,
        rejection_reason TEXT,
        approval_comments TEXT,
        released_by INT REFERENCES app_user(user_id),
        released_at TIMESTAMPTZ,
        cancelled_by INT REFERENCES app_user(user_id),
        cancelled_at TIMESTAMPTZ,
        cancellation_reason TEXT,
        created_by INT NOT NULL REFERENCES app_user(user_id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_by INT REFERENCES app_user(user_id),
        updated_at TIMESTAMPTZ
      );

      CREATE INDEX IF NOT EXISTS idx_prod_order_status ON production_order(status);
      CREATE INDEX IF NOT EXISTS idx_prod_order_plan ON production_order(plan_id);
      CREATE INDEX IF NOT EXISTS idx_prod_order_item ON production_order(item_id);
      CREATE INDEX IF NOT EXISTS idx_prod_order_warehouse ON production_order(warehouse_id);

      CREATE TABLE IF NOT EXISTS production_order_status_history (
        history_id BIGSERIAL PRIMARY KEY,
        order_id BIGINT NOT NULL REFERENCES production_order(order_id) ON DELETE CASCADE,
        from_status VARCHAR(30),
        to_status VARCHAR(30) NOT NULL,
        reason TEXT,
        changed_by INT NOT NULL REFERENCES app_user(user_id),
        changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_prod_order_hist_order ON production_order_status_history(order_id);

      CREATE TABLE IF NOT EXISTS production_order_exception (
        exception_id BIGSERIAL PRIMARY KEY,
        order_id BIGINT NOT NULL REFERENCES production_order(order_id) ON DELETE CASCADE,
        exception_type VARCHAR(40) NOT NULL
          CHECK (exception_type IN ('PARTIAL_RELEASE', 'MATERIAL_SUBSTITUTION', 'PLAN_QUANTITY_OVERRIDE', 'AMENDMENT', 'OTHER')),
        component_item_id BIGINT REFERENCES product_item(item_id),
        substitute_item_id BIGINT REFERENCES product_item(item_id),
        reason TEXT NOT NULL,
        approved_by INT REFERENCES app_user(user_id),
        approved_at TIMESTAMPTZ,
        created_by INT NOT NULL REFERENCES app_user(user_id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_prod_order_exc_order ON production_order_exception(order_id);

      -- =====================================================================
      -- 2.4 BOM Explosion & Material Requirement Snapshot
      -- =====================================================================
      CREATE TABLE IF NOT EXISTS production_order_material (
        material_id BIGSERIAL PRIMARY KEY,
        order_id BIGINT NOT NULL REFERENCES production_order(order_id) ON DELETE CASCADE,
        revision_no INT NOT NULL DEFAULT 1,
        is_current BOOLEAN NOT NULL DEFAULT TRUE,
        component_item_id BIGINT NOT NULL REFERENCES product_item(item_id),
        specification VARCHAR(250),
        uom_id SMALLINT NOT NULL REFERENCES unit_of_measure(uom_id),
        qty_per_vehicle NUMERIC(18, 4) NOT NULL,
        planned_order_qty NUMERIC(12, 2) NOT NULL,
        gross_requirement NUMERIC(18, 4) NOT NULL,
        wastage_percent NUMERIC(6, 2) NOT NULL DEFAULT 0,
        wastage_quantity NUMERIC(18, 4) NOT NULL DEFAULT 0,
        total_requirement NUMERIC(18, 4) NOT NULL,
        is_optional BOOLEAN NOT NULL DEFAULT FALSE,
        is_critical BOOLEAN NOT NULL DEFAULT FALSE,
        is_serialized BOOLEAN NOT NULL DEFAULT FALSE,
        serial_type VARCHAR(20),
        calculated_by INT NOT NULL REFERENCES app_user(user_id),
        calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_prod_order_mat_order ON production_order_material(order_id, is_current);

      -- =====================================================================
      -- 2.7 Material Reservation
      -- =====================================================================
      CREATE TABLE IF NOT EXISTS material_reservation (
        reservation_id BIGSERIAL PRIMARY KEY,
        order_id BIGINT NOT NULL REFERENCES production_order(order_id) ON DELETE CASCADE,
        material_id BIGINT REFERENCES production_order_material(material_id),
        component_item_id BIGINT NOT NULL REFERENCES product_item(item_id),
        warehouse_id INT NOT NULL REFERENCES warehouse(warehouse_id),
        batch_id BIGINT REFERENCES ckd_skd_batch(batch_id),
        serial_id BIGINT REFERENCES ckd_skd_serial(serial_id),
        reserved_quantity NUMERIC(18, 4) NOT NULL CHECK (reserved_quantity > 0),
        status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
          CHECK (status IN ('ACTIVE', 'CONSUMED', 'RELEASED', 'CANCELLED')),
        idempotency_key VARCHAR(120),
        reserved_by INT NOT NULL REFERENCES app_user(user_id),
        reserved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        released_by INT REFERENCES app_user(user_id),
        released_at TIMESTAMPTZ,
        release_reason TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_mat_res_order ON material_reservation(order_id, status);
      CREATE INDEX IF NOT EXISTS idx_mat_res_item_wh ON material_reservation(component_item_id, warehouse_id);
      CREATE UNIQUE INDEX IF NOT EXISTS uq_mat_res_idempotency
        ON material_reservation(order_id, component_item_id, idempotency_key)
        WHERE idempotency_key IS NOT NULL AND status = 'ACTIVE';

      -- =====================================================================
      -- 2.8 Production Units & VIN/Chassis Assignment
      -- =====================================================================
      CREATE TABLE IF NOT EXISTS production_unit (
        production_unit_id BIGSERIAL PRIMARY KEY,
        unit_code VARCHAR(60) NOT NULL UNIQUE,
        order_id BIGINT NOT NULL REFERENCES production_order(order_id) ON DELETE CASCADE,
        item_id BIGINT NOT NULL REFERENCES product_item(item_id),
        vin_number VARCHAR(100),
        serial_id BIGINT REFERENCES ckd_skd_serial(serial_id),
        vehicle_unit_id BIGINT REFERENCES vehicle_unit(vehicle_unit_id),
        batch_id BIGINT REFERENCES ckd_skd_batch(batch_id),
        shipment_receipt_id BIGINT REFERENCES shipment_receipt(receipt_id),
        status VARCHAR(25) NOT NULL DEFAULT 'PENDING_VIN'
          CHECK (status IN ('PENDING_VIN', 'VIN_ASSIGNED', 'IN_PRODUCTION', 'COMPLETED', 'CANCELLED')),
        assigned_by INT REFERENCES app_user(user_id),
        assigned_at TIMESTAMPTZ,
        completed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_prod_unit_order ON production_unit(order_id);
      CREATE UNIQUE INDEX IF NOT EXISTS uq_prod_unit_vin_active
        ON production_unit(LOWER(BTRIM(vin_number)))
        WHERE vin_number IS NOT NULL AND status <> 'CANCELLED';

      CREATE TABLE IF NOT EXISTS production_unit_vin_history (
        vin_history_id BIGSERIAL PRIMARY KEY,
        production_unit_id BIGINT NOT NULL REFERENCES production_unit(production_unit_id) ON DELETE CASCADE,
        order_id BIGINT NOT NULL REFERENCES production_order(order_id) ON DELETE CASCADE,
        action VARCHAR(20) NOT NULL CHECK (action IN ('ASSIGNED', 'REASSIGNED', 'CLEARED')),
        previous_vin VARCHAR(100),
        new_vin VARCHAR(100),
        serial_id BIGINT REFERENCES ckd_skd_serial(serial_id),
        reason TEXT,
        changed_by INT NOT NULL REFERENCES app_user(user_id),
        changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      -- =====================================================================
      -- 2.9 Assembly Operation Templates & Job Cards
      -- =====================================================================
      CREATE TABLE IF NOT EXISTS assembly_operation_template (
        template_id BIGSERIAL PRIMARY KEY,
        item_id BIGINT REFERENCES product_item(item_id),
        operation_code VARCHAR(50) NOT NULL,
        operation_name VARCHAR(150) NOT NULL,
        sequence_no INT NOT NULL CHECK (sequence_no > 0),
        description TEXT,
        expected_duration_minutes INT NOT NULL DEFAULT 30,
        responsible_department VARCHAR(100),
        workstation VARCHAR(100),
        production_line VARCHAR(100),
        required_tools TEXT,
        is_mandatory BOOLEAN NOT NULL DEFAULT TRUE,
        is_quality_checkpoint BOOLEAN NOT NULL DEFAULT FALSE,
        tracking_mode VARCHAR(10) NOT NULL DEFAULT 'UNIT'
          CHECK (tracking_mode IN ('UNIT', 'ORDER')),
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_by INT NOT NULL REFERENCES app_user(user_id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ
      );

      CREATE INDEX IF NOT EXISTS idx_op_tpl_item ON assembly_operation_template(item_id, sequence_no);

      CREATE TABLE IF NOT EXISTS job_card (
        job_card_id BIGSERIAL PRIMARY KEY,
        job_card_number VARCHAR(60) NOT NULL UNIQUE,
        order_id BIGINT NOT NULL REFERENCES production_order(order_id) ON DELETE CASCADE,
        production_unit_id BIGINT REFERENCES production_unit(production_unit_id) ON DELETE CASCADE,
        template_id BIGINT NOT NULL REFERENCES assembly_operation_template(template_id),
        operation_code VARCHAR(50) NOT NULL,
        operation_name VARCHAR(150) NOT NULL,
        sequence_no INT NOT NULL,
        workstation VARCHAR(100),
        assigned_user_id INT REFERENCES app_user(user_id),
        planned_start_date DATE,
        planned_end_date DATE,
        actual_start_at TIMESTAMPTZ,
        actual_end_at TIMESTAMPTZ,
        actual_duration_minutes INT,
        status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
          CHECK (status IN ('PENDING', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD', 'CANCELLED')),
        is_quality_checkpoint BOOLEAN NOT NULL DEFAULT FALSE,
        is_mandatory BOOLEAN NOT NULL DEFAULT TRUE,
        completion_comments TEXT,
        completed_by INT REFERENCES app_user(user_id),
        created_by INT NOT NULL REFERENCES app_user(user_id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ
      );

      CREATE INDEX IF NOT EXISTS idx_job_card_order ON job_card(order_id);
      CREATE INDEX IF NOT EXISTS idx_job_card_unit ON job_card(production_unit_id);
      CREATE UNIQUE INDEX IF NOT EXISTS uq_job_card_order_tpl_unit
        ON job_card(order_id, template_id, COALESCE(production_unit_id, 0));

      -- =====================================================================
      -- Approval Workflow Types & Seeded Default Operation Templates
      -- =====================================================================
      INSERT INTO workflow_type (workflow_type_code, workflow_type_name)
      VALUES
        ('PRODUCTION_PLAN_APPROVAL', 'Production Plan Approval'),
        ('PRODUCTION_ORDER_APPROVAL', 'Production Order Approval')
      ON CONFLICT (workflow_type_code) DO NOTHING;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS job_card CASCADE;
      DROP TABLE IF EXISTS assembly_operation_template CASCADE;
      DROP TABLE IF EXISTS production_unit_vin_history CASCADE;
      DROP TABLE IF EXISTS production_unit CASCADE;
      DROP TABLE IF EXISTS material_reservation CASCADE;
      DROP TABLE IF EXISTS production_order_material CASCADE;
      DROP TABLE IF EXISTS production_order_exception CASCADE;
      DROP TABLE IF EXISTS production_order_status_history CASCADE;
      DROP TABLE IF EXISTS production_order CASCADE;
      DROP TABLE IF EXISTS production_plan_revision CASCADE;
      DROP TABLE IF EXISTS production_plan_line CASCADE;
      DROP TABLE IF EXISTS production_plan CASCADE;
    `);
  }
}
