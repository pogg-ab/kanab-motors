import { MigrationInterface, QueryRunner } from 'typeorm';

export class Package6VehicleHistoryTraceability1711000000022 implements MigrationInterface {
  name = 'Package6VehicleHistoryTraceability1711000000022';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS component_traceability_config (
        config_id BIGSERIAL PRIMARY KEY,
        item_id BIGINT NOT NULL UNIQUE REFERENCES product_item(item_id) ON DELETE CASCADE,
        component_category VARCHAR(40) NOT NULL,
        serial_tracking_required BOOLEAN NOT NULL DEFAULT TRUE,
        mandatory_for_vehicle BOOLEAN NOT NULL DEFAULT TRUE,
        unique_serial_required BOOLEAN NOT NULL DEFAULT TRUE,
        installation_checkpoint VARCHAR(100),
        replacement_allowed BOOLEAN NOT NULL DEFAULT TRUE,
        removal_approval_required BOOLEAN NOT NULL DEFAULT FALSE,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_by INT REFERENCES app_user(user_id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS vehicle_component_assignment (
        assignment_id BIGSERIAL PRIMARY KEY,
        production_unit_id BIGINT REFERENCES production_unit(production_unit_id) ON DELETE SET NULL,
        vehicle_unit_id BIGINT REFERENCES vehicle_unit(vehicle_unit_id) ON DELETE SET NULL,
        vin_number VARCHAR(100) NOT NULL,
        component_item_id BIGINT NOT NULL REFERENCES product_item(item_id),
        component_category VARCHAR(40) NOT NULL,
        serial_id BIGINT NOT NULL REFERENCES ckd_skd_serial(serial_id),
        serial_number VARCHAR(150) NOT NULL,
        batch_id BIGINT REFERENCES ckd_skd_batch(batch_id),
        order_id BIGINT REFERENCES production_order(order_id),
        job_card_id BIGINT REFERENCES job_card(job_card_id),
        consumption_id BIGINT REFERENCES material_consumption(consumption_id),
        status VARCHAR(25) NOT NULL DEFAULT 'ACTIVE',
        installed_by INT NOT NULL REFERENCES app_user(user_id),
        installed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        removed_by INT REFERENCES app_user(user_id),
        removed_at TIMESTAMPTZ,
        removal_reason TEXT,
        removal_condition VARCHAR(40),
        replacement_assignment_id BIGINT,
        approved_by INT REFERENCES app_user(user_id),
        approved_at TIMESTAMPTZ,
        remarks TEXT
      );

      CREATE UNIQUE INDEX IF NOT EXISTS uq_vca_active_serial
        ON vehicle_component_assignment (serial_id)
        WHERE status = 'ACTIVE';

      CREATE INDEX IF NOT EXISTS idx_vca_vin ON vehicle_component_assignment (vin_number);
      CREATE INDEX IF NOT EXISTS idx_vca_serial_num ON vehicle_component_assignment (serial_number);

      CREATE TABLE IF NOT EXISTS vehicle_lifecycle_event (
        event_id BIGSERIAL PRIMARY KEY,
        production_unit_id BIGINT REFERENCES production_unit(production_unit_id) ON DELETE SET NULL,
        vehicle_unit_id BIGINT REFERENCES vehicle_unit(vehicle_unit_id) ON DELETE SET NULL,
        vin_number VARCHAR(100) NOT NULL,
        event_type VARCHAR(60) NOT NULL,
        source_module VARCHAR(40) NOT NULL,
        source_entity_type VARCHAR(60),
        source_entity_id VARCHAR(80),
        event_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        performed_by INT REFERENCES app_user(user_id),
        stage_or_location VARCHAR(150),
        outcome_status VARCHAR(60),
        remarks TEXT,
        metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb
      );

      CREATE INDEX IF NOT EXISTS idx_vle_vin_at ON vehicle_lifecycle_event (vin_number, event_at DESC);

      CREATE TABLE IF NOT EXISTS vehicle_warranty_service_ref (
        record_id BIGSERIAL PRIMARY KEY,
        vin_number VARCHAR(100) NOT NULL,
        vehicle_unit_id BIGINT REFERENCES vehicle_unit(vehicle_unit_id) ON DELETE SET NULL,
        record_type VARCHAR(40) NOT NULL,
        reference_number VARCHAR(100) NOT NULL,
        start_date DATE,
        end_date DATE,
        policy_name VARCHAR(150),
        dealer_or_service_center VARCHAR(150),
        fault_description TEXT,
        replaced_serial_number VARCHAR(150),
        parts_consumed TEXT,
        repair_details TEXT,
        technician_name VARCHAR(120),
        disposition VARCHAR(60),
        event_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        created_by INT REFERENCES app_user(user_id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_vwsr_vin ON vehicle_warranty_service_ref (vin_number);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS vehicle_warranty_service_ref;
      DROP TABLE IF EXISTS vehicle_lifecycle_event;
      DROP TABLE IF EXISTS vehicle_component_assignment;
      DROP TABLE IF EXISTS component_traceability_config;
    `);
  }
}
