import { MigrationInterface, QueryRunner } from 'typeorm';

export class Package5QualityControl1711000000020 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE job_card ADD COLUMN is_rework boolean NOT NULL DEFAULT false;
      UPDATE job_card SET is_rework=true WHERE operation_code='QUALITY_REWORK' AND job_card_number LIKE 'QR-%';
      DROP INDEX uq_job_card_order_tpl_unit;
      CREATE UNIQUE INDEX uq_job_card_order_tpl_unit
        ON job_card(order_id, template_id, COALESCE(production_unit_id, 0)) WHERE NOT is_rework;

      CREATE TABLE quality_category (
        code text PRIMARY KEY, name text NOT NULL, active boolean NOT NULL DEFAULT true
      );
      INSERT INTO quality_category (code, name) VALUES
        ('MECHANICAL','Mechanical'), ('ELECTRICAL','Electrical'), ('BATTERY','Battery'),
        ('MOTOR_CONTROLLER','Motor / controller'), ('FRAME_CHASSIS','Frame / chassis'),
        ('BRAKES_SUSPENSION','Brakes / suspension'), ('ASSEMBLY','Assembly / fitment'),
        ('APPEARANCE','Paint / appearance'), ('COMPONENT','Missing / incorrect component'),
        ('DOCUMENTATION','Documentation / identification');

      CREATE TABLE quality_checkpoint (
        id bigserial PRIMARY KEY, code text NOT NULL UNIQUE, active boolean NOT NULL DEFAULT true,
        current_version int NOT NULL DEFAULT 1
      );
      CREATE TABLE quality_checkpoint_version (
        checkpoint_id bigint REFERENCES quality_checkpoint(id), version int NOT NULL,
        name text NOT NULL, item_id bigint REFERENCES product_item(item_id),
        stage_id bigint REFERENCES assembly_stage(stage_id), template_id bigint REFERENCES assembly_operation_template(template_id),
        inspection_type text NOT NULL CHECK (inspection_type IN ('IN_PROCESS','STAGE_COMPLETION','FINAL_ASSEMBLY')),
        mandatory boolean NOT NULL, safety_critical boolean NOT NULL, sample_percent int NOT NULL CHECK (sample_percent BETWEEN 1 AND 100),
        sequence int NOT NULL, responsible_role_id int REFERENCES role(role_id), criteria jsonb NOT NULL,
        created_by int NOT NULL REFERENCES app_user(user_id), created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (checkpoint_id, version), CHECK (NOT safety_critical OR (mandatory AND sample_percent = 100))
      );
      CREATE TABLE quality_order_checkpoint (
        order_id bigint REFERENCES production_order(order_id) ON DELETE CASCADE,
        checkpoint_id bigint NOT NULL, version int NOT NULL, PRIMARY KEY (order_id,checkpoint_id),
        FOREIGN KEY (checkpoint_id,version) REFERENCES quality_checkpoint_version(checkpoint_id,version)
      );
      CREATE FUNCTION quality_snapshot_order_checkpoints() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.status='RELEASED' THEN
          IF TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status THEN
            INSERT INTO quality_order_checkpoint(order_id,checkpoint_id,version)
              SELECT NEW.order_id,c.id,c.current_version FROM quality_checkpoint c
              JOIN quality_checkpoint_version v ON (v.checkpoint_id,v.version)=(c.id,c.current_version)
              WHERE c.active AND (v.item_id IS NULL OR v.item_id=NEW.item_id)
                AND (v.item_id IS NOT NULL OR (
                  COALESCE((SELECT item_id=NEW.item_id FROM assembly_stage WHERE stage_id=v.stage_id),true)
                  AND COALESCE((SELECT item_id=NEW.item_id FROM assembly_operation_template WHERE template_id=v.template_id),true)
                )) ON CONFLICT DO NOTHING;
          END IF;
        END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER quality_snapshot_order_checkpoints AFTER INSERT OR UPDATE OF status ON production_order
        FOR EACH ROW EXECUTE FUNCTION quality_snapshot_order_checkpoints();
      CREATE TABLE quality_inspection (
        id bigserial PRIMARY KEY, checkpoint_id bigint NOT NULL, version int NOT NULL,
        unit_id bigint NOT NULL REFERENCES production_unit(production_unit_id),
        job_card_id bigint NOT NULL REFERENCES job_card(job_card_id), vin text,
        outcome text NOT NULL DEFAULT 'PENDING' CHECK (outcome IN ('PENDING','PASS','FAIL','CONDITIONAL_PASS','NOT_APPLICABLE')),
        responses jsonb NOT NULL DEFAULT '[]', remarks text, evidence jsonb NOT NULL DEFAULT '[]',
        inspector_id int REFERENCES app_user(user_id), inspected_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        FOREIGN KEY (checkpoint_id, version) REFERENCES quality_checkpoint_version(checkpoint_id, version)
      );
      CREATE TABLE quality_defect (
        id bigserial PRIMARY KEY, inspection_id bigint NOT NULL REFERENCES quality_inspection(id),
        criterion_code text NOT NULL, category_code text NOT NULL REFERENCES quality_category(code),
        severity text NOT NULL CHECK (severity IN ('CRITICAL','MAJOR','MINOR','OBSERVATION')),
        description text NOT NULL, blocking boolean NOT NULL, verification_required boolean NOT NULL,
        status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','ASSIGNED','IN_REWORK','AWAITING_REINSPECTION','VERIFIED','WAIVED','CLOSED')),
        identified_by int NOT NULL REFERENCES app_user(user_id), created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (inspection_id, criterion_code)
      );
      CREATE TABLE quality_corrective_action (
        defect_id bigint PRIMARY KEY REFERENCES quality_defect(id), instructions text NOT NULL,
        user_id int NOT NULL REFERENCES app_user(user_id), team_id bigint REFERENCES assembly_team(team_id),
        supervisor_id int REFERENCES app_user(user_id), due_date date NOT NULL, priority text NOT NULL,
        evidence jsonb NOT NULL DEFAULT '[]', remarks text, status text NOT NULL DEFAULT 'ASSIGNED',
        updated_by int NOT NULL REFERENCES app_user(user_id), updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE quality_rework (
        id bigserial PRIMARY KEY, defect_id bigint NOT NULL REFERENCES quality_defect(id),
        job_card_id bigint NOT NULL UNIQUE REFERENCES job_card(job_card_id),
        instructions text NOT NULL, created_by int NOT NULL REFERENCES app_user(user_id), created_at timestamptz NOT NULL DEFAULT now()
      );
      ALTER TABLE quality_inspection ADD COLUMN rework_id bigint UNIQUE REFERENCES quality_rework(id);
      CREATE TABLE quality_evidence (
        id bigserial PRIMARY KEY, inspection_id bigint NOT NULL REFERENCES quality_inspection(id),
        filename text NOT NULL, content_type text NOT NULL, content bytea NOT NULL,
        uploaded_by int NOT NULL REFERENCES app_user(user_id), uploaded_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX quality_evidence_inspection ON quality_evidence(inspection_id);
      CREATE UNIQUE INDEX quality_inspection_initial ON quality_inspection(unit_id, checkpoint_id) WHERE rework_id IS NULL;
      CREATE INDEX quality_inspection_unit ON quality_inspection(unit_id);
      CREATE INDEX quality_rework_defect ON quality_rework(defect_id);
      CREATE UNIQUE INDEX quality_consumption_request ON material_consumption(idempotency_key)
        WHERE idempotency_key LIKE 'quality:%';
      CREATE TABLE quality_event (
        id bigserial PRIMARY KEY, unit_id bigint REFERENCES production_unit(production_unit_id),
        event text NOT NULL, reference_id bigint, actor_id int REFERENCES app_user(user_id),
        details jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX quality_event_unit ON quality_event(unit_id, id);

      CREATE FUNCTION quality_inspection_requested() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        INSERT INTO quality_event(unit_id,event,reference_id,details)
          SELECT NEW.unit_id,CASE WHEN v.mandatory THEN 'QUALITY_HOLD_APPLIED' ELSE 'INSPECTION_REQUESTED' END,
            NEW.id,jsonb_build_object('reason',v.name,'version',NEW.version,'reworkId',NEW.rework_id)
          FROM quality_checkpoint_version v WHERE (v.checkpoint_id,v.version)=(NEW.checkpoint_id,NEW.version);
        RETURN NEW;
      END $$;
      CREATE TRIGGER quality_inspection_requested AFTER INSERT ON quality_inspection FOR EACH ROW
        EXECUTE FUNCTION quality_inspection_requested();

      CREATE FUNCTION quality_blockers(p_unit bigint, p_sequence int DEFAULT NULL)
      RETURNS TABLE (reason text, active_hold boolean) LANGUAGE sql STABLE AS $$
        SELECT 'Mandatory inspection pending: ' || c.code, true
          FROM quality_inspection i JOIN quality_checkpoint c ON c.id = i.checkpoint_id
          JOIN quality_checkpoint_version v ON (v.checkpoint_id,v.version)=(i.checkpoint_id,i.version)
          JOIN job_card j ON j.job_card_id=i.job_card_id
          WHERE i.unit_id=p_unit AND i.outcome='PENDING' AND v.mandatory
            AND (p_sequence IS NULL OR (v.inspection_type <> 'FINAL_ASSEMBLY' AND j.sequence_no<p_sequence))
        UNION ALL
        SELECT 'Unresolved quality defect QD-' || d.id, true
          FROM quality_defect d JOIN quality_inspection i ON i.id=d.inspection_id
          WHERE i.unit_id=p_unit AND d.blocking AND d.status NOT IN ('VERIFIED','WAIVED','CLOSED')
        UNION ALL
        SELECT 'Checkpoint operation is incomplete: ' || c.code, false
          FROM production_unit u JOIN quality_order_checkpoint q ON q.order_id=u.order_id
          JOIN quality_checkpoint c ON c.id=q.checkpoint_id
          JOIN quality_checkpoint_version v ON (v.checkpoint_id,v.version)=(q.checkpoint_id,q.version)
          JOIN job_card j ON j.production_unit_id=p_unit AND NOT j.is_rework AND (j.is_mandatory OR v.template_id IS NOT NULL)
          WHERE u.production_unit_id=p_unit AND v.mandatory
            AND (v.template_id IS NULL OR v.template_id=j.template_id) AND (v.stage_id IS NULL OR v.stage_id=j.stage_id)
            AND j.status <> 'COMPLETED' AND (p_sequence IS NULL OR (v.inspection_type <> 'FINAL_ASSEMBLY' AND j.sequence_no<p_sequence))
            AND mod(mod(u.production_unit_id,100)*37,100) < v.sample_percent
            AND NOT EXISTS (SELECT 1 FROM quality_inspection i WHERE i.unit_id=p_unit AND i.checkpoint_id=c.id AND i.rework_id IS NULL)
        UNION ALL
        SELECT 'Checkpoint has no matching assembly job card: ' || c.code, false
          FROM production_unit u JOIN quality_order_checkpoint q ON q.order_id=u.order_id
          JOIN quality_checkpoint c ON c.id=q.checkpoint_id
          JOIN quality_checkpoint_version v ON (v.checkpoint_id,v.version)=(q.checkpoint_id,q.version)
          WHERE u.production_unit_id=p_unit AND p_sequence IS NULL AND v.mandatory
            AND mod(mod(u.production_unit_id,100)*37,100) < v.sample_percent
            AND NOT EXISTS (SELECT 1 FROM job_card j WHERE j.production_unit_id=p_unit AND NOT j.is_rework
              AND (v.template_id IS NULL OR v.template_id=j.template_id) AND (v.stage_id IS NULL OR v.stage_id=j.stage_id));
      $$;

      CREATE FUNCTION quality_job_card_gate() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE blocker text;
      BEGIN
        IF NEW.production_unit_id IS NULL OR NEW.status=OLD.status THEN RETURN NEW; END IF;
        PERFORM 1 FROM production_unit WHERE production_unit_id=NEW.production_unit_id FOR NO KEY UPDATE;
        IF NEW.is_rework THEN
          IF OLD.status IN ('COMPLETED','CANCELLED') AND NEW.status <> 'CANCELLED' THEN
            RAISE EXCEPTION 'Resolved rework job cards cannot restart; create a new linked attempt';
          END IF;
          IF NEW.status IN ('IN_PROGRESS','COMPLETED') AND NOT EXISTS (
            SELECT 1 FROM quality_rework r JOIN quality_defect d ON d.id=r.defect_id
            WHERE r.job_card_id=NEW.job_card_id AND d.status='IN_REWORK'
          ) THEN RAISE EXCEPTION 'An active defect is required to execute rework'; END IF;
        ELSIF NEW.status IN ('IN_PROGRESS','COMPLETED') THEN
          SELECT reason INTO blocker FROM quality_blockers(NEW.production_unit_id,NEW.sequence_no) LIMIT 1;
          IF blocker IS NOT NULL THEN RAISE EXCEPTION 'Quality hold: %', blocker; END IF;
        END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER quality_job_card_gate BEFORE UPDATE OF status ON job_card
        FOR EACH ROW EXECUTE FUNCTION quality_job_card_gate();

      CREATE FUNCTION quality_job_card_completed() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.is_rework THEN
          IF NEW.status='CANCELLED' THEN
            UPDATE quality_defect d SET status='OPEN' FROM quality_rework r
              WHERE r.job_card_id=NEW.job_card_id AND r.defect_id=d.id AND d.status='IN_REWORK';
            UPDATE quality_corrective_action a SET status='CANCELLED',updated_at=now() FROM quality_rework r
              WHERE r.job_card_id=NEW.job_card_id AND r.defect_id=a.defect_id AND a.status IN ('ASSIGNED','IN_PROGRESS','ON_HOLD');
            RETURN NEW;
          END IF;
          INSERT INTO quality_inspection (checkpoint_id,version,unit_id,job_card_id,vin,rework_id)
            SELECT i.checkpoint_id,i.version,i.unit_id,i.job_card_id,u.vin_number,r.id
            FROM quality_rework r JOIN quality_defect d ON d.id=r.defect_id
            JOIN quality_inspection i ON i.id=d.inspection_id JOIN production_unit u ON u.production_unit_id=i.unit_id
            WHERE r.job_card_id=NEW.job_card_id AND d.verification_required
            ON CONFLICT (rework_id) DO NOTHING;
          UPDATE quality_defect d SET status=CASE WHEN d.verification_required THEN 'AWAITING_REINSPECTION' ELSE 'CLOSED' END
            FROM quality_rework r WHERE r.job_card_id=NEW.job_card_id AND r.defect_id=d.id AND d.status='IN_REWORK';
          UPDATE quality_corrective_action a SET status='COMPLETED',remarks=COALESCE(NEW.completion_comments,a.remarks),
            updated_at=now(),updated_by=COALESCE(NEW.completed_by,a.updated_by)
            FROM quality_rework r WHERE r.job_card_id=NEW.job_card_id AND r.defect_id=a.defect_id;
          RETURN NEW;
        END IF;
        INSERT INTO quality_inspection (checkpoint_id,version,unit_id,job_card_id,vin)
          SELECT c.id,v.version,u.production_unit_id,NEW.job_card_id,u.vin_number
          FROM production_unit u JOIN quality_order_checkpoint q ON q.order_id=u.order_id
          JOIN quality_checkpoint c ON c.id=q.checkpoint_id
          JOIN quality_checkpoint_version v ON (v.checkpoint_id,v.version)=(q.checkpoint_id,q.version)
          WHERE u.production_unit_id=NEW.production_unit_id
            AND (v.stage_id IS NULL OR v.stage_id=NEW.stage_id) AND (v.template_id IS NULL OR v.template_id=NEW.template_id)
            AND mod(mod(u.production_unit_id,100)*37,100) < v.sample_percent
            AND (v.template_id IS NOT NULL OR NOT EXISTS (
              SELECT 1 FROM job_card j WHERE j.production_unit_id=u.production_unit_id AND NOT j.is_rework
                AND (v.stage_id IS NULL OR j.stage_id=v.stage_id) AND j.is_mandatory AND j.status<>'COMPLETED'
            )) ON CONFLICT DO NOTHING;
        RETURN NEW;
      END $$;
      CREATE TRIGGER quality_job_card_completed AFTER UPDATE OF status ON job_card FOR EACH ROW
        WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.production_unit_id IS NOT NULL
          AND (NEW.status='COMPLETED' OR (NEW.is_rework AND NEW.status='CANCELLED')))
        EXECUTE FUNCTION quality_job_card_completed();

      CREATE FUNCTION quality_unit_gate() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE blocker text;
      BEGIN
        SELECT reason INTO blocker FROM quality_blockers(NEW.production_unit_id) LIMIT 1;
        IF blocker IS NOT NULL THEN RAISE EXCEPTION 'Quality hold: %', blocker; END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER quality_unit_gate BEFORE UPDATE OF status ON production_unit FOR EACH ROW
        WHEN (NEW.status='COMPLETED' AND OLD.status IS DISTINCT FROM NEW.status) EXECUTE FUNCTION quality_unit_gate();

      CREATE INDEX quality_production_unit_vin ON production_unit(upper(vin_number)) WHERE status<>'CANCELLED';
      CREATE FUNCTION quality_assert_vin_clear(p_vin text, p_vehicle bigint) RETURNS void LANGUAGE plpgsql AS $$
      DECLARE unit_id bigint; blocker text;
      BEGIN
        SELECT production_unit_id INTO unit_id FROM production_unit
          WHERE (upper(vin_number)=upper(p_vin) OR vehicle_unit_id=p_vehicle) AND status<>'CANCELLED'
          ORDER BY production_unit_id DESC LIMIT 1 FOR NO KEY UPDATE;
        IF unit_id IS NOT NULL THEN
          SELECT reason INTO blocker FROM quality_blockers(unit_id) LIMIT 1;
          IF blocker IS NOT NULL THEN RAISE EXCEPTION 'Quality hold: %', blocker; END IF;
        END IF;
      END $$;
      CREATE FUNCTION quality_receipt_gate() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        PERFORM quality_assert_vin_clear(NEW.chassis_number, NULL);
        RETURN NEW;
      END $$;
      CREATE TRIGGER quality_receipt_gate BEFORE INSERT ON production_receipt FOR EACH ROW EXECUTE FUNCTION quality_receipt_gate();
      CREATE FUNCTION quality_vehicle_gate() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.current_status::text IN ('AVAILABLE_FOR_SALE','RESERVED','ALLOTTED','READY_FOR_DELIVERY','SOLD','DELIVERED') THEN
          IF TG_OP='INSERT' OR NEW.current_status IS DISTINCT FROM OLD.current_status OR NEW.chassis_number IS DISTINCT FROM OLD.chassis_number THEN
            PERFORM quality_assert_vin_clear(NEW.chassis_number, NEW.vehicle_unit_id);
          END IF;
        END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER quality_vehicle_gate BEFORE INSERT OR UPDATE OF current_status,chassis_number ON vehicle_unit
        FOR EACH ROW EXECUTE FUNCTION quality_vehicle_gate();
      CREATE FUNCTION quality_pdi_gate() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        PERFORM quality_assert_vin_clear(v.chassis_number,v.vehicle_unit_id) FROM vehicle_unit v WHERE v.vehicle_unit_id=NEW.vehicle_unit_id;
        RETURN NEW;
      END $$;
      CREATE TRIGGER quality_pdi_gate BEFORE INSERT ON pdi_inspection FOR EACH ROW EXECUTE FUNCTION quality_pdi_gate();
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      DROP TRIGGER quality_receipt_gate ON production_receipt;
      DROP TRIGGER quality_vehicle_gate ON vehicle_unit;
      DROP TRIGGER quality_pdi_gate ON pdi_inspection;
      DROP TRIGGER quality_snapshot_order_checkpoints ON production_order;
      DROP TRIGGER quality_inspection_requested ON quality_inspection;
      DROP TRIGGER quality_unit_gate ON production_unit;
      DROP TRIGGER quality_job_card_completed ON job_card;
      DROP TRIGGER quality_job_card_gate ON job_card;
      DROP FUNCTION quality_receipt_gate(), quality_vehicle_gate(), quality_pdi_gate(), quality_assert_vin_clear(text,bigint),
        quality_unit_gate(), quality_job_card_completed(), quality_job_card_gate(), quality_blockers(bigint, int),
        quality_snapshot_order_checkpoints(), quality_inspection_requested();
      DROP INDEX quality_consumption_request, quality_production_unit_vin;
      DROP TABLE quality_event, quality_evidence, quality_corrective_action, quality_rework, quality_defect, quality_inspection, quality_order_checkpoint,
        quality_checkpoint_version, quality_checkpoint, quality_category;
      -- Keep classified job cards and their labour / material history on rollback.
    `);
    await runner.query(`
      DROP INDEX uq_job_card_order_tpl_unit;
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM job_card WHERE is_rework) THEN
          CREATE UNIQUE INDEX uq_job_card_order_tpl_unit ON job_card(order_id, template_id, COALESCE(production_unit_id, 0))
            WHERE NOT (operation_code='QUALITY_REWORK' AND job_card_number LIKE 'QR-%');
        ELSE
          CREATE UNIQUE INDEX uq_job_card_order_tpl_unit ON job_card(order_id, template_id, COALESCE(production_unit_id, 0));
        END IF;
      END $$;
      ALTER TABLE job_card DROP COLUMN is_rework;
    `);
  }
}
