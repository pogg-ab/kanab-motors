import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AssemblyStage } from '../entities/assembly-stage.entity';
import { AssemblyOperationTemplate } from '../entities/assembly-operation-template.entity';
import {
  AssemblyWorkstation,
  WorkstationStatus,
} from '../entities/assembly-workstation.entity';
import { AssemblyTeam } from '../entities/assembly-team.entity';
import { AssemblyTeamMember } from '../entities/assembly-team-member.entity';
import { JobCard, JobCardStatus } from '../entities/job-card.entity';
import { JobCardStatusHistory } from '../entities/job-card-status-history.entity';
import { JobCardAssignmentHistory } from '../entities/job-card-assignment-history.entity';
import {
  JobCardWorkSession,
  WorkSessionStatus,
} from '../entities/job-card-work-session.entity';
import {
  JobCardLabourEntry,
  LabourApprovalStatus,
} from '../entities/job-card-labour-entry.entity';
import { ProductionOrder, ProductionOrderStatus } from '../entities/production-order.entity';
import { ProductionUnit, ProductionUnitStatus } from '../entities/production-unit.entity';
import { MaterialConsumption } from '../entities/material-consumption.entity';
import { AuditService } from '../../audit/audit.service';

@Injectable()
export class AssemblyOperationsService {
  constructor(
    @InjectRepository(AssemblyStage) private readonly stageRepo: Repository<AssemblyStage>,
    @InjectRepository(AssemblyOperationTemplate)
    private readonly templateRepo: Repository<AssemblyOperationTemplate>,
    @InjectRepository(AssemblyWorkstation)
    private readonly workstationRepo: Repository<AssemblyWorkstation>,
    @InjectRepository(AssemblyTeam) private readonly teamRepo: Repository<AssemblyTeam>,
    @InjectRepository(AssemblyTeamMember)
    private readonly teamMemberRepo: Repository<AssemblyTeamMember>,
    @InjectRepository(JobCard) private readonly jobCardRepo: Repository<JobCard>,
    @InjectRepository(JobCardStatusHistory)
    private readonly jcStatusRepo: Repository<JobCardStatusHistory>,
    @InjectRepository(JobCardAssignmentHistory)
    private readonly jcAssignRepo: Repository<JobCardAssignmentHistory>,
    @InjectRepository(JobCardWorkSession)
    private readonly sessionRepo: Repository<JobCardWorkSession>,
    @InjectRepository(JobCardLabourEntry)
    private readonly labourRepo: Repository<JobCardLabourEntry>,
    @InjectRepository(ProductionOrder) private readonly orderRepo: Repository<ProductionOrder>,
    @InjectRepository(ProductionUnit) private readonly unitRepo: Repository<ProductionUnit>,
    @InjectRepository(MaterialConsumption)
    private readonly consumptionRepo: Repository<MaterialConsumption>,
    private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
  ) {}

  // =========================================================================
  // 2.1 Assembly Stages & Versioned Operation Templates
  // =========================================================================
  async listStages(itemId?: string) {
    const qb = this.stageRepo
      .createQueryBuilder('s')
      .leftJoinAndSelect('s.item', 'item')
      .orderBy('s.sequenceNo', 'ASC');
    if (itemId) {
      qb.where('(s.itemId = :itemId OR s.itemId IS NULL)', { itemId });
    }
    return qb.getMany();
  }

  async createStage(
    dto: {
      stageCode: string;
      stageName: string;
      sequenceNo: number;
      description?: string;
      itemId?: string;
      responsibleDepartment?: string;
    },
    userId: number,
  ) {
    const stage = this.stageRepo.create({
      stageCode: dto.stageCode.trim().toUpperCase(),
      stageName: dto.stageName.trim(),
      sequenceNo: Number(dto.sequenceNo),
      description: dto.description,
      itemId: dto.itemId || undefined,
      responsibleDepartment: dto.responsibleDepartment,
      createdBy: userId,
    });
    return this.stageRepo.save(stage);
  }

  async updateStage(stageId: string, dto: Partial<AssemblyStage>) {
    const stage = await this.stageRepo.findOne({ where: { stageId } });
    if (!stage) throw new NotFoundException(`Assembly stage #${stageId} not found`);
    await this.stageRepo.update({ stageId }, dto);
    return this.stageRepo.findOne({ where: { stageId }, relations: ['item'] });
  }

  async approveTemplate(templateId: string, userId: number) {
    const tpl = await this.templateRepo.findOne({ where: { templateId } });
    if (!tpl) throw new NotFoundException(`Operation template #${templateId} not found`);
    await this.templateRepo.update({ templateId }, { status: 'APPROVED' });
    await this.auditService.log({
      entityType: 'OPERATION_TEMPLATE',
      entityId: templateId,
      action: 'UPDATE',
      changedBy: userId,
      oldValue: { status: tpl.status },
      newValue: { status: 'APPROVED' },
    });
    return this.templateRepo.findOne({ where: { templateId }, relations: ['stage', 'item'] });
  }

  async cloneTemplateVersion(templateId: string, newVersion: string, userId: number) {
    const src = await this.templateRepo.findOne({ where: { templateId } });
    if (!src) throw new NotFoundException(`Operation template #${templateId} not found`);
    const cloned = this.templateRepo.create({
      itemId: src.itemId,
      stageId: src.stageId,
      operationCode: src.operationCode,
      operationName: src.operationName,
      sequenceNo: src.sequenceNo,
      description: src.description,
      expectedDurationMinutes: src.expectedDurationMinutes,
      responsibleDepartment: src.responsibleDepartment,
      workstation: src.workstation,
      productionLine: src.productionLine,
      requiredTools: src.requiredTools,
      isMandatory: src.isMandatory,
      isQualityCheckpoint: src.isQualityCheckpoint,
      trackingMode: src.trackingMode,
      version: newVersion.trim(),
      status: 'DRAFT',
      prerequisiteTemplateIds: src.prerequisiteTemplateIds || [],
      requiredSkills: src.requiredSkills || [],
      stageWeight: src.stageWeight,
      checklistItems: src.checklistItems || [],
      createdBy: userId,
    });
    return this.templateRepo.save(cloned);
  }

  async updateTemplate(templateId: string, dto: Partial<AssemblyOperationTemplate>) {
    const tpl = await this.templateRepo.findOne({ where: { templateId } });
    if (!tpl) throw new NotFoundException(`Operation template #${templateId} not found`);
    const usedInReleased = await this.dataSource.query(
      `
      SELECT jc.job_card_id
      FROM job_card jc
      JOIN production_order po ON po.order_id = jc.order_id
      WHERE jc.template_id = $1 AND po.status IN ('RELEASED', 'IN_PRODUCTION', 'COMPLETED')
      LIMIT 1
      `,
      [templateId],
    );
    if (usedInReleased.length > 0 && tpl.status === 'APPROVED') {
      throw new BadRequestException(
        `Template ${tpl.operationCode} v${tpl.version} is already used by released production orders. Clone a new version instead.`,
      );
    }
    await this.templateRepo.update({ templateId }, dto);
    return this.templateRepo.findOne({ where: { templateId }, relations: ['stage', 'item'] });
  }

  async getOperationSequence(itemId?: string) {
    const [stages, templates] = await Promise.all([
      this.listStages(itemId),
      this.templateRepo.find({
        where: itemId ? [{ itemId, isActive: true }, { itemId: undefined as any, isActive: true }] : { isActive: true },
        relations: ['stage', 'item'],
        order: { sequenceNo: 'ASC' },
      }),
    ]);
    return { stages, templates };
  }

  // =========================================================================
  // 2.2 Workstations & Assembly Teams
  // =========================================================================
  async listWorkstations(filters?: { status?: string; stageId?: string; productionLine?: string }) {
    const qb = this.workstationRepo
      .createQueryBuilder('w')
      .leftJoinAndSelect('w.stage', 'stage')
      .leftJoinAndSelect('w.supervisor', 'supervisor')
      .leftJoinAndSelect('w.warehouse', 'warehouse')
      .orderBy('w.workstationCode', 'ASC');
    if (filters?.status && filters.status !== 'ALL') {
      qb.andWhere('w.status = :status', { status: filters.status });
    }
    if (filters?.stageId) {
      qb.andWhere('w.stageId = :stageId', { stageId: filters.stageId });
    }
    if (filters?.productionLine) {
      qb.andWhere('w.productionLine ILIKE :line', { line: `%${filters.productionLine}%` });
    }
    return qb.getMany();
  }

  async createWorkstation(dto: Partial<AssemblyWorkstation>, userId: number) {
    const ws = this.workstationRepo.create({
      ...dto,
      workstationCode: dto.workstationCode!.trim().toUpperCase(),
      workstationName: dto.workstationName!.trim(),
      status: dto.status || WorkstationStatus.AVAILABLE,
      createdBy: userId,
    });
    return this.workstationRepo.save(ws);
  }

  async updateWorkstation(workstationId: string, dto: Partial<AssemblyWorkstation>) {
    const ws = await this.workstationRepo.findOne({ where: { workstationId } });
    if (!ws) throw new NotFoundException(`Workstation #${workstationId} not found`);
    await this.workstationRepo.update({ workstationId }, dto);
    return this.workstationRepo.findOne({
      where: { workstationId },
      relations: ['stage', 'supervisor', 'warehouse'],
    });
  }

  async getWorkstationWorkload(workstationId: string) {
    const ws = await this.workstationRepo.findOne({ where: { workstationId } });
    if (!ws) throw new NotFoundException(`Workstation #${workstationId} not found`);
    const cards = await this.jobCardRepo.find({
      where: [{ workstationId }, { workstation: ws.workstationCode }],
      relations: ['order', 'productionUnit', 'assignee', 'assignedTeam'],
      order: { plannedStartDate: 'ASC', sequenceNo: 'ASC' },
    });
    return { workstation: ws, jobCards: cards };
  }

  async listTeams() {
    return this.teamRepo.find({
      relations: ['supervisor', 'members', 'members.user'],
      order: { teamName: 'ASC' },
    });
  }

  async createTeam(
    dto: {
      teamCode: string;
      teamName: string;
      productionLine?: string;
      supervisorUserId?: number;
      members?: Array<{ userId: number; roleInTeam?: string; skills?: string[]; hourlyRate?: number }>;
    },
    userId: number,
  ) {
    const savedId = await this.dataSource.transaction(async (manager) => {
      const team = manager.create(AssemblyTeam, {
        teamCode: dto.teamCode.trim().toUpperCase(),
        teamName: dto.teamName.trim(),
        productionLine: dto.productionLine,
        supervisorUserId: dto.supervisorUserId,
        createdBy: userId,
      });
      const saved = await manager.save(team);
      for (const m of dto.members || []) {
        const mem = manager.create(AssemblyTeamMember, {
          teamId: saved.teamId,
          userId: Number(m.userId),
          roleInTeam: m.roleInTeam || 'TECHNICIAN',
          skills: m.skills || [],
          hourlyRate: Number(m.hourlyRate || 0),
        });
        await manager.save(mem);
      }
      return saved.teamId;
    });
    return this.teamRepo.findOne({
      where: { teamId: savedId },
      relations: ['supervisor', 'members', 'members.user'],
    });
  }

  async addTeamMember(
    teamId: string,
    dto: { userId: number; roleInTeam?: string; skills?: string[]; hourlyRate?: number },
  ) {
    const team = await this.teamRepo.findOne({ where: { teamId } });
    if (!team) throw new NotFoundException(`Assembly team #${teamId} not found`);
    const mem = this.teamMemberRepo.create({
      teamId,
      userId: Number(dto.userId),
      roleInTeam: dto.roleInTeam || 'TECHNICIAN',
      skills: dto.skills || [],
      hourlyRate: Number(dto.hourlyRate || 0),
    });
    return this.teamMemberRepo.save(mem);
  }

  // =========================================================================
  // 2.4 Assignment & Reassignment with Validation & History
  // =========================================================================
  async assignJobCardDetailed(
    jobCardId: string,
    dto: {
      assignedUserId?: number;
      assignedTeamId?: string;
      workstationId?: string;
      workstation?: string;
      reason?: string;
    },
    userId: number,
  ) {
    const jc = await this.jobCardRepo.findOne({ where: { jobCardId }, relations: ['template'] });
    if (!jc) throw new NotFoundException(`Job card #${jobCardId} not found`);
    if ([JobCardStatus.COMPLETED, JobCardStatus.CANCELLED].includes(jc.status)) {
      throw new BadRequestException(`Cannot reassign a ${jc.status} job card`);
    }

    if (dto.assignedUserId) {
      const userRows = await this.dataSource.query(
        `SELECT user_id, is_active FROM app_user WHERE user_id = $1 LIMIT 1`,
        [dto.assignedUserId],
      );
      if (!userRows[0] || userRows[0].is_active === false) {
        throw new BadRequestException(`Employee #${dto.assignedUserId} is inactive or does not exist`);
      }

      const requiredSkills = (jc.template?.requiredSkills || []).map((s) => s.trim().toLowerCase()).filter(Boolean);
      if (requiredSkills.length > 0) {
        const memberRows = await this.dataSource.query(
          `SELECT skills FROM assembly_team_member WHERE user_id = $1 AND is_active = TRUE`,
          [dto.assignedUserId],
        );
        if (memberRows.length > 0) {
          const empSkills = new Set<string>(
            memberRows.flatMap((r: any) => (Array.isArray(r.skills) ? r.skills : [])).map((s: string) => s.trim().toLowerCase()),
          );
          const missing = requiredSkills.filter((req) => !empSkills.has(req));
          if (missing.length > 0) {
            throw new BadRequestException(
              `Employee #${dto.assignedUserId} lacks required skill(s) for ${jc.operationCode}: ${missing.join(', ')}`,
            );
          }
        }
      }
    }

    if (dto.assignedTeamId) {
      const team = await this.teamRepo.findOne({ where: { teamId: dto.assignedTeamId } });
      if (!team || !team.isActive) {
        throw new BadRequestException(`Assembly team #${dto.assignedTeamId} is inactive or not found`);
      }
    }

    let wsName = dto.workstation ?? jc.workstation;
    if (dto.workstationId) {
      const ws = await this.workstationRepo.findOne({ where: { workstationId: dto.workstationId } });
      if (!ws) throw new NotFoundException(`Workstation #${dto.workstationId} not found`);
      if ([WorkstationStatus.INACTIVE, WorkstationStatus.MAINTENANCE].includes(ws.status)) {
        throw new BadRequestException(
          `Workstation ${ws.workstationCode} is ${ws.status} and cannot receive job card assignments`,
        );
      }
      wsName = ws.workstationCode;
    }

    const nextStatus =
      jc.status === JobCardStatus.PENDING || jc.status === JobCardStatus.RETURNED_FOR_CORRECTION
        ? JobCardStatus.ASSIGNED
        : jc.status;

    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        JobCard,
        { jobCardId },
        {
          assignedUserId: dto.assignedUserId ?? jc.assignedUserId,
          assignedTeamId: dto.assignedTeamId ?? jc.assignedTeamId,
          workstationId: dto.workstationId ?? jc.workstationId,
          workstation: wsName,
          status: nextStatus,
        },
      );

      const assignHist = manager.create(JobCardAssignmentHistory, {
        jobCardId,
        assignedUserId: dto.assignedUserId ?? jc.assignedUserId,
        assignedTeamId: dto.assignedTeamId ?? jc.assignedTeamId,
        workstationId: dto.workstationId ?? jc.workstationId,
        workstationName: wsName,
        reason: dto.reason || (jc.assignedUserId || jc.assignedTeamId ? 'Reassigned' : 'Initial assignment'),
        assignedBy: userId,
      });
      await manager.save(assignHist);

      if (nextStatus !== jc.status) {
        await manager.save(
          manager.create(JobCardStatusHistory, {
            jobCardId,
            fromStatus: jc.status,
            toStatus: nextStatus,
            reason: dto.reason || 'Assigned',
            changedBy: userId,
          }),
        );
      }
    });

    return this.getJobCardDetail(jobCardId);
  }

  async getJobCardDetail(jobCardId: string) {
    const jc = await this.jobCardRepo.findOne({
      where: { jobCardId },
      relations: ['order', 'productionUnit', 'template', 'stage', 'workstationEntity', 'assignee', 'assignedTeam'],
    });
    if (!jc) throw new NotFoundException(`Job card #${jobCardId} not found`);
    const [statusHistory, assignmentHistory, workSessions, labourEntries, materialConsumptions] = await Promise.all([
      this.jcStatusRepo.find({ where: { jobCardId }, relations: ['changer'], order: { changedAt: 'DESC' } }),
      this.jcAssignRepo.find({
        where: { jobCardId },
        relations: ['assignedUser', 'assignedTeam', 'workstation', 'assigner'],
        order: { assignedAt: 'DESC' },
      }),
      this.sessionRepo.find({ where: { jobCardId }, relations: ['user'], order: { startedAt: 'DESC' } }),
      this.labourRepo.find({ where: { jobCardId }, relations: ['user', 'approver'], order: { createdAt: 'DESC' } }),
      this.consumptionRepo.find({
        where: [{ jobCardId }, { orderId: jc.orderId }],
        relations: ['componentItem', 'serial'],
        order: { consumedAt: 'DESC' },
      }),
    ]);
    return { ...jc, statusHistory, assignmentHistory, workSessions, labourEntries, materialConsumptions };
  }

  // =========================================================================
  // 2.5, 2.6, 2.9 Lifecycle, Work Sessions & Completion Evidence
  // =========================================================================
  private async checkPrerequisitesCompleted(jc: JobCard) {
    const prereqIds = jc.prerequisiteJobCardIds || [];
    if (prereqIds.length > 0) {
      const open = await this.dataSource.query(
        `SELECT job_card_number, operation_code FROM job_card WHERE job_card_id = ANY($1::bigint[]) AND status <> 'COMPLETED'`,
        [prereqIds],
      );
      if (open.length > 0) {
        throw new BadRequestException(
          `Prerequisite operation(s) not completed: ${open.map((r: any) => `${r.job_card_number} (${r.operation_code})`).join(', ')}`,
        );
      }
    }
    if (jc.isQualityCheckpoint) {
      const openSeq = await this.dataSource.query(
        `
        SELECT operation_code
        FROM job_card
        WHERE order_id = $1
          AND COALESCE(production_unit_id, 0) = COALESCE($2, 0)
          AND sequence_no < $3
          AND is_mandatory = TRUE
          AND status <> 'COMPLETED'
        `,
        [jc.orderId, jc.productionUnitId || null, jc.sequenceNo],
      );
      if (openSeq.length > 0) {
        throw new BadRequestException(
          `Cannot complete quality checkpoint ${jc.operationCode} before prerequisite operation(s): ${openSeq.map((p: any) => p.operation_code).join(', ')}`,
        );
      }
    }
  }

  async transitionJobCard(
    jobCardId: string,
    dto: {
      status: JobCardStatus;
      reason?: string;
      completionComments?: string;
      issuesEncountered?: string;
      checklistResponses?: Array<{ code: string; label: string; checked: boolean; notes?: string }>;
      installedSerialIds?: string[];
      actualDurationMinutes?: number;
    },
    userId: number,
  ) {
    const jc = await this.jobCardRepo.findOne({
      where: { jobCardId },
      relations: ['order', 'template'],
    });
    if (!jc) throw new NotFoundException(`Job card #${jobCardId} not found`);

    const allowed: Record<string, string[]> = {
      [JobCardStatus.PENDING]: [JobCardStatus.ASSIGNED, JobCardStatus.IN_PROGRESS, JobCardStatus.CANCELLED],
      [JobCardStatus.ASSIGNED]: [JobCardStatus.IN_PROGRESS, JobCardStatus.ON_HOLD, JobCardStatus.CANCELLED],
      [JobCardStatus.IN_PROGRESS]: [JobCardStatus.ON_HOLD, JobCardStatus.COMPLETED],
      [JobCardStatus.ON_HOLD]: [JobCardStatus.IN_PROGRESS, JobCardStatus.CANCELLED],
      [JobCardStatus.COMPLETED]: [JobCardStatus.RETURNED_FOR_CORRECTION],
      [JobCardStatus.RETURNED_FOR_CORRECTION]: [JobCardStatus.ASSIGNED, JobCardStatus.IN_PROGRESS],
      [JobCardStatus.CANCELLED]: [],
    };
    if (!(allowed[jc.status] || []).includes(dto.status)) {
      throw new BadRequestException(`Invalid job card transition: ${jc.status} → ${dto.status}`);
    }

    if (dto.status === JobCardStatus.ON_HOLD && !dto.reason?.trim()) {
      throw new BadRequestException('A hold reason is required when placing a job card on hold');
    }
    if (dto.status === JobCardStatus.RETURNED_FOR_CORRECTION && !dto.reason?.trim()) {
      throw new BadRequestException('A correction reason is required when returning a job card for correction');
    }
    if (dto.status === JobCardStatus.IN_PROGRESS || dto.status === JobCardStatus.COMPLETED) {
      await this.checkPrerequisitesCompleted(jc);
    }

    if (dto.status === JobCardStatus.COMPLETED) {
      const requiredChecklist = (jc.template?.checklistItems || []).filter((c) => c.required !== false);
      if (requiredChecklist.length > 0) {
        const responses = dto.checklistResponses || jc.checklistResponses || [];
        const missing = requiredChecklist.filter(
          (req) => !responses.some((r) => r.code === req.code && r.checked),
        );
        if (missing.length > 0) {
          throw new BadRequestException(
            `Mandatory checklist item(s) not checked: ${missing.map((m) => m.label).join(', ')}`,
          );
        }
      }
    }

    // Prevent overlapping active work sessions for the same employee on IN_PROGRESS start
    if (dto.status === JobCardStatus.IN_PROGRESS) {
      const otherActive = await this.dataSource.query(
        `SELECT session_id, job_card_id FROM job_card_work_session WHERE user_id = $1 AND status = 'ACTIVE' AND job_card_id <> $2 LIMIT 1`,
        [userId, jobCardId],
      );
      if (otherActive.length > 0) {
        throw new BadRequestException(
          `Employee already has an active work session on job card #${otherActive[0].job_card_id}. Pause or complete it first.`,
        );
      }
    }

    await this.dataSource.transaction(async (manager) => {
      const updates: Partial<JobCard> = {
        status: dto.status,
        completionComments: dto.completionComments ?? jc.completionComments,
        issuesEncountered: dto.issuesEncountered ?? jc.issuesEncountered,
        checklistResponses: dto.checklistResponses ?? jc.checklistResponses,
        installedSerialIds: dto.installedSerialIds ?? jc.installedSerialIds,
      };

      if (dto.status === JobCardStatus.ON_HOLD) {
        updates.holdReason = dto.reason?.trim();
        const activeSession = await manager.findOne(JobCardWorkSession, {
          where: { jobCardId, status: WorkSessionStatus.ACTIVE },
        });
        if (activeSession) {
          const addedMin = Math.max(1, Math.round((Date.now() - new Date(activeSession.resumedAt || activeSession.startedAt).getTime()) / 60000));
          await manager.update(JobCardWorkSession, { sessionId: activeSession.sessionId }, {
            status: WorkSessionStatus.PAUSED,
            pausedAt: new Date(),
            activeMinutes: activeSession.activeMinutes + addedMin,
          });
        }
      }

      if (dto.status === JobCardStatus.RETURNED_FOR_CORRECTION) {
        updates.correctionReason = dto.reason?.trim();
      }

      if (dto.status === JobCardStatus.IN_PROGRESS) {
        if (!jc.actualStartAt) updates.actualStartAt = new Date();
        const paused = await manager.findOne(JobCardWorkSession, {
          where: { jobCardId, userId, status: WorkSessionStatus.PAUSED },
        });
        if (paused) {
          const holdAdd = paused.pausedAt ? Math.max(0, Math.round((Date.now() - new Date(paused.pausedAt).getTime()) / 60000)) : 0;
          await manager.update(JobCardWorkSession, { sessionId: paused.sessionId }, {
            status: WorkSessionStatus.ACTIVE,
            resumedAt: new Date(),
            holdMinutes: paused.holdMinutes + holdAdd,
          });
        } else {
          await manager.save(
            manager.create(JobCardWorkSession, {
              jobCardId,
              userId,
              startedAt: new Date(),
              status: WorkSessionStatus.ACTIVE,
            }),
          );
        }
      }

      if (dto.status === JobCardStatus.COMPLETED) {
        updates.actualEndAt = new Date();
        updates.completedBy = userId;
        const openSessions = await manager.find(JobCardWorkSession, {
          where: { jobCardId, status: WorkSessionStatus.ACTIVE },
        });
        let sessionTotalMin = 0;
        for (const s of openSessions) {
          const refTime = new Date(s.resumedAt || s.startedAt).getTime();
          const add = Math.max(1, Math.round((Date.now() - refTime) / 60000));
          sessionTotalMin += s.activeMinutes + add;
          await manager.update(JobCardWorkSession, { sessionId: s.sessionId }, {
            status: WorkSessionStatus.COMPLETED,
            endedAt: new Date(),
            activeMinutes: s.activeMinutes + add,
          });
        }
        updates.actualDurationMinutes =
          dto.actualDurationMinutes ??
          (sessionTotalMin > 0
            ? sessionTotalMin
            : jc.actualStartAt
              ? Math.max(1, Math.round((Date.now() - new Date(jc.actualStartAt).getTime()) / 60000))
              : 1);
      }

      await manager.update(JobCard, { jobCardId }, updates);
      await manager.save(
        manager.create(JobCardStatusHistory, {
          jobCardId,
          fromStatus: jc.status,
          toStatus: dto.status,
          reason: dto.reason || dto.completionComments,
          changedBy: userId,
        }),
      );
    });

    // Propagate order & unit lifecycle transitions
    if (dto.status === JobCardStatus.IN_PROGRESS && jc.order.status === ProductionOrderStatus.RELEASED) {
      await this.orderRepo.update(
        { orderId: jc.orderId },
        { status: ProductionOrderStatus.IN_PRODUCTION, actualStartDate: new Date().toISOString().slice(0, 10) },
      );
    }
    if (dto.status === JobCardStatus.COMPLETED && jc.productionUnitId) {
      const remaining = await this.dataSource.query(
        `SELECT COUNT(*) AS cnt FROM job_card WHERE production_unit_id = $1 AND is_mandatory = TRUE AND status <> 'COMPLETED'`,
        [jc.productionUnitId],
      );
      if (Number(remaining[0]?.cnt || 0) === 0) {
        await this.unitRepo.update(
          { productionUnitId: jc.productionUnitId },
          { status: ProductionUnitStatus.COMPLETED, completedAt: new Date() },
        );
        const completedCount = await this.unitRepo.count({
          where: { orderId: jc.orderId, status: ProductionUnitStatus.COMPLETED },
        });
        const allDone = completedCount >= jc.order.plannedQuantity;
        await this.orderRepo.update(
          { orderId: jc.orderId },
          {
            completedQuantity: completedCount,
            ...(allDone
              ? { status: ProductionOrderStatus.COMPLETED, actualCompletionDate: new Date().toISOString().slice(0, 10) }
              : {}),
          },
        );
      }
    }

    return this.getJobCardDetail(jobCardId);
  }

  async correctWorkSession(
    sessionId: string,
    dto: { startedAt: string; endedAt: string; activeMinutes: number; correctionReason: string },
    userId: number,
  ) {
    if (!dto.correctionReason?.trim()) {
      throw new BadRequestException('Correction reason is required');
    }
    const session = await this.sessionRepo.findOne({ where: { sessionId } });
    if (!session) throw new NotFoundException(`Work session #${sessionId} not found`);
    if (new Date(dto.endedAt) <= new Date(dto.startedAt)) {
      throw new BadRequestException('End time must be later than start time');
    }
    await this.sessionRepo.update(
      { sessionId },
      {
        startedAt: new Date(dto.startedAt),
        endedAt: new Date(dto.endedAt),
        activeMinutes: Number(dto.activeMinutes),
        isManualCorrection: true,
        correctionReason: dto.correctionReason.trim(),
        correctedBy: userId,
      },
    );
    return this.sessionRepo.findOne({ where: { sessionId }, relations: ['user'] });
  }

  // =========================================================================
  // 2.7 Labour-Hour Capture & Approval
  // =========================================================================
  async recordLabourEntry(
    jobCardId: string,
    dto: {
      userId: number;
      startTime: string;
      endTime: string;
      breakMinutes?: number;
      activityType?: string;
      remarks?: string;
    },
    createdBy: number,
  ) {
    const jc = await this.jobCardRepo.findOne({ where: { jobCardId } });
    if (!jc) throw new NotFoundException(`Job card #${jobCardId} not found`);

    const start = new Date(dto.startTime);
    const end = new Date(dto.endTime);
    if (end <= start) {
      throw new BadRequestException('Labour end time must be later than start time');
    }

    // Prevent overlapping labour entries for same employee
    const overlap = await this.dataSource.query(
      `
      SELECT labour_entry_id
      FROM job_card_labour_entry
      WHERE user_id = $1
        AND approval_status <> 'REJECTED'
        AND start_time < $3
        AND end_time > $2
      LIMIT 1
      `,
      [dto.userId, start, end],
    );
    if (overlap.length > 0) {
      throw new BadRequestException(`Employee #${dto.userId} already has an overlapping labour entry for that time window`);
    }

    const breakMin = Number(dto.breakMinutes || 0);
    const elapsedMin = Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000) - breakMin);
    const activeHours = Number((elapsedMin / 60).toFixed(2));

    const rateRows = await this.dataSource.query(
      `SELECT COALESCE(MAX(hourly_rate), 0) AS rate FROM assembly_team_member WHERE user_id = $1 AND is_active = TRUE`,
      [dto.userId],
    );
    const hourlyRate = Number(rateRows[0]?.rate || 0);
    const labourCost = Number((activeHours * hourlyRate).toFixed(2));

    const saved = await this.labourRepo.save(
      this.labourRepo.create({
        jobCardId,
        orderId: jc.orderId,
        productionUnitId: jc.productionUnitId,
        userId: Number(dto.userId),
        startTime: start,
        endTime: end,
        breakMinutes: breakMin,
        activeHours,
        activityType: dto.activityType || 'ASSEMBLY',
        hourlyRateSnapshot: hourlyRate,
        labourCost,
        approvalStatus: LabourApprovalStatus.PENDING,
        remarks: dto.remarks,
        createdBy,
      }),
    );

    const sumRows = await this.dataSource.query(
      `SELECT COALESCE(SUM(active_hours), 0) AS hrs FROM job_card_labour_entry WHERE job_card_id = $1 AND approval_status <> 'REJECTED'`,
      [jobCardId],
    );
    await this.jobCardRepo.update(
      { jobCardId },
      { totalLabourMinutes: Math.round(Number(sumRows[0]?.hrs || 0) * 60) },
    );

    return this.labourRepo.findOne({
      where: { labourEntryId: saved.labourEntryId },
      relations: ['user', 'jobCard'],
    });
  }

  async listLabourEntries(filters?: { orderId?: string; userId?: number; approvalStatus?: string }) {
    const qb = this.labourRepo
      .createQueryBuilder('le')
      .leftJoinAndSelect('le.user', 'user')
      .leftJoinAndSelect('le.jobCard', 'jobCard')
      .leftJoinAndSelect('le.order', 'order')
      .leftJoinAndSelect('le.productionUnit', 'unit')
      .leftJoinAndSelect('le.approver', 'approver')
      .orderBy('le.createdAt', 'DESC');
    if (filters?.orderId) qb.andWhere('le.orderId = :orderId', { orderId: filters.orderId });
    if (filters?.userId) qb.andWhere('le.userId = :userId', { userId: filters.userId });
    if (filters?.approvalStatus && filters.approvalStatus !== 'ALL') {
      qb.andWhere('le.approvalStatus = :st', { st: filters.approvalStatus });
    }
    return qb.getMany();
  }

  async approveLabourEntry(
    labourEntryId: string,
    dto: { approvalStatus: 'APPROVED' | 'REJECTED'; remarks?: string },
    approverId: number,
  ) {
    const entry = await this.labourRepo.findOne({ where: { labourEntryId } });
    if (!entry) throw new NotFoundException(`Labour entry #${labourEntryId} not found`);
    await this.labourRepo.update(
      { labourEntryId },
      {
        approvalStatus: dto.approvalStatus as LabourApprovalStatus,
        approvedBy: approverId,
        approvedAt: new Date(),
        remarks: dto.remarks ?? entry.remarks,
      },
    );
    return this.labourRepo.findOne({
      where: { labourEntryId },
      relations: ['user', 'approver', 'jobCard'],
    });
  }

  // =========================================================================
  // 2.8, 2.10, 2.11 Vehicle Stage Progress, Supervisor Dashboard & VIN History
  // =========================================================================
  async getUnitProgress(productionUnitId: string) {
    const unit = await this.unitRepo.findOne({
      where: { productionUnitId },
      relations: ['order', 'item', 'batch'],
    });
    if (!unit) throw new NotFoundException(`Production unit #${productionUnitId} not found`);

    const cards = await this.jobCardRepo.find({
      where: { productionUnitId },
      relations: ['stage', 'template', 'assignee', 'assignedTeam', 'workstationEntity'],
      order: { sequenceNo: 'ASC' },
    });

    const mandatoryCards = cards.filter((c) => c.isMandatory);
    const totalWeight = mandatoryCards.reduce((s, c) => s + Number(c.template?.stageWeight || 1), 0);
    const completedWeight = mandatoryCards
      .filter((c) => c.status === JobCardStatus.COMPLETED)
      .reduce((s, c) => s + Number(c.template?.stageWeight || 1), 0);
    const progressPercent =
      totalWeight > 0 ? Math.round((completedWeight / totalWeight) * 100) : 0;

    const currentCard =
      cards.find((c) => [JobCardStatus.IN_PROGRESS, JobCardStatus.ON_HOLD, JobCardStatus.RETURNED_FOR_CORRECTION].includes(c.status)) ||
      cards.find((c) => [JobCardStatus.ASSIGNED, JobCardStatus.PENDING].includes(c.status));
    const completedCards = cards.filter((c) => c.status === JobCardStatus.COMPLETED);
    const lastCompleted = completedCards[completedCards.length - 1] || null;

    return {
      productionUnitId: unit.productionUnitId,
      unitCode: unit.unitCode,
      vinNumber: unit.vinNumber,
      unitStatus: unit.status,
      orderNumber: unit.order?.orderNumber,
      itemCode: unit.item?.itemCode,
      itemName: unit.item?.itemName,
      progressPercent,
      completedOperations: completedCards.length,
      totalOperations: cards.length,
      currentStage: currentCard?.stage?.stageName || currentCard?.operationName || (progressPercent === 100 ? 'Completed' : 'Pending'),
      currentOperation: currentCard ? `${currentCard.operationCode} — ${currentCard.operationName}` : null,
      currentWorkstation: currentCard?.workstation || null,
      lastCompletedOperation: lastCompleted ? `${lastCompleted.operationCode} — ${lastCompleted.operationName}` : null,
      jobCards: cards,
    };
  }

  async getAllUnitsProgress(filters?: { orderId?: string; stageName?: string }) {
    const qb = this.unitRepo
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.order', 'order')
      .leftJoinAndSelect('u.item', 'item')
      .where('u.status <> :cancelled', { cancelled: ProductionUnitStatus.CANCELLED })
      .orderBy('u.createdAt', 'DESC');
    if (filters?.orderId) {
      qb.andWhere('u.orderId = :orderId', { orderId: filters.orderId });
    }
    const units = await qb.take(100).getMany();
    const results = [];
    for (const u of units) {
      const p = await this.getUnitProgress(u.productionUnitId);
      if (filters?.stageName && !p.currentStage.toLowerCase().includes(filters.stageName.toLowerCase())) {
        continue;
      }
      results.push(p);
    }
    return results;
  }

  async getSupervisorDashboard(filters?: {
    orderId?: string;
    status?: string;
    workstation?: string;
    assignedUserId?: number;
    assignedTeamId?: string;
    vinNumber?: string;
    itemId?: string;
    stageId?: string;
    plannedDate?: string;
  }) {
    const qb = this.jobCardRepo
      .createQueryBuilder('jc')
      .leftJoinAndSelect('jc.order', 'order')
      .leftJoinAndSelect('order.item', 'item')
      .leftJoinAndSelect('jc.productionUnit', 'unit')
      .leftJoinAndSelect('jc.stage', 'stage')
      .leftJoinAndSelect('jc.assignee', 'assignee')
      .leftJoinAndSelect('jc.assignedTeam', 'team')
      .where('jc.status <> :cancelled', { cancelled: JobCardStatus.CANCELLED })
      .orderBy('jc.plannedEndDate', 'ASC')
      .addOrderBy('jc.sequenceNo', 'ASC');

    if (filters?.orderId) qb.andWhere('jc.orderId = :oid', { oid: filters.orderId });
    if (filters?.status && filters.status !== 'ALL') qb.andWhere('jc.status = :st', { st: filters.status });
    if (filters?.workstation) qb.andWhere('jc.workstation ILIKE :ws', { ws: `%${filters.workstation}%` });
    if (filters?.assignedUserId) qb.andWhere('jc.assignedUserId = :uid', { uid: filters.assignedUserId });
    if (filters?.assignedTeamId) qb.andWhere('jc.assignedTeamId = :tid', { tid: filters.assignedTeamId });
    if (filters?.vinNumber) qb.andWhere('unit.vinNumber ILIKE :vin', { vin: `%${filters.vinNumber}%` });
    if (filters?.itemId) qb.andWhere('order.itemId = :itemId', { itemId: filters.itemId });
    if (filters?.stageId) qb.andWhere('jc.stageId = :stageId', { stageId: filters.stageId });
    if (filters?.plannedDate) {
      qb.andWhere('jc.plannedStartDate <= :pd AND jc.plannedEndDate >= :pd', { pd: filters.plannedDate });
    }

    const cards = await qb.getMany();
    const today = new Date().toISOString().slice(0, 10);
    const todayMs = new Date(today).getTime();
    const completedSet = new Set(cards.filter((c) => c.status === JobCardStatus.COMPLETED).map((c) => c.jobCardId));

    const enrichedCards = cards.map((c) => {
      const isOverdue =
        ![JobCardStatus.COMPLETED, JobCardStatus.CANCELLED].includes(c.status) &&
        Boolean(c.plannedEndDate && c.plannedEndDate < today);
      const delayDays = isOverdue && c.plannedEndDate
        ? Math.max(1, Math.round((todayMs - new Date(c.plannedEndDate).getTime()) / 86400000))
        : 0;
      const prereqs = c.prerequisiteJobCardIds || [];
      const waitingForPrereq =
        c.status !== JobCardStatus.COMPLETED &&
        prereqs.some((pid) => !completedSet.has(String(pid)));
      return { ...c, delayDays, waitingForPrereq };
    });

    const unassigned = enrichedCards.filter((c) => c.status === JobCardStatus.PENDING);
    const onHold = enrichedCards.filter((c) => c.status === JobCardStatus.ON_HOLD);
    const returnedForCorrection = enrichedCards.filter((c) => c.status === JobCardStatus.RETURNED_FOR_CORRECTION);
    const delayed = enrichedCards.filter((c) => c.delayDays > 0);
    const waitingPrereq = enrichedCards.filter((c) => c.waitingForPrereq);

    // Workstation & Employee workload summaries
    const wsMap = new Map<string, { workstation: string; active: number; completed: number; delayed: number }>();
    const empMap = new Map<string, { employee: string; active: number; completed: number }>();
    for (const c of enrichedCards) {
      const wsKey = c.workstation || 'Unassigned';
      const wsRow = wsMap.get(wsKey) || { workstation: wsKey, active: 0, completed: 0, delayed: 0 };
      if (c.status === JobCardStatus.COMPLETED) wsRow.completed += 1;
      else wsRow.active += 1;
      if (c.delayDays > 0) wsRow.delayed += 1;
      wsMap.set(wsKey, wsRow);

      const empKey = c.assignee?.fullName || c.assignedTeam?.teamName || 'Unassigned';
      const empRow = empMap.get(empKey) || { employee: empKey, active: 0, completed: 0 };
      if (c.status === JobCardStatus.COMPLETED) empRow.completed += 1;
      else empRow.active += 1;
      empMap.set(empKey, empRow);
    }

    return {
      summary: {
        totalActive: enrichedCards.filter((c) => c.status !== JobCardStatus.COMPLETED).length,
        unassigned: unassigned.length,
        inProgress: enrichedCards.filter((c) => c.status === JobCardStatus.IN_PROGRESS).length,
        onHold: onHold.length,
        returnedForCorrection: returnedForCorrection.length,
        delayed: delayed.length,
        waitingForPrereq: waitingPrereq.length,
        completed: enrichedCards.filter((c) => c.status === JobCardStatus.COMPLETED).length,
      },
      workstationSummary: Array.from(wsMap.values()),
      employeeWorkload: Array.from(empMap.values()),
      delayedJobCards: delayed,
      jobCards: enrichedCards,
    };
  }

  async getVinAssemblyHistory(productionUnitId: string) {
    const progress = await this.getUnitProgress(productionUnitId);
    const unit = await this.unitRepo.findOne({
      where: { productionUnitId },
      relations: ['order', 'item', 'batch', 'serial'],
    });
    const [labourEntries, consumptions] = await Promise.all([
      this.labourRepo.find({
        where: { productionUnitId },
        relations: ['user', 'jobCard'],
        order: { startTime: 'ASC' },
      }),
      this.consumptionRepo.find({
        where: { orderId: unit?.orderId },
        relations: ['componentItem', 'serial'],
        order: { consumedAt: 'DESC' },
      }),
    ]);

    return {
      unit,
      progress,
      labourEntries,
      totalLabourHours: Number(
        labourEntries
          .filter((l) => l.approvalStatus !== LabourApprovalStatus.REJECTED)
          .reduce((s, l) => s + Number(l.activeHours || 0), 0)
          .toFixed(2),
      ),
      materialConsumptions: consumptions,
    };
  }
}
