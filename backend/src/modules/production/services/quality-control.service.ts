import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import {
  QualityActionDto, QualityActionStatusDto, QualityCategoryDto, QualityCheckpointDto, QualityCriterionDto,
  QualityReasonDto, QualityResponseDto, QualityReworkDto, QualitySubmitDto,
} from '../quality.dto';

type QualityActor = { userId: number; roleName?: string; permissions: string[] };

@Injectable()
export class QualityControlService {
  constructor(private readonly dataSource: DataSource) {}

  private async event(manager: EntityManager, unit: string | null, name: string, reference: string | null, actor: number, details: object = {}) {
    await manager.query(`INSERT INTO quality_event(unit_id,event,reference_id,actor_id,details) VALUES ($1,$2,$3,$4,$5)`,
      [unit, name, reference, actor, JSON.stringify(details)]);
  }

  async catalog() {
    const [checkpoints, categories, roles, items, stages, operations, workstations, teams, employees] = await Promise.all([
      this.dataSource.query(`SELECT c.id,c.code,c.active,v.* FROM quality_checkpoint c JOIN quality_checkpoint_version v
        ON (v.checkpoint_id,v.version)=(c.id,c.current_version) ORDER BY v.sequence,c.code`),
      this.dataSource.query(`SELECT * FROM quality_category ORDER BY name`),
      this.dataSource.query(`SELECT role_id AS id,role_name AS name FROM role ORDER BY role_name`),
      this.dataSource.query(`SELECT item_id AS id,item_name AS name FROM product_item ORDER BY item_name`),
      this.dataSource.query(`SELECT stage_id AS id,stage_name AS name,item_id FROM assembly_stage ORDER BY stage_name`),
      this.dataSource.query(`SELECT template_id AS id,operation_name || ' (v' || version || ')' AS name,stage_id,item_id
        FROM assembly_operation_template WHERE tracking_mode='UNIT' ORDER BY operation_name,version`),
      this.dataSource.query(`SELECT workstation_id AS id,workstation_name AS name FROM assembly_workstation ORDER BY workstation_name`),
      this.dataSource.query(`SELECT team_id AS id,team_name AS name FROM assembly_team WHERE is_active ORDER BY team_name`),
      this.dataSource.query(`SELECT user_id AS id,full_name AS name FROM app_user WHERE is_active ORDER BY full_name`),
    ]);
    return { checkpoints, categories, roles, items, stages, operations, workstations, teams, employees };
  }

  async saveCheckpoint(dto: QualityCheckpointDto, actor: number, id?: string) {
    if (!dto.stageId && !dto.templateId && dto.inspectionType !== 'FINAL_ASSEMBLY') {
      throw new BadRequestException('Select an assembly stage or a unit-tracked operation');
    }
    if (dto.safetyCritical && (!dto.mandatory || dto.samplePercent !== 100)) {
      throw new BadRequestException('Safety-critical checkpoints require mandatory 100% inspection');
    }
    if (!dto.name.trim() || new Set(dto.criteria.map(({ code }) => code)).size !== dto.criteria.length) {
      throw new BadRequestException('A checkpoint name and unique criterion codes are required');
    }
    for (const criterion of dto.criteria) {
      if (!criterion.description.trim()) throw new BadRequestException(`Describe criterion ${criterion.code}`);
      if ((criterion.minimum ?? -Infinity) > (criterion.maximum ?? Infinity)) {
        throw new BadRequestException(`Invalid measurement range for ${criterion.code}`);
      }
      if (['NUMBER', 'MEASUREMENT'].includes(criterion.responseType) && criterion.minimum == null && criterion.maximum == null) {
        throw new BadRequestException(`Set at least one measurement bound for ${criterion.code}`);
      }
      if (criterion.responseType === 'DROPDOWN' && (!criterion.expected || !criterion.options?.includes(criterion.expected))) {
        throw new BadRequestException(`Select the expected dropdown answer for ${criterion.code}`);
      }
      if ((dto.safetyCritical || criterion.severity === 'CRITICAL') &&
          (!dto.mandatory || dto.samplePercent !== 100 || !criterion.mandatory || criterion.allowDisposition || criterion.allowNotApplicable)) {
        throw new BadRequestException(`Critical criterion ${criterion.code} requires mandatory 100% inspection and cannot be waived`);
      }
    }
    return this.dataSource.transaction(async (manager) => {
      const [scope] = await manager.query(`SELECT t.tracking_mode,t.stage_id,t.item_id,s.item_id AS stage_item_id
        FROM (SELECT 1) input LEFT JOIN assembly_operation_template t ON t.template_id=$1 LEFT JOIN assembly_stage s ON s.stage_id=$2`,
        [dto.templateId ?? null, dto.stageId ?? null]);
      if ((dto.templateId && scope.tracking_mode !== 'UNIT') ||
          (dto.templateId && dto.stageId && scope.stage_id !== dto.stageId) ||
          (dto.itemId && [scope.item_id, scope.stage_item_id].some((value) => value && value !== dto.itemId))) {
        throw new BadRequestException('The selected vehicle, stage and unit operation must have a compatible scope');
      }
      const categories = await manager.query(`SELECT code FROM quality_category WHERE active AND code=ANY($1::text[])`,
        [dto.criteria.map(({ category }) => category)]);
      if (dto.criteria.some(({ category }) => !categories.some(({ code }) => code === category))) {
        throw new BadRequestException('Choose an active defect category for each criterion');
      }
      let checkpoint;
      if (id) {
        [checkpoint] = await manager.query(`SELECT * FROM quality_checkpoint WHERE id=$1 FOR UPDATE`, [id]);
        if (!checkpoint) throw new NotFoundException('Checkpoint not found');
        if (checkpoint.code !== dto.code) throw new BadRequestException('Checkpoint codes are permanent');
        checkpoint.current_version++;
        await manager.query(`UPDATE quality_checkpoint SET current_version=$2 WHERE id=$1`, [id, checkpoint.current_version]);
      } else {
        [checkpoint] = await manager.query(`INSERT INTO quality_checkpoint(code) VALUES ($1) RETURNING *`, [dto.code]);
      }
      await manager.query(`INSERT INTO quality_checkpoint_version(checkpoint_id,version,name,item_id,stage_id,template_id,
        inspection_type,mandatory,safety_critical,sample_percent,sequence,responsible_role_id,criteria,created_by)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [checkpoint.id, checkpoint.current_version, dto.name.trim(), dto.itemId ?? null, dto.stageId ?? null,
        dto.templateId ?? null, dto.inspectionType, dto.mandatory, dto.safetyCritical, dto.samplePercent,
        dto.sequence, dto.responsibleRoleId ?? null, JSON.stringify(dto.criteria), actor]);
      await this.event(manager, null, 'CHECKPOINT_VERSION_CREATED', checkpoint.id, actor, { version: checkpoint.current_version });
      return checkpoint;
    });
  }

  async setActive(id: string, active: boolean, actor: number) {
    return this.dataSource.transaction(async (manager) => {
      const [rows] = await manager.query(`UPDATE quality_checkpoint SET active=$2 WHERE id=$1 RETURNING id,active`, [id, active]);
      if (!rows.length) throw new NotFoundException('Checkpoint not found');
      await this.event(manager, null, active ? 'CHECKPOINT_ACTIVATED' : 'CHECKPOINT_DEACTIVATED', id, actor);
      return rows[0];
    });
  }

  async saveCategory(dto: QualityCategoryDto, actor: number) {
    if (!dto.name.trim()) throw new BadRequestException('Category name is required');
    return this.dataSource.transaction(async (manager) => {
      const [category] = await manager.query(`INSERT INTO quality_category(code,name,active) VALUES ($1,$2,$3)
        ON CONFLICT (code) DO UPDATE SET name=excluded.name,active=excluded.active RETURNING *`, [dto.code, dto.name.trim(), dto.active]);
      await this.event(manager, null, 'CATEGORY_SAVED', null, actor, dto);
      return category;
    });
  }

  async inspections() {
    return this.dataSource.query(`SELECT i.*,v.name,v.mandatory,v.sequence,c.code,u.unit_code,u.order_id,
      COALESCE(i.vin,u.vin_number) AS vin,j.operation_name,s.stage_name
      FROM quality_inspection i JOIN quality_checkpoint_version v USING(checkpoint_id,version)
      JOIN quality_checkpoint c ON c.id=i.checkpoint_id JOIN production_unit u ON u.production_unit_id=i.unit_id
      JOIN job_card j ON j.job_card_id=i.job_card_id LEFT JOIN assembly_stage s ON s.stage_id=j.stage_id
      ORDER BY (i.outcome='PENDING') DESC,v.sequence,i.id DESC`);
  }

  async inspection(id: string, manager: EntityManager = this.dataSource.manager) {
    const [inspection] = await manager.query(`SELECT i.*,c.code,v.name,v.criteria,v.safety_critical,v.responsible_role_id,
      u.unit_code,u.order_id,u.item_id,COALESCE(i.vin,u.vin_number) AS vin,p.item_name,j.job_card_number,
      j.operation_name,s.stage_name,d.criterion_code AS reinspection_criterion,a.full_name AS inspector
      FROM quality_inspection i JOIN quality_checkpoint_version v USING(checkpoint_id,version)
      JOIN quality_checkpoint c ON c.id=i.checkpoint_id JOIN production_unit u ON u.production_unit_id=i.unit_id
      JOIN product_item p ON p.item_id=u.item_id JOIN job_card j ON j.job_card_id=i.job_card_id
      LEFT JOIN assembly_stage s ON s.stage_id=j.stage_id LEFT JOIN quality_rework r ON r.id=i.rework_id
      LEFT JOIN quality_defect d ON d.id=r.defect_id LEFT JOIN app_user a ON a.user_id=i.inspector_id WHERE i.id=$1`, [id]);
    if (!inspection) throw new NotFoundException('Inspection not found');
    return inspection;
  }

  private async lockUnit(manager: EntityManager, unitId: string) {
    await manager.query(`SELECT production_unit_id FROM production_unit WHERE production_unit_id=$1 FOR NO KEY UPDATE`, [unitId]);
  }

  private async hasActiveHold(manager: EntityManager, unitId: string): Promise<boolean> {
    const [row] = await manager.query(`SELECT EXISTS(SELECT 1 FROM quality_blockers($1) WHERE active_hold) AS held`, [unitId]);
    return row.held;
  }

  private async recordRelease(manager: EntityManager, unitId: string, actor: number, previouslyHeld: boolean) {
    if (previouslyHeld && !(await this.hasActiveHold(manager, unitId))) {
      await this.event(manager, unitId, 'QUALITY_HOLD_RELEASED', null, actor);
    }
  }

  private async assertInspector(manager: EntityManager, inspection: any, actor: QualityActor) {
    if (inspection.responsible_role_id && actor.roleName !== 'ADMIN' && !actor.permissions.includes('ALL_PERMISSIONS')) {
      const [user] = await manager.query(`SELECT role_id FROM app_user WHERE user_id=$1`, [actor.userId]);
      if (user?.role_id !== inspection.responsible_role_id) throw new ForbiddenException('This checkpoint requires its designated inspector role');
    }
  }

  async uploadEvidence(id: string, file: Express.Multer.File, actor: QualityActor) {
    const bytes = file?.buffer;
    if (!bytes?.length) throw new BadRequestException('Select a photo or PDF');
    const format = [
      { type: 'image/png', signature: '89504e470d0a1a0a' }, { type: 'image/jpeg', signature: 'ffd8ff' },
      { type: 'application/pdf', signature: '255044462d' },
    ].find(({ signature }) => bytes.subarray(0, 8).toString('hex').startsWith(signature));
    if (!format) throw new BadRequestException('Use a PNG, JPEG or PDF file');
    return this.dataSource.transaction(async (manager) => {
      const { unit_id } = await this.inspection(id, manager);
      await this.lockUnit(manager, unit_id);
      const inspection = await this.inspection(id, manager);
      await this.assertInspector(manager, inspection, actor);
      if (inspection.outcome !== 'PENDING') throw new ConflictException('Submitted inspections are immutable');
      const [count] = await manager.query(`SELECT count(*)::int AS count FROM quality_evidence WHERE inspection_id=$1`, [id]);
      if (count.count >= 20) throw new BadRequestException('The inspection already has 20 evidence files');
      const [evidence] = await manager.query(`INSERT INTO quality_evidence(inspection_id,filename,content_type,content,uploaded_by)
        VALUES ($1,$2,$3,$4,$5) RETURNING id,filename`, [id, file.originalname.slice(0, 250), format.type, bytes, actor.userId]);
      return { id: `file:${evidence.id}`, filename: evidence.filename };
    });
  }

  async downloadEvidence(id: string) {
    const [file] = await this.dataSource.query(`SELECT filename,content_type,content FROM quality_evidence WHERE id=$1`, [id]);
    if (!file) throw new NotFoundException('Evidence file not found');
    return file;
  }

  private async evaluate(manager: EntityManager, criterion: QualityCriterionDto, answer: QualityResponseDto, inspection: any) {
    const value = answer.value.trim();
    if (criterion.evidenceRequired && !answer.evidence?.some((entry) => entry.trim())) {
      throw new BadRequestException(`Evidence is required for ${criterion.code}`);
    }
    if (answer.notApplicable) {
      if (inspection.rework_id || !criterion.allowNotApplicable || !answer.notes?.trim()) {
        throw new BadRequestException(`Not applicable is unavailable for ${criterion.code} or requires a reason`);
      }
      return 'NOT_APPLICABLE';
    }
    if (!value) throw new BadRequestException(`Enter an answer for ${criterion.code}`);
    let passed: boolean;
    switch (criterion.responseType) {
      case 'PASS_FAIL':
      case 'YES_NO': {
        const choices = criterion.responseType === 'PASS_FAIL' ? ['PASS', 'FAIL'] : ['YES', 'NO'];
        if (!choices.includes(value)) throw new BadRequestException(`Choose a valid response for ${criterion.code}`);
        passed = value === (criterion.expected || choices[0]);
        break;
      }
      case 'NUMBER':
      case 'MEASUREMENT': {
        const numeric = Number(value);
        if (!Number.isFinite(numeric)) throw new BadRequestException(`Enter a numeric value for ${criterion.code}`);
        passed = numeric >= (criterion.minimum ?? -Infinity) && numeric <= (criterion.maximum ?? Infinity);
        break;
      }
      case 'DROPDOWN':
        if (!criterion.options?.includes(value)) throw new BadRequestException(`Choose a valid response for ${criterion.code}`);
        passed = value === criterion.expected;
        break;
      case 'SERIAL': {
        const [result] = await manager.query(`SELECT EXISTS (
          SELECT 1 FROM production_unit u WHERE u.production_unit_id=$1 AND upper(u.vin_number)=upper($2)
          UNION ALL SELECT 1 FROM ckd_skd_serial s WHERE upper(s.serial_number)=upper($2) AND (
            s.serial_id=(SELECT serial_id FROM production_unit WHERE production_unit_id=$1) OR EXISTS (
              SELECT 1 FROM job_card j WHERE j.production_unit_id=$1 AND j.installed_serial_ids ? s.serial_id::text
            ) OR EXISTS (SELECT 1 FROM material_consumption m WHERE m.unit_id=$1 AND m.serial_id=s.serial_id AND m.status='POSTED')
          )) AS matched`, [inspection.unit_id, value]);
        passed = result.matched;
        break;
      }
      case 'TEXT':
        passed = criterion.expected == null || value.toLowerCase() === criterion.expected.trim().toLowerCase();
        break;
    }
    return passed ? 'PASS' : 'FAIL';
  }

  async submit(id: string, dto: QualitySubmitDto, actor: QualityActor) {
    return this.dataSource.transaction(async (manager) => {
      const initial = await this.inspection(id, manager);
      await this.lockUnit(manager, initial.unit_id);
      const inspection = await this.inspection(id, manager);
      if (inspection.outcome !== 'PENDING') {
        const normalize = (responses: QualityResponseDto[]) => responses.map((answer) => ({
          code: answer.code, value: answer.value, notes: answer.notes ?? '', evidence: answer.evidence ?? [],
          notApplicable: Boolean(answer.notApplicable),
        })).sort((a, b) => a.code.localeCompare(b.code));
        if (inspection.inspector_id === actor.userId && JSON.stringify(normalize(dto.responses)) === JSON.stringify(normalize(inspection.responses)) &&
            (dto.remarks?.trim() || null) === inspection.remarks && JSON.stringify(dto.evidence || []) === JSON.stringify(inspection.evidence)) return inspection;
        throw new ConflictException('Submitted inspections are immutable');
      }
      await this.assertInspector(manager, inspection, actor);
      const previouslyHeld = await this.hasActiveHold(manager, inspection.unit_id);
      const files = [...new Set([...(dto.evidence || []), ...dto.responses.flatMap(({ evidence }) => evidence || [])]
        .filter((entry) => entry.startsWith('file:')).map((entry) => entry.slice(5)))];
      if (files.some((fileId) => !/^[1-9]\d{0,18}$/.test(fileId))) throw new BadRequestException('Invalid evidence file reference');
      if (files.length) {
        const linked = await manager.query(`SELECT id FROM quality_evidence WHERE inspection_id=$1 AND id=ANY($2::bigint[])`, [id, files]);
        if (linked.length !== files.length) throw new BadRequestException('Evidence files must belong to this inspection');
      }
      const criteria = (inspection.criteria as QualityCriterionDto[]).filter((criterion) =>
        !inspection.reinspection_criterion || criterion.code === inspection.reinspection_criterion);
      const byCode = new Map(dto.responses.map((answer) => [answer.code, answer]));
      if (byCode.size !== dto.responses.length || [...byCode.keys()].some((code) => !criteria.some((criterion) => criterion.code === code))) {
        throw new BadRequestException('Responses must refer to distinct criteria on this inspection');
      }
      const results = [];
      const failed: QualityCriterionDto[] = [];
      for (const criterion of criteria) {
        const answer = byCode.get(criterion.code);
        if (!answer && (criterion.mandatory || inspection.rework_id)) throw new BadRequestException(`Answer mandatory criterion ${criterion.code}`);
        if (!answer) continue;
        const result = await this.evaluate(manager, criterion, answer, inspection);
        results.push({ ...answer, result });
        if (result === 'FAIL') failed.push(criterion);
      }
      if (!results.length) throw new BadRequestException('Record at least one inspection result');
      const outcome = failed.length ? 'FAIL' : results.every(({ result }) => result === 'NOT_APPLICABLE') ? 'NOT_APPLICABLE' : 'PASS';
      await manager.query(`UPDATE quality_inspection SET outcome=$2,responses=$3,remarks=$4,evidence=$5,inspector_id=$6,
        inspected_at=now(),vin=$7 WHERE id=$1`, [id, outcome, JSON.stringify(results), dto.remarks?.trim() || null,
        JSON.stringify(dto.evidence || []), actor.userId, inspection.vin]);
      if (inspection.rework_id) {
        const [rework] = await manager.query(`SELECT defect_id FROM quality_rework WHERE id=$1`, [inspection.rework_id]);
        const status = outcome === 'PASS' ? 'VERIFIED' : 'OPEN';
        await manager.query(`UPDATE quality_defect SET status=$2 WHERE id=$1`, [rework.defect_id, status]);
        await manager.query(`UPDATE quality_corrective_action SET status=$2,updated_at=now(),updated_by=$3 WHERE defect_id=$1`,
          [rework.defect_id, status === 'VERIFIED' ? 'VERIFIED' : 'ASSIGNED', actor.userId]);
      } else {
        for (const criterion of failed) {
          const blocking = criterion.mandatory || ['CRITICAL', 'MAJOR'].includes(criterion.severity);
          const verify = blocking || Boolean(criterion.requiresVerification);
          const [defect] = await manager.query(`INSERT INTO quality_defect(inspection_id,criterion_code,category_code,severity,description,
            blocking,verification_required,identified_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
          [id, criterion.code, criterion.category, criterion.severity, byCode.get(criterion.code)?.notes?.trim() || criterion.description,
            blocking, verify, actor.userId]);
          await this.event(manager, inspection.unit_id, 'DEFECT_RECORDED', defect.id, actor.userId,
            { criterion: criterion.code, severity: criterion.severity, blocking });
          if (blocking && !previouslyHeld) await this.event(manager, inspection.unit_id, 'QUALITY_HOLD_APPLIED', defect.id, actor.userId,
            { reason: criterion.description });
        }
      }
      await this.event(manager, inspection.unit_id, 'INSPECTION_SUBMITTED', id, actor.userId, { outcome });
      await this.recordRelease(manager, inspection.unit_id, actor.userId, previouslyHeld);
      await this.completeIfClear(manager, inspection.unit_id, actor.userId);
      return this.inspection(id, manager);
    });
  }

  private async defect(manager: EntityManager, id: string) {
    const [defect] = await manager.query(`SELECT d.*,i.unit_id,i.job_card_id,i.checkpoint_id,i.version,v.criteria,v.safety_critical,
      j.order_id,j.template_id,j.stage_id,j.sequence_no FROM quality_defect d
      JOIN quality_inspection i ON i.id=d.inspection_id JOIN job_card j ON j.job_card_id=i.job_card_id
      JOIN quality_checkpoint_version v USING(checkpoint_id,version) WHERE d.id=$1`, [id]);
    if (!defect) throw new NotFoundException('Defect not found');
    return defect;
  }

  private async withDefect<T>(id: string, callback: (manager: EntityManager, defect: any) => Promise<T>) {
    return this.dataSource.transaction(async (manager) => {
      const { unit_id } = await this.defect(manager, id);
      await this.lockUnit(manager, unit_id);
      return callback(manager, await this.defect(manager, id));
    });
  }

  async assign(id: string, dto: QualityActionDto, actor: number) {
    if (!dto.instructions.trim()) throw new BadRequestException('Corrective instructions are required');
    return this.withDefect(id, async (manager, defect) => {
      if (!['OPEN','ASSIGNED'].includes(defect.status)) throw new ConflictException('The defect cannot be assigned in its current state');
      const [staff] = await manager.query(`SELECT EXISTS (SELECT 1 FROM app_user WHERE user_id=$1 AND is_active) AS employee,
        ($2::int IS NULL OR EXISTS (SELECT 1 FROM app_user WHERE user_id=$2 AND is_active)) AS supervisor,
        ($3::bigint IS NULL OR EXISTS (SELECT 1 FROM assembly_team t JOIN assembly_team_member m USING(team_id)
          WHERE t.team_id=$3 AND t.is_active AND m.user_id=$1 AND m.is_active)) AS team`,
        [dto.employeeId, dto.supervisorId ?? null, dto.teamId ?? null]);
      if (!staff.employee || !staff.supervisor || !staff.team) throw new BadRequestException('Select active staff and an active team membership');
      await manager.query(`INSERT INTO quality_corrective_action(defect_id,instructions,user_id,team_id,supervisor_id,due_date,priority,evidence,updated_by)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (defect_id) DO UPDATE SET instructions=excluded.instructions,user_id=excluded.user_id,
        team_id=excluded.team_id,supervisor_id=excluded.supervisor_id,due_date=excluded.due_date,priority=excluded.priority,
        evidence=excluded.evidence,status='ASSIGNED',updated_by=excluded.updated_by,updated_at=now()`,
        [id, dto.instructions.trim(), dto.employeeId, dto.teamId ?? null, dto.supervisorId ?? null, dto.dueDate,
          dto.priority, JSON.stringify(dto.evidence || []), actor]);
      await manager.query(`UPDATE quality_defect SET status='ASSIGNED' WHERE id=$1`, [id]);
      await this.event(manager, defect.unit_id, 'CORRECTIVE_ACTION_ASSIGNED', id, actor, dto);
      return { id };
    });
  }

  async actionStatus(id: string, dto: QualityActionStatusDto, actor: number) {
    if (!dto.remarks.trim()) throw new BadRequestException('A reason or completion remark is required');
    return this.withDefect(id, async (manager, defect) => {
      const [action] = await manager.query(`SELECT * FROM quality_corrective_action WHERE defect_id=$1`, [id]);
      const next: Record<string, string[]> = { ASSIGNED: ['IN_PROGRESS','ON_HOLD','CANCELLED'],
        IN_PROGRESS: ['ON_HOLD','COMPLETED','CANCELLED'], ON_HOLD: ['IN_PROGRESS','CANCELLED'] };
      if (!action || !['ASSIGNED','IN_REWORK'].includes(defect.status) || !next[action.status]?.includes(dto.status) ||
          (defect.status === 'IN_REWORK' && ['COMPLETED','CANCELLED'].includes(dto.status))) {
        throw new ConflictException('This corrective action transition is unavailable');
      }
      if (dto.status === 'COMPLETED' && defect.verification_required) {
        throw new BadRequestException('Create and complete a rework job card to trigger verification');
      }
      await manager.query(`UPDATE quality_corrective_action SET status=$2,remarks=$3,updated_at=now(),updated_by=$4 WHERE defect_id=$1`,
        [id, dto.status, dto.remarks.trim(), actor]);
      if (['COMPLETED','CANCELLED'].includes(dto.status)) {
        await manager.query(`UPDATE quality_defect SET status=$2 WHERE id=$1`, [id, dto.status === 'COMPLETED' ? 'CLOSED' : 'OPEN']);
      }
      await this.event(manager, defect.unit_id, 'CORRECTIVE_ACTION_STATUS_CHANGED', id, actor, dto);
      await this.completeIfClear(manager, defect.unit_id, actor);
      return { id };
    });
  }

  async createRework(id: string, dto: QualityReworkDto, actor: number) {
    if (!dto.instructions.trim()) throw new BadRequestException('Rework instructions are required');
    return this.withDefect(id, async (manager, defect) => {
      const [action] = await manager.query(`SELECT a.* FROM quality_corrective_action a JOIN app_user u ON u.user_id=a.user_id
        WHERE a.defect_id=$1 AND u.is_active AND a.status IN ('ASSIGNED','IN_PROGRESS')`, [id]);
      if (defect.status !== 'ASSIGNED' || !action) throw new ConflictException('Assign the defect to an active employee before creating rework');
      const [attempt] = await manager.query(`SELECT count(*)::int+1 AS number FROM quality_rework WHERE defect_id=$1`, [id]);
      const [card] = await manager.query(`WITH card_key AS (SELECT nextval(pg_get_serial_sequence('job_card','job_card_id')) AS id)
        INSERT INTO job_card(job_card_id,job_card_number,order_id,production_unit_id,template_id,operation_code,operation_name,
        sequence_no,status,is_mandatory,is_rework,stage_id,workstation_id,assigned_user_id,assigned_team_id,created_by)
        SELECT id,$1::text || id,$2,$3,$4,'QUALITY_REWORK',$5,$6,'ASSIGNED',false,true,$7,$8,$9,$10,$11
        FROM card_key RETURNING job_card_id,job_card_number`,
        [`QR-${id}-${attempt.number}-`, defect.order_id, defect.unit_id, defect.template_id, `Quality rework QD-${id}`,
          defect.sequence_no, defect.stage_id, dto.workstationId ?? null, action.user_id, action.team_id, actor]);
      const [rework] = await manager.query(`INSERT INTO quality_rework(defect_id,job_card_id,instructions,created_by) VALUES ($1,$2,$3,$4) RETURNING id`,
        [id, card.job_card_id, dto.instructions.trim(), actor]);
      await manager.query(`INSERT INTO job_card_assignment_history(job_card_id,assigned_user_id,assigned_team_id,workstation_id,reason,assigned_by)
        VALUES ($1,$2,$3,$4,$5,$6)`, [card.job_card_id, action.user_id, action.team_id, dto.workstationId ?? null, dto.instructions.trim(), actor]);
      await manager.query(`INSERT INTO job_card_status_history(job_card_id,to_status,reason,changed_by) VALUES ($1,'ASSIGNED',$2,$3)`,
        [card.job_card_id, dto.instructions.trim(), actor]);
      await manager.query(`UPDATE quality_defect SET status='IN_REWORK' WHERE id=$1`, [id]);
      await this.event(manager, defect.unit_id, 'REWORK_CREATED', id, actor, { reworkId: rework.id, ...dto, ...card });
      return { ...rework, ...card };
    });
  }

  async reworkCard(id: string, actor: QualityActor, supervisorOnly = false) {
    const [card] = await this.dataSource.query(`SELECT j.*,EXISTS(SELECT 1 FROM assembly_team_member m JOIN assembly_team t USING(team_id)
      WHERE m.team_id=j.assigned_team_id AND m.user_id=$2 AND m.is_active AND t.is_active) AS team_member
      FROM quality_rework r JOIN job_card j ON j.job_card_id=r.job_card_id WHERE r.id=$1`, [id, actor.userId]);
    if (!card) throw new NotFoundException('Rework job card not found');
    const supervisor = actor.roleName === 'ADMIN' || actor.permissions.some((key) => ['ALL_PERMISSIONS','QUALITY_REWORK'].includes(key));
    if (!supervisor && (supervisorOnly || (card.assigned_user_id !== actor.userId && !card.team_member))) {
      throw new ForbiddenException('This rework requires its assigned employee, team or an authorized supervisor');
    }
    return card;
  }

  async reworkIssue(id: string, issueLineId: string, actor: QualityActor) {
    const card = await this.reworkCard(id, actor);
    const [line] = await this.dataSource.query(`SELECT l.*,COALESCE(i.destination_warehouse_id,i.source_warehouse_id) AS warehouse_id
      FROM material_issue_line l JOIN material_issue i ON i.issue_id=l.issue_id
      WHERE l.issue_line_id=$1 AND i.order_id=$2 AND i.status='POSTED'`, [issueLineId, card.order_id]);
    if (!line) throw new BadRequestException('Select a posted WP3 issue line for the rework production order');
    return { orderId: card.order_id, unitId: card.production_unit_id, jobCardId: card.job_card_id, issueLineId,
      materialId: line.material_id, componentItemId: line.component_item_id, warehouseId: line.warehouse_id,
      batchId: line.batch_id, serialId: line.serial_id };
  }

  async reworkIssueLines(id: string, actor: QualityActor) {
    const card = await this.reworkCard(id, actor);
    return this.dataSource.query(`SELECT l.issue_line_id AS id,i.issue_number,p.item_name,
      l.issued_quantity-l.consumed_quantity-l.returned_quantity-l.damaged_quantity AS available
      FROM material_issue_line l JOIN material_issue i ON i.issue_id=l.issue_id JOIN product_item p ON p.item_id=l.component_item_id
      WHERE i.order_id=$1 AND i.status='POSTED' AND l.issued_quantity>l.consumed_quantity+l.returned_quantity+l.damaged_quantity
      ORDER BY i.issue_id DESC,l.issue_line_id`, [card.order_id]);
  }

  async disposition(id: string, dto: QualityReasonDto, actor: number) {
    return this.withDefect(id, async (manager, defect) => {
      const criterion = (defect.criteria as QualityCriterionDto[]).find(({ code }) => code === defect.criterion_code);
      if (!dto.reason.trim() || !dto.conditions?.trim()) throw new BadRequestException('Enter an approval reason and conditions');
      if (defect.safety_critical || defect.severity === 'CRITICAL' || !criterion?.allowDisposition) {
        throw new BadRequestException('This defect requires correction and cannot receive a disposition');
      }
      if (!['OPEN','ASSIGNED','AWAITING_REINSPECTION'].includes(defect.status)) throw new ConflictException('This defect cannot receive a disposition in its current state');
      const previouslyHeld = await this.hasActiveHold(manager, defect.unit_id);
      await manager.query(`UPDATE quality_defect SET status='WAIVED' WHERE id=$1`, [id]);
      await manager.query(`UPDATE quality_inspection i SET outcome='CONDITIONAL_PASS',remarks=$2,inspector_id=$3,inspected_at=now()
        FROM quality_rework r WHERE r.id=i.rework_id AND r.defect_id=$1 AND i.outcome='PENDING'`, [id, dto.reason.trim(), actor]);
      await manager.query(`UPDATE quality_corrective_action SET status='CANCELLED',remarks=$2,updated_at=now(),updated_by=$3 WHERE defect_id=$1`,
        [id, dto.reason.trim(), actor]);
      await this.event(manager, defect.unit_id, 'CONDITIONAL_DISPOSITION_APPROVED', id, actor, dto);
      await this.recordRelease(manager, defect.unit_id, actor, previouslyHeld);
      await this.completeIfClear(manager, defect.unit_id, actor);
      return { id, outcome: 'CONDITIONAL_PASS' };
    });
  }

  async reopen(id: string, dto: QualityReasonDto, actor: number) {
    if (!dto.reason.trim()) throw new BadRequestException('A reopening reason is required');
    return this.withDefect(id, async (manager, defect) => {
      if (!['VERIFIED','WAIVED','CLOSED'].includes(defect.status)) throw new ConflictException('Only resolved defects can be reopened');
      const [unit] = await manager.query(`SELECT u.status,u.vehicle_unit_id, EXISTS(SELECT 1 FROM production_receipt r
        WHERE r.chassis_number=u.vin_number) AS received FROM production_unit u WHERE u.production_unit_id=$1`, [defect.unit_id]);
      if (unit.status === 'CANCELLED' || unit.vehicle_unit_id || unit.received) throw new ConflictException('This unit has left the in-process quality workflow');
      await manager.query(`UPDATE quality_defect SET status='OPEN' WHERE id=$1`, [id]);
      if (defect.blocking && unit.status === 'COMPLETED') {
        await manager.query(`UPDATE production_unit SET status='IN_PRODUCTION',completed_at=NULL WHERE production_unit_id=$1`, [defect.unit_id]);
        await this.refreshOrder(manager, defect.order_id, actor);
      }
      await this.event(manager, defect.unit_id, 'DEFECT_REOPENED', id, actor, { ...dto, previousStatus: defect.status });
      if (defect.blocking) await this.event(manager, defect.unit_id, 'QUALITY_HOLD_APPLIED', id, actor, { reason: dto.reason });
      return { id };
    });
  }

  private async refreshOrder(manager: EntityManager, orderId: string, actor: number) {
    const [order] = await manager.query(`SELECT status,planned_quantity FROM production_order WHERE order_id=$1 FOR NO KEY UPDATE`, [orderId]);
    if (!['RELEASED','IN_PRODUCTION','COMPLETED'].includes(order.status)) return;
    const [count] = await manager.query(`SELECT count(*)::int AS completed FROM production_unit WHERE order_id=$1 AND status='COMPLETED'`, [orderId]);
    const next = count.completed >= order.planned_quantity ? 'COMPLETED' : 'IN_PRODUCTION';
    await manager.query(`UPDATE production_order SET completed_quantity=$2,status=$3::varchar,actual_completion_date=CASE WHEN $3::varchar='COMPLETED'
      THEN COALESCE(actual_completion_date,CURRENT_DATE) ELSE NULL END,updated_by=$4 WHERE order_id=$1`, [orderId, count.completed, next, actor]);
    if (order.status !== next) await manager.query(`INSERT INTO production_order_status_history(order_id,from_status,to_status,changed_by,reason)
      VALUES ($1,$2,$3,$4,'In-process quality review')`, [orderId, order.status, next, actor]);
  }

  async completeIfClear(manager: EntityManager, unitId: string, actor: number) {
    await this.lockUnit(manager, unitId);
    const [units] = await manager.query(`UPDATE production_unit u SET status='COMPLETED',completed_at=now()
      WHERE u.production_unit_id=$1 AND u.status NOT IN ('COMPLETED','CANCELLED')
        AND EXISTS (SELECT 1 FROM production_order o WHERE o.order_id=u.order_id AND o.status IN ('RELEASED','IN_PRODUCTION'))
        AND NOT EXISTS (SELECT 1 FROM job_card j WHERE j.production_unit_id=$1 AND j.is_mandatory AND j.status<>'COMPLETED')
        AND NOT EXISTS (SELECT 1 FROM quality_blockers($1)) RETURNING order_id`, [unitId]);
    if (units.length) await this.refreshOrder(manager, units[0].order_id, actor);
  }

  async defects(unitId?: string) {
    return this.dataSource.query(`SELECT d.*,i.unit_id,i.vin,u.unit_code,u.order_id,i.job_card_id,
      i.responses,i.evidence,j.operation_name,j.job_card_number,j.stage_id,p.item_name,c.name AS category_name,
      (NOT v.safety_critical AND d.severity<>'CRITICAL' AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(v.criteria) AS criterion
        WHERE criterion->>'code'=d.criterion_code AND criterion->>'allowDisposition'='true')) AS disposition_allowed,
      to_jsonb(a) AS action,assigned.full_name AS assignee
      FROM quality_defect d JOIN quality_inspection i ON i.id=d.inspection_id
      JOIN production_unit u ON u.production_unit_id=i.unit_id JOIN product_item p ON p.item_id=u.item_id
      JOIN job_card j ON j.job_card_id=i.job_card_id JOIN quality_category c ON c.code=d.category_code
      JOIN quality_checkpoint_version v ON (v.checkpoint_id,v.version)=(i.checkpoint_id,i.version)
      LEFT JOIN quality_corrective_action a ON a.defect_id=d.id LEFT JOIN app_user assigned ON assigned.user_id=a.user_id
      WHERE ($1::bigint IS NULL OR i.unit_id=$1) ORDER BY (d.status NOT IN ('VERIFIED','WAIVED','CLOSED')) DESC,d.id DESC`, [unitId ?? null]);
  }

  async history(vin: string) {
    const [unit] = await this.dataSource.query(`SELECT u.*,p.item_name,o.order_number,b.batch_code,s.serial_number FROM production_unit u JOIN product_item p USING(item_id)
      JOIN production_order o ON o.order_id=u.order_id LEFT JOIN ckd_skd_batch b ON b.batch_id=u.batch_id
      LEFT JOIN ckd_skd_serial s ON s.serial_id=u.serial_id WHERE upper(u.vin_number)=upper($1) OR upper(u.unit_code)=upper($1)
      ORDER BY (u.status='CANCELLED'),u.production_unit_id DESC LIMIT 1`, [vin.trim()]);
    if (!unit) throw new NotFoundException('Production VIN or unit not found');
    const id = unit.production_unit_id;
    const [inspections, defects, rework, events, blockers] = await Promise.all([
      this.dataSource.query(`SELECT i.*,v.name,v.criteria,c.code,a.full_name AS inspector FROM quality_inspection i
        JOIN quality_checkpoint c ON c.id=i.checkpoint_id JOIN quality_checkpoint_version v USING(checkpoint_id,version)
        LEFT JOIN app_user a ON a.user_id=i.inspector_id WHERE i.unit_id=$1 ORDER BY i.id`, [id]),
      this.defects(id),
      this.dataSource.query(`SELECT r.*,j.job_card_number,j.status,j.actual_start_at,j.actual_end_at,j.assigned_user_id,j.assigned_team_id,j.workstation_id,
        (SELECT COALESCE(jsonb_agg(to_jsonb(l)),'[]') FROM job_card_labour_entry l WHERE l.job_card_id=j.job_card_id) AS labour,
        (SELECT COALESCE(jsonb_agg(to_jsonb(s)),'[]') FROM job_card_work_session s WHERE s.job_card_id=j.job_card_id) AS sessions,
        (SELECT COALESCE(jsonb_agg(to_jsonb(m)),'[]') FROM material_consumption m WHERE m.job_card_id=j.job_card_id) AS consumption
        FROM quality_rework r JOIN job_card j ON j.job_card_id=r.job_card_id WHERE j.production_unit_id=$1 ORDER BY r.id`, [id]),
      this.dataSource.query(`SELECT e.*,a.full_name AS actor FROM quality_event e LEFT JOIN app_user a ON a.user_id=e.actor_id WHERE e.unit_id=$1 ORDER BY e.id`, [id]),
      this.dataSource.query(`SELECT DISTINCT reason FROM quality_blockers($1)`, [id]),
    ]);
    return { unit, inspections, defects, rework, events, blockers };
  }

  async dashboard() {
    const [outcomes, severity, holds, yieldRows, byModel, byStage, rework, byEmployee, reinspections] = await Promise.all([
      this.dataSource.query(`SELECT outcome,count(*)::int AS count FROM quality_inspection GROUP BY outcome ORDER BY outcome`),
      this.dataSource.query(`SELECT severity,count(*)::int AS count FROM quality_defect WHERE status NOT IN ('VERIFIED','WAIVED','CLOSED') GROUP BY severity ORDER BY severity`),
      this.dataSource.query(`SELECT u.unit_code,u.vin_number,array_agg(DISTINCT b.reason) AS reasons FROM production_unit u
        CROSS JOIN LATERAL quality_blockers(u.production_unit_id) b WHERE b.active_hold AND u.status<>'CANCELLED' GROUP BY u.production_unit_id ORDER BY u.unit_code`),
      this.dataSource.query(`WITH units AS (
        SELECT i.unit_id,bool_and(i.outcome IN ('PASS','NOT_APPLICABLE'))
          AND NOT EXISTS (SELECT 1 FROM quality_blockers(i.unit_id)) AS passed
        FROM quality_inspection i JOIN production_unit u ON u.production_unit_id=i.unit_id
        WHERE i.rework_id IS NULL AND u.status<>'CANCELLED' GROUP BY i.unit_id
        HAVING count(*) FILTER (WHERE i.outcome NOT IN ('PENDING','NOT_APPLICABLE')) > 0
      )
        SELECT count(*)::int AS inspected,count(*) FILTER (WHERE passed)::int AS first_pass,
        round(100.0*count(*) FILTER (WHERE passed)/NULLIF(count(*),0),2) AS percent FROM units`),
      this.dataSource.query(`SELECT p.item_name AS name,count(*)::int AS count,count(*) FILTER (WHERE i.outcome='FAIL')::int AS failed
        FROM quality_inspection i JOIN production_unit u ON u.production_unit_id=i.unit_id JOIN product_item p ON p.item_id=u.item_id GROUP BY p.item_name ORDER BY p.item_name`),
      this.dataSource.query(`SELECT COALESCE(s.stage_name,'Unassigned') AS name,count(*)::int AS count FROM quality_defect d
        JOIN quality_inspection i ON i.id=d.inspection_id JOIN job_card j ON j.job_card_id=i.job_card_id
        LEFT JOIN assembly_stage s ON s.stage_id=j.stage_id GROUP BY s.stage_name ORDER BY name`),
      this.dataSource.query(`SELECT r.id,r.defect_id,r.instructions,j.job_card_number,j.status,j.actual_start_at,j.actual_end_at,a.full_name AS assignee
        FROM quality_rework r JOIN job_card j ON j.job_card_id=r.job_card_id LEFT JOIN app_user a ON a.user_id=j.assigned_user_id ORDER BY r.id DESC`),
      this.dataSource.query(`SELECT a.full_name AS name,t.team_name,count(*)::int AS count FROM quality_corrective_action c
        JOIN app_user a ON a.user_id=c.user_id LEFT JOIN assembly_team t ON t.team_id=c.team_id GROUP BY a.full_name,t.team_name ORDER BY a.full_name`),
      this.dataSource.query(`SELECT outcome,count(*)::int AS count FROM quality_inspection WHERE rework_id IS NOT NULL GROUP BY outcome ORDER BY outcome`),
    ]);
    return { outcomes, severity, holds, firstPass: yieldRows[0], byModel, byStage, rework, byEmployee, reinspections };
  }
}
