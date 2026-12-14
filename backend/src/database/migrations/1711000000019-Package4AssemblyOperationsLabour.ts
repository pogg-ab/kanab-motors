import { MigrationInterface, QueryRunner } from 'typeorm';

export class Package4AssemblyOperationsLabour1711000000019 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      -- =====================================================================
      -- 4.1 Assembly Stages & Versioned Operation Templates
      -- =====================================================================
      CREATE TABLE IF NOT EXISTS assembly_stage (
        stage_id BIGSERIAL PRIMARY KEY,
        stage_code VARCHAR(50) NOT NULL UNIQUE,
        stage_name VARCHAR(150) NOT NULL,
        sequence_no INT NOT NULL CHECK (sequence_no > 0),
        description TEXT,
        item_id BIGINT REFERENCES product_item(item_id),
        responsible_department VARCHAR(100),
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_by INT NOT NULL REFERENCES app_user(user_id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ
      );

      CREATE INDEX IF NOT EXISTS idx_assembly_stage_item ON assembly_stage(item_id, sequence_no);

      -- =====================================================================
      -- 4.2 Workstations & Assembly Teams
      -- =====================================================================
      CREATE TABLE IF NOT EXISTS assembly_workstation (
        workstation_id BIGSERIAL PRIMARY KEY,
        workstation_code VARCHAR(50) NOT NULL UNIQUE,
        workstation_name VARCHAR(150) NOT NULL,
        production_line VARCHAR(100),
        stage_id BIGINT REFERENCES assembly_stage(stage_id),
        workstation_type VARCHAR(60),
        physical_location VARCHAR(200),
        warehouse_id INT REFERENCES warehouse(warehouse_id),
        supervisor_user_id INT REFERENCES app_user(user_id),
        capacity INT NOT NULL DEFAULT 1 CHECK (capacity > 0),
        status VARCHAR(25) NOT NULL DEFAULT 'AVAILABLE'
          CHECK (status IN ('AVAILABLE', 'OCCUPIED', 'MAINTENANCE', 'INACTIVE')),
        applicable_item_ids JSONB DEFAULT '[]'::jsonb,
        operation_codes JSONB DEFAULT '[]'::jsonb,
        notes TEXT,
        created_by INT NOT NULL REFERENCES app_user(user_id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ
      );

      CREATE INDEX IF NOT EXISTS idx_workstation_status ON assembly_workstation(status);
      CREATE INDEX IF NOT EXISTS idx_workstation_stage ON assembly_workstation(stage_id);

      CREATE TABLE IF NOT EXISTS assembly_team (
        team_id BIGSERIAL PRIMARY KEY,
        team_code VARCHAR(50) NOT NULL UNIQUE,
        team_name VARCHAR(150) NOT NULL,
        production_line VARCHAR(100),
        supervisor_user_id INT REFERENCES app_user(user_id),
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_by INT NOT NULL REFERENCES app_user(user_id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ
      );

      CREATE TABLE IF NOT EXISTS assembly_team_member (
        member_id BIGSERIAL PRIMARY KEY,
        team_id BIGINT NOT NULL REFERENCES assembly_team(team_id) ON DELETE CASCADE,
        user_id INT NOT NULL REFERENCES app_user(user_id),
        role_in_team VARCHAR(80) DEFAULT 'TECHNICIAN',
        skills JSONB DEFAULT '[]'::jsonb,
        hourly_rate NUMERIC(12, 2) DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT uq_team_member_user UNIQUE (team_id, user_id)
      );

      -- =====================================================================
      -- Extend assembly_operation_template (WP2 foundation)
      -- =====================================================================
      ALTER TABLE assembly_operation_template
        ADD COLUMN IF NOT EXISTS stage_id BIGINT REFERENCES assembly_stage(stage_id),
        ADD COLUMN IF NOT EXISTS version VARCHAR(20) NOT NULL DEFAULT '1.0',
        ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'APPROVED',
        ADD COLUMN IF NOT EXISTS effective_from DATE,
        ADD COLUMN IF NOT EXISTS effective_to DATE,
        ADD COLUMN IF NOT EXISTS prerequisite_template_ids JSONB DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS required_skills JSONB DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS stage_weight NUMERIC(6, 2) NOT NULL DEFAULT 1,
        ADD COLUMN IF NOT EXISTS checklist_items JSONB DEFAULT '[]'::jsonb;

      -- =====================================================================
      -- Extend job_card (WP2 foundation) & add execution / labour tables
      -- =====================================================================
      ALTER TABLE job_card
        ADD COLUMN IF NOT EXISTS stage_id BIGINT REFERENCES assembly_stage(stage_id),
        ADD COLUMN IF NOT EXISTS workstation_id BIGINT REFERENCES assembly_workstation(workstation_id),
        ADD COLUMN IF NOT EXISTS assigned_team_id BIGINT REFERENCES assembly_team(team_id),
        ADD COLUMN IF NOT EXISTS template_version VARCHAR(20),
        ADD COLUMN IF NOT EXISTS prerequisite_job_card_ids JSONB DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS hold_reason TEXT,
        ADD COLUMN IF NOT EXISTS correction_reason TEXT,
        ADD COLUMN IF NOT EXISTS issues_encountered TEXT,
        ADD COLUMN IF NOT EXISTS checklist_responses JSONB DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS installed_serial_ids JSONB DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS total_labour_minutes INT NOT NULL DEFAULT 0;

      ALTER TABLE job_card DROP CONSTRAINT IF EXISTS job_card_status_check;
      ALTER TABLE job_card
        ADD CONSTRAINT job_card_status_check
        CHECK (status IN ('PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'RETURNED_FOR_CORRECTION', 'CANCELLED'));

      CREATE TABLE IF NOT EXISTS job_card_status_history (
        history_id BIGSERIAL PRIMARY KEY,
        job_card_id BIGINT NOT NULL REFERENCES job_card(job_card_id) ON DELETE CASCADE,
        from_status VARCHAR(30),
        to_status VARCHAR(30) NOT NULL,
        reason TEXT,
        changed_by INT NOT NULL REFERENCES app_user(user_id),
        changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_jc_status_hist_jc ON job_card_status_history(job_card_id);

      CREATE TABLE IF NOT EXISTS job_card_assignment_history (
        assignment_id BIGSERIAL PRIMARY KEY,
        job_card_id BIGINT NOT NULL REFERENCES job_card(job_card_id) ON DELETE CASCADE,
        assigned_user_id INT REFERENCES app_user(user_id),
        assigned_team_id BIGINT REFERENCES assembly_team(team_id),
        workstation_id BIGINT REFERENCES assembly_workstation(workstation_id),
        workstation_name VARCHAR(100),
        reason TEXT,
        assigned_by INT NOT NULL REFERENCES app_user(user_id),
        assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_jc_assign_hist_jc ON job_card_assignment_history(job_card_id);

      CREATE TABLE IF NOT EXISTS job_card_work_session (
        session_id BIGSERIAL PRIMARY KEY,
        job_card_id BIGINT NOT NULL REFERENCES job_card(job_card_id) ON DELETE CASCADE,
        user_id INT NOT NULL REFERENCES app_user(user_id),
        started_at TIMESTAMPTZ NOT NULL,
        paused_at TIMESTAMPTZ,
        resumed_at TIMESTAMPTZ,
        ended_at TIMESTAMPTZ,
        active_minutes INT NOT NULL DEFAULT 0,
        hold_minutes INT NOT NULL DEFAULT 0,
        status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
          CHECK (status IN ('ACTIVE', 'PAUSED', 'COMPLETED')),
        is_manual_correction BOOLEAN NOT NULL DEFAULT FALSE,
        correction_reason TEXT,
        corrected_by INT REFERENCES app_user(user_id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_jc_session_jc ON job_card_work_session(job_card_id);
      CREATE INDEX IF NOT EXISTS idx_jc_session_user ON job_card_work_session(user_id, status);

      CREATE TABLE IF NOT EXISTS job_card_labour_entry (
        labour_entry_id BIGSERIAL PRIMARY KEY,
        job_card_id BIGINT NOT NULL REFERENCES job_card(job_card_id) ON DELETE CASCADE,
        order_id BIGINT NOT NULL REFERENCES production_order(order_id) ON DELETE CASCADE,
        production_unit_id BIGINT REFERENCES production_unit(production_unit_id) ON DELETE SET NULL,
        user_id INT NOT NULL REFERENCES app_user(user_id),
        start_time TIMESTAMPTZ NOT NULL,
        end_time TIMESTAMPTZ NOT NULL,
        break_minutes INT NOT NULL DEFAULT 0 CHECK (break_minutes >= 0),
        active_hours NUMERIC(8, 2) NOT NULL CHECK (active_hours >= 0),
        activity_type VARCHAR(100) NOT NULL DEFAULT 'ASSEMBLY',
        hourly_rate_snapshot NUMERIC(12, 2) NOT NULL DEFAULT 0,
        labour_cost NUMERIC(14, 2) NOT NULL DEFAULT 0,
        approval_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
          CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),
        approved_by INT REFERENCES app_user(user_id),
        approved_at TIMESTAMPTZ,
        remarks TEXT,
        created_by INT NOT NULL REFERENCES app_user(user_id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_jc_labour_jc ON job_card_labour_entry(job_card_id);
      CREATE INDEX IF NOT EXISTS idx_jc_labour_order ON job_card_labour_entry(order_id);
      CREATE INDEX IF NOT EXISTS idx_jc_labour_user ON job_card_labour_entry(user_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS job_card_labour_entry CASCADE;
      DROP TABLE IF EXISTS job_card_work_session CASCADE;
      DROP TABLE IF EXISTS job_card_assignment_history CASCADE;
      DROP TABLE IF EXISTS job_card_status_history CASCADE;
      DROP TABLE IF EXISTS assembly_team_member CASCADE;
      DROP TABLE IF EXISTS assembly_team CASCADE;
      DROP TABLE IF EXISTS assembly_workstation CASCADE;
      DROP TABLE IF EXISTS assembly_stage CASCADE;
    `);
  }
}
