import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  ProductionPlan,
  ProductionPlanStatus,
  ProductionPriority,
} from '../entities/production-plan.entity';
import { ProductionPlanLine } from '../entities/production-plan-line.entity';
import { ProductionPlanRevision } from '../entities/production-plan-revision.entity';
import { ProductItem } from '../../products/entities/product-item.entity';
import { Bom } from '../../ckd-skd/entities/bom.entity';
import { Warehouse } from '../../lookups/entities/warehouse.entity';
import { AuditService } from '../../audit/audit.service';

export interface PlanLineInput {
  itemId: string;
  bomId: string;
  plannedQuantity: number;
  plannedStartDate: string;
  plannedCompletionDate: string;
  productionLine?: string;
  remarks?: string;
}

export interface CreateProductionPlanDto {
  planName: string;
  description?: string;
  planningPeriod: string;
  plannedStartDate: string;
  plannedCompletionDate: string;
  warehouseId: number;
  managerUserId?: number;
  priority?: ProductionPriority;
  remarks?: string;
  lines: PlanLineInput[];
}

@Injectable()
export class ProductionPlanningService {
  constructor(
    @InjectRepository(ProductionPlan) private readonly planRepo: Repository<ProductionPlan>,
    @InjectRepository(ProductionPlanLine) private readonly lineRepo: Repository<ProductionPlanLine>,
    @InjectRepository(ProductionPlanRevision) private readonly revRepo: Repository<ProductionPlanRevision>,
    @InjectRepository(ProductItem) private readonly productRepo: Repository<ProductItem>,
    @InjectRepository(Bom) private readonly bomRepo: Repository<Bom>,
    @InjectRepository(Warehouse) private readonly warehouseRepo: Repository<Warehouse>,
    private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
  ) {}

  async listPlans(filters?: { status?: string; warehouseId?: number; period?: string }) {
    const qb = this.planRepo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.warehouse', 'warehouse')
      .leftJoinAndSelect('p.manager', 'manager')
      .leftJoinAndSelect('p.creator', 'creator')
      .leftJoinAndSelect('p.approver', 'approver')
      .leftJoinAndSelect('p.lines', 'lines')
      .leftJoinAndSelect('lines.item', 'item')
      .leftJoinAndSelect('lines.bom', 'bom')
      .orderBy('p.createdAt', 'DESC');

    if (filters?.status && filters.status !== 'ALL') {
      qb.andWhere('p.status = :status', { status: filters.status });
    }
    if (filters?.warehouseId) {
      qb.andWhere('p.warehouseId = :wid', { wid: filters.warehouseId });
    }
    if (filters?.period) {
      qb.andWhere('p.planningPeriod ILIKE :period', { period: `%${filters.period}%` });
    }

    return qb.getMany();
  }

  async getPlanById(planId: string) {
    const plan = await this.planRepo.findOne({
      where: { planId },
      relations: [
        'warehouse',
        'manager',
        'creator',
        'approver',
        'submitter',
        'lines',
        'lines.item',
        'lines.bom',
        'revisions',
        'revisions.changer',
      ],
      order: { revisions: { revisionNumber: 'DESC' } },
    });
    if (!plan) throw new NotFoundException(`Production plan #${planId} not found`);
    return plan;
  }

  private async validatePlanLines(lines: PlanLineInput[]) {
    if (!lines || lines.length === 0) {
      throw new BadRequestException('Production plan must include at least one vehicle model line');
    }

    for (const l of lines) {
      if (Number(l.plannedQuantity) <= 0) {
        throw new BadRequestException('Planned production quantity must be greater than zero');
      }
      if (l.plannedCompletionDate < l.plannedStartDate) {
        throw new BadRequestException('Line planned completion date cannot precede planned start date');
      }
      const product = await this.productRepo.findOne({ where: { itemId: l.itemId } });
      if (!product) throw new NotFoundException(`Vehicle model #${l.itemId} not found`);
      if (!product.isActive) {
        throw new BadRequestException(`Vehicle model ${product.itemCode} is inactive`);
      }
      if (product.usageType === 'SALES_ONLY') {
        throw new BadRequestException(
          `Product ${product.itemCode} is configured as SALES_ONLY and cannot be scheduled for assembly`,
        );
      }

      const bom = await this.bomRepo.findOne({ where: { bomId: l.bomId } });
      if (!bom) throw new NotFoundException(`BOM #${l.bomId} not found`);
      if (String(bom.itemId) !== String(l.itemId)) {
        throw new BadRequestException(`BOM ${bom.bomCode} does not belong to vehicle model ${product.itemCode}`);
      }
      if (!['APPROVED', 'ACTIVE'].includes(bom.status)) {
        throw new BadRequestException(`BOM ${bom.bomCode} must be APPROVED to be used in a production plan`);
      }
    }
  }

  private async generatePlanNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const res = await this.dataSource.query(
      `SELECT COUNT(*) AS cnt FROM production_plan WHERE plan_number LIKE $1`,
      [`PP-${year}-%`],
    );
    const seq = Number(res[0]?.cnt || 0) + 1;
    return `PP-${year}-${String(seq).padStart(5, '0')}`;
  }

  async createPlan(dto: CreateProductionPlanDto, userId: number) {
    if (dto.plannedCompletionDate < dto.plannedStartDate) {
      throw new BadRequestException('Planned completion date cannot precede planned start date');
    }
    const warehouse = await this.warehouseRepo.findOne({ where: { warehouseId: dto.warehouseId } });
    if (!warehouse) throw new NotFoundException(`Warehouse #${dto.warehouseId} not found`);

    await this.validatePlanLines(dto.lines);
    const planNumber = await this.generatePlanNumber();

    const savedId = await this.dataSource.transaction(async (manager) => {
      const plan = manager.create(ProductionPlan, {
        planNumber,
        planName: dto.planName.trim(),
        description: dto.description,
        planningPeriod: dto.planningPeriod.trim(),
        plannedStartDate: dto.plannedStartDate,
        plannedCompletionDate: dto.plannedCompletionDate,
        warehouseId: dto.warehouseId,
        managerUserId: dto.managerUserId || userId,
        priority: dto.priority || ProductionPriority.NORMAL,
        status: ProductionPlanStatus.DRAFT,
        remarks: dto.remarks,
        revisionNumber: 1,
        createdBy: userId,
      });
      const savedPlan = await manager.save(plan);

      for (const l of dto.lines) {
        const line = manager.create(ProductionPlanLine, {
          planId: savedPlan.planId,
          itemId: l.itemId,
          bomId: l.bomId,
          plannedQuantity: Number(l.plannedQuantity),
          orderedQuantity: 0,
          plannedStartDate: l.plannedStartDate,
          plannedCompletionDate: l.plannedCompletionDate,
          productionLine: l.productionLine,
          remarks: l.remarks,
        });
        await manager.save(line);
      }

      return savedPlan.planId;
    });

    await this.auditService.log({
      entityType: 'PRODUCTION_PLAN',
      entityId: savedId,
      action: 'INSERT',
      changedBy: userId,
      newValue: { planNumber, planName: dto.planName, lines: dto.lines.length },
    });

    return this.getPlanById(savedId);
  }

  async updatePlan(
    planId: string,
    dto: Partial<CreateProductionPlanDto> & { changeSummary?: string },
    userId: number,
  ) {
    const existing = await this.getPlanById(planId);
    if ([ProductionPlanStatus.COMPLETED, ProductionPlanStatus.CANCELLED].includes(existing.status)) {
      throw new BadRequestException(`Cannot modify a ${existing.status} production plan`);
    }

    if (dto.lines) {
      await this.validatePlanLines(dto.lines);
    }

    const isApprovedOrActive = [
      ProductionPlanStatus.APPROVED,
      ProductionPlanStatus.IN_PROGRESS,
    ].includes(existing.status);

    const prevSnapshot = {
      planName: existing.planName,
      planningPeriod: existing.planningPeriod,
      plannedStartDate: existing.plannedStartDate,
      plannedCompletionDate: existing.plannedCompletionDate,
      warehouseId: existing.warehouseId,
      managerUserId: existing.managerUserId,
      priority: existing.priority,
      lines: existing.lines?.map((l) => ({
        itemId: l.itemId,
        bomId: l.bomId,
        plannedQuantity: Number(l.plannedQuantity),
        plannedStartDate: l.plannedStartDate,
        plannedCompletionDate: l.plannedCompletionDate,
      })),
    };

    const nextRev = isApprovedOrActive ? existing.revisionNumber + 1 : existing.revisionNumber;

    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        ProductionPlan,
        { planId },
        {
          planName: dto.planName?.trim() || existing.planName,
          description: dto.description !== undefined ? dto.description : existing.description,
          planningPeriod: dto.planningPeriod?.trim() || existing.planningPeriod,
          plannedStartDate: dto.plannedStartDate || existing.plannedStartDate,
          plannedCompletionDate: dto.plannedCompletionDate || existing.plannedCompletionDate,
          warehouseId: dto.warehouseId || existing.warehouseId,
          managerUserId: dto.managerUserId !== undefined ? dto.managerUserId : existing.managerUserId,
          priority: dto.priority || existing.priority,
          remarks: dto.remarks !== undefined ? dto.remarks : existing.remarks,
          revisionNumber: nextRev,
          updatedBy: userId,
        },
      );

      if (dto.lines) {
        // Only replace lines that haven't been ordered against, or validate orderedQuantity
        const existingOrdered = (existing.lines || []).reduce((s, l) => s + Number(l.orderedQuantity || 0), 0);
        if (existingOrdered > 0 && isApprovedOrActive) {
          throw new BadRequestException(
            'Cannot replace plan lines after Production Orders have already been generated from this plan',
          );
        }
        await manager.delete(ProductionPlanLine, { planId });
        for (const l of dto.lines) {
          const line = manager.create(ProductionPlanLine, {
            planId,
            itemId: l.itemId,
            bomId: l.bomId,
            plannedQuantity: Number(l.plannedQuantity),
            orderedQuantity: 0,
            plannedStartDate: l.plannedStartDate,
            plannedCompletionDate: l.plannedCompletionDate,
            productionLine: l.productionLine,
            remarks: l.remarks,
          });
          await manager.save(line);
        }
      }

      if (isApprovedOrActive) {
        const rev = manager.create(ProductionPlanRevision, {
          planId,
          revisionNumber: nextRev,
          changeSummary: dto.changeSummary?.trim() || 'Approved plan revised',
          previousSnapshot: prevSnapshot,
          newSnapshot: {
            planName: dto.planName || existing.planName,
            planningPeriod: dto.planningPeriod || existing.planningPeriod,
            plannedStartDate: dto.plannedStartDate || existing.plannedStartDate,
            plannedCompletionDate: dto.plannedCompletionDate || existing.plannedCompletionDate,
            warehouseId: dto.warehouseId || existing.warehouseId,
            managerUserId: dto.managerUserId !== undefined ? dto.managerUserId : existing.managerUserId,
            priority: dto.priority || existing.priority,
            lines: dto.lines || prevSnapshot.lines,
          },
          changedBy: userId,
        });
        await manager.save(rev);
      }
    });

    await this.auditService.log({
      entityType: 'PRODUCTION_PLAN',
      entityId: planId,
      action: 'UPDATE',
      changedBy: userId,
      oldValue: { revisionNumber: existing.revisionNumber },
      newValue: { revisionNumber: nextRev, changeSummary: dto.changeSummary },
    });

    return this.getPlanById(planId);
  }

  async submitPlan(planId: string, userId: number) {
    const plan = await this.getPlanById(planId);
    if (plan.status !== ProductionPlanStatus.DRAFT) {
      throw new BadRequestException(`Only DRAFT plans can be submitted (current: ${plan.status})`);
    }
    await this.planRepo.update(
      { planId },
      { status: ProductionPlanStatus.SUBMITTED, submittedBy: userId, submittedAt: new Date() },
    );
    return this.getPlanById(planId);
  }

  async approvePlan(planId: string, userId: number) {
    const plan = await this.getPlanById(planId);
    if (![ProductionPlanStatus.SUBMITTED, ProductionPlanStatus.DRAFT].includes(plan.status)) {
      throw new BadRequestException(`Cannot approve plan in status ${plan.status}`);
    }
    if (plan.submittedBy && plan.submittedBy === userId) {
      throw new ForbiddenException('Segregation of duties: submitter cannot approve their own production plan');
    }
    await this.planRepo.update(
      { planId },
      { status: ProductionPlanStatus.APPROVED, approvedBy: userId, approvedAt: new Date() },
    );
    await this.auditService.log({
      entityType: 'PRODUCTION_PLAN',
      entityId: planId,
      action: 'UPDATE',
      changedBy: userId,
      oldValue: { status: plan.status },
      newValue: { status: ProductionPlanStatus.APPROVED },
    });
    return this.getPlanById(planId);
  }

  async cancelPlan(planId: string, reason: string, userId: number) {
    if (!reason?.trim()) {
      throw new BadRequestException('Cancellation reason is required');
    }
    const plan = await this.getPlanById(planId);
    if ([ProductionPlanStatus.COMPLETED, ProductionPlanStatus.CANCELLED].includes(plan.status)) {
      throw new BadRequestException(`Plan is already ${plan.status}`);
    }

    const activeOrders = await this.dataSource.query(
      `SELECT order_number FROM production_order WHERE plan_id = $1 AND status <> 'CANCELLED' LIMIT 5`,
      [planId],
    );
    if (activeOrders.length > 0) {
      throw new BadRequestException(
        `Cannot cancel plan ${plan.planNumber} while active production order(s) exist: ${activeOrders
          .map((o: any) => o.order_number)
          .join(', ')}`,
      );
    }

    await this.planRepo.update(
      { planId },
      {
        status: ProductionPlanStatus.CANCELLED,
        cancelledBy: userId,
        cancelledAt: new Date(),
        cancellationReason: reason.trim(),
      },
    );

    await this.auditService.log({
      entityType: 'PRODUCTION_PLAN',
      entityId: planId,
      action: 'UPDATE',
      changedBy: userId,
      oldValue: { status: plan.status },
      newValue: { status: ProductionPlanStatus.CANCELLED, reason },
    });

    return this.getPlanById(planId);
  }

  async getCalendarTimeline(startDate?: string, endDate?: string) {
    const qb = this.lineRepo
      .createQueryBuilder('l')
      .innerJoinAndSelect('l.plan', 'p')
      .innerJoinAndSelect('l.item', 'item')
      .leftJoinAndSelect('l.bom', 'bom')
      .where('p.status <> :cancelled', { cancelled: ProductionPlanStatus.CANCELLED })
      .orderBy('l.plannedStartDate', 'ASC');

    if (startDate) {
      qb.andWhere('l.plannedCompletionDate >= :startDate', { startDate });
    }
    if (endDate) {
      qb.andWhere('l.plannedStartDate <= :endDate', { endDate });
    }

    const lines = await qb.getMany();
    return lines.map((l) => ({
      planLineId: l.planLineId,
      planId: l.planId,
      planNumber: l.plan.planNumber,
      planName: l.plan.planName,
      planStatus: l.plan.status,
      priority: l.plan.priority,
      itemId: l.itemId,
      itemCode: l.item.itemCode,
      itemName: l.item.itemName,
      bomCode: l.bom?.bomCode,
      bomVersion: l.bom?.version,
      plannedQuantity: Number(l.plannedQuantity),
      orderedQuantity: Number(l.orderedQuantity || 0),
      remainingQuantity: Math.max(0, Number(l.plannedQuantity) - Number(l.orderedQuantity || 0)),
      plannedStartDate: l.plannedStartDate,
      plannedCompletionDate: l.plannedCompletionDate,
      productionLine: l.productionLine,
    }));
  }
}
