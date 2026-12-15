import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ProductionOrder, ProductionOrderStatus } from '../entities/production-order.entity';
import { ProductionOrderStatusHistory } from '../entities/production-order-status-history.entity';
import {
  ProductionOrderException,
  ProductionOrderExceptionType,
} from '../entities/production-order-exception.entity';
import { ProductionPlan, ProductionPlanStatus } from '../entities/production-plan.entity';
import { ProductionPlanLine } from '../entities/production-plan-line.entity';
import { ProductionUnit, ProductionUnitStatus } from '../entities/production-unit.entity';
import { ProductionUnitVinHistory } from '../entities/production-unit-vin-history.entity';
import { AssemblyOperationTemplate } from '../entities/assembly-operation-template.entity';
import { JobCard, JobCardStatus } from '../entities/job-card.entity';
import { ProductionPriority } from '../entities/production-plan.entity';
import { ProductItem } from '../../products/entities/product-item.entity';
import { Bom } from '../../ckd-skd/entities/bom.entity';
import { CkdSkdSerial, SerialStatus, SerialType } from '../../ckd-skd/entities/ckd-skd-serial.entity';
import { BomManagementService } from './bom-management.service';
import { MaterialAvailabilityService } from './material-availability.service';
import { AuditService } from '../../audit/audit.service';

export interface CreateProductionOrderDto {
  planId?: string;
  planLineId?: string;
  itemId: string;
  bomId: string;
  plannedQuantity: number;
  plannedStartDate: string;
  plannedCompletionDate: string;
  warehouseId: number;
  productionLine?: string;
  priority?: ProductionPriority;
  managerUserId?: number;
  remarks?: string;
  isPlanException?: boolean;
  planExceptionReason?: string;
}

@Injectable()
export class ProductionOrderService {
  constructor(
    @InjectRepository(ProductionOrder) private readonly orderRepo: Repository<ProductionOrder>,
    @InjectRepository(ProductionOrderStatusHistory)
    private readonly historyRepo: Repository<ProductionOrderStatusHistory>,
    @InjectRepository(ProductionOrderException)
    private readonly exceptionRepo: Repository<ProductionOrderException>,
    @InjectRepository(ProductionPlan) private readonly planRepo: Repository<ProductionPlan>,
    @InjectRepository(ProductionPlanLine) private readonly planLineRepo: Repository<ProductionPlanLine>,
    @InjectRepository(ProductionUnit) private readonly unitRepo: Repository<ProductionUnit>,
    @InjectRepository(ProductionUnitVinHistory)
    private readonly vinHistoryRepo: Repository<ProductionUnitVinHistory>,
    @InjectRepository(AssemblyOperationTemplate)
    private readonly templateRepo: Repository<AssemblyOperationTemplate>,
    @InjectRepository(JobCard) private readonly jobCardRepo: Repository<JobCard>,
    @InjectRepository(ProductItem) private readonly productRepo: Repository<ProductItem>,
    @InjectRepository(Bom) private readonly bomRepo: Repository<Bom>,
    @InjectRepository(CkdSkdSerial) private readonly serialRepo: Repository<CkdSkdSerial>,
    private readonly bomService: BomManagementService,
    private readonly availabilityService: MaterialAvailabilityService,
    private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
  ) {}

  private async recordStatusHistory(
    orderId: string,
    fromStatus: string | undefined,
    toStatus: string,
    userId: number,
    reason?: string,
  ) {
    const entry = this.historyRepo.create({
      orderId,
      fromStatus,
      toStatus,
      reason,
      changedBy: userId,
    });
    await this.historyRepo.save(entry);
  }

  private async generateOrderNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const res = await this.dataSource.query(
      `SELECT COUNT(*) AS cnt FROM production_order WHERE order_number LIKE $1`,
      [`MO-${year}-%`],
    );
    const seq = Number(res[0]?.cnt || 0) + 1;
    return `MO-${year}-${String(seq).padStart(5, '0')}`;
  }

  async listOrders(filters?: {
    status?: string;
    itemId?: string;
    planId?: string;
    warehouseId?: number;
    managerUserId?: number;
    startDate?: string;
    endDate?: string;
  }) {
    const qb = this.orderRepo
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.item', 'item')
      .leftJoinAndSelect('o.bom', 'bom')
      .leftJoinAndSelect('o.plan', 'plan')
      .leftJoinAndSelect('o.warehouse', 'warehouse')
      .leftJoinAndSelect('o.manager', 'manager')
      .leftJoinAndSelect('o.creator', 'creator')
      .orderBy('o.createdAt', 'DESC');

    if (filters?.status && filters.status !== 'ALL') {
      qb.andWhere('o.status = :status', { status: filters.status });
    }
    if (filters?.itemId) {
      qb.andWhere('o.itemId = :itemId', { itemId: filters.itemId });
    }
    if (filters?.planId) {
      qb.andWhere('o.planId = :planId', { planId: filters.planId });
    }
    if (filters?.warehouseId) {
      qb.andWhere('o.warehouseId = :warehouseId', { warehouseId: filters.warehouseId });
    }
    if (filters?.managerUserId) {
      qb.andWhere('o.managerUserId = :managerUserId', { managerUserId: filters.managerUserId });
    }
    if (filters?.startDate) {
      qb.andWhere('o.plannedStartDate >= :startDate', { startDate: filters.startDate });
    }
    if (filters?.endDate) {
      qb.andWhere('o.plannedCompletionDate <= :endDate', { endDate: filters.endDate });
    }

    return qb.getMany();
  }

  async getOrderById(orderId: string) {
    const order = await this.orderRepo.findOne({
      where: { orderId },
      relations: [
        'item',
        'bom',
        'bom.lines',
        'bom.lines.componentItem',
        'plan',
        'planLine',
        'warehouse',
        'manager',
        'creator',
        'submitter',
        'approver',
        'materials',
        'materials.componentItem',
        'materials.uom',
        'reservations',
        'reservations.componentItem',
        'reservations.serial',
        'units',
        'units.serial',
        'jobCards',
        'jobCards.assignee',
        'jobCards.productionUnit',
        'statusHistory',
        'statusHistory.changer',
        'exceptions',
        'exceptions.componentItem',
        'exceptions.substituteItem',
      ],
      order: {
        statusHistory: { changedAt: 'DESC' },
        jobCards: { sequenceNo: 'ASC' },
      },
    });
    if (!order) throw new NotFoundException(`Production order #${orderId} not found`);
    return order;
  }

  async createOrder(
    dto: CreateProductionOrderDto,
    userId: number,
    userContext?: { roleName?: string; permissions?: string[] },
  ) {
    if (Number(dto.plannedQuantity) <= 0) {
      throw new BadRequestException('Production quantity must be greater than zero');
    }
    if (dto.plannedCompletionDate < dto.plannedStartDate) {
      throw new BadRequestException('Planned completion date cannot precede planned start date');
    }

    const product = await this.productRepo.findOne({ where: { itemId: dto.itemId } });
    if (!product) throw new NotFoundException(`Vehicle model #${dto.itemId} not found`);
    if (!product.isActive) {
      throw new BadRequestException(`Vehicle model ${product.itemCode} is inactive`);
    }

    const bom = await this.bomRepo.findOne({ where: { bomId: dto.bomId } });
    if (!bom) throw new NotFoundException(`BOM #${dto.bomId} not found`);
    if (String(bom.itemId) !== String(dto.itemId)) {
      throw new BadRequestException(`BOM ${bom.bomCode} does not match vehicle model ${product.itemCode}`);
    }
    if (!['APPROVED', 'ACTIVE'].includes(bom.status)) {
      throw new BadRequestException(`Selected BOM ${bom.bomCode} must be APPROVED`);
    }

    // Plan quantity enforcement
    if (dto.planLineId) {
      const line = await this.planLineRepo.findOne({
        where: { planLineId: dto.planLineId },
        relations: ['plan'],
      });
      if (!line) throw new NotFoundException(`Production plan line #${dto.planLineId} not found`);
      if (![ProductionPlanStatus.APPROVED, ProductionPlanStatus.IN_PROGRESS].includes(line.plan.status)) {
        throw new BadRequestException(
          `Production plan ${line.plan.planNumber} must be APPROVED before generating production orders`,
        );
      }

      const remaining = Math.max(0, Number(line.plannedQuantity) - Number(line.orderedQuantity || 0));
      if (Number(dto.plannedQuantity) > remaining) {
        if (!dto.isPlanException || !dto.planExceptionReason?.trim()) {
          throw new BadRequestException(
            `Order quantity (${dto.plannedQuantity}) exceeds remaining approved plan quantity (${remaining}). Provide an authorized exception reason to override.`,
          );
        }
        const perms = new Set(userContext?.permissions || []);
        const canOverride =
          userContext?.roleName === 'ADMIN' ||
          perms.has('ALL_PERMISSIONS') ||
          perms.has('PRODUCTION_ORDERS_APPROVE') ||
          perms.has('WAREHOUSES_MANAGE');
        if (!canOverride) {
          throw new ForbiddenException(
            'You do not have authority to override approved production plan quantities.',
          );
        }
      }
    }

    const orderNumber = await this.generateOrderNumber();

    const savedId = await this.dataSource.transaction(async (manager) => {
      const order = manager.create(ProductionOrder, {
        orderNumber,
        planId: dto.planId || undefined,
        planLineId: dto.planLineId || undefined,
        itemId: dto.itemId,
        bomId: dto.bomId,
        bomVersion: bom.version,
        plannedQuantity: Number(dto.plannedQuantity),
        plannedStartDate: dto.plannedStartDate,
        plannedCompletionDate: dto.plannedCompletionDate,
        warehouseId: dto.warehouseId,
        productionLine: dto.productionLine,
        priority: dto.priority || ProductionPriority.NORMAL,
        managerUserId: dto.managerUserId || userId,
        status: ProductionOrderStatus.PLANNED,
        isPlanException: Boolean(dto.isPlanException),
        planExceptionReason: dto.planExceptionReason,
        remarks: dto.remarks,
        createdBy: userId,
      });
      const saved = await manager.save(order);

      if (dto.planLineId) {
        await manager.query(
          `UPDATE production_plan_line SET ordered_quantity = ordered_quantity + $1 WHERE plan_line_id = $2`,
          [dto.plannedQuantity, dto.planLineId],
        );
        if (dto.planId) {
          await manager.update(
            ProductionPlan,
            { planId: dto.planId, status: ProductionPlanStatus.APPROVED },
            { status: ProductionPlanStatus.IN_PROGRESS },
          );
        }
      }

      return saved.orderId;
    });

    await this.recordStatusHistory(savedId, undefined, ProductionOrderStatus.PLANNED, userId, 'Order created');
    await this.bomService.explodeBomForOrder({
      orderId: savedId,
      bomId: dto.bomId,
      plannedQuantity: Number(dto.plannedQuantity),
      userId,
    });

    await this.auditService.log({
      entityType: 'PRODUCTION_ORDER',
      entityId: savedId,
      action: 'INSERT',
      changedBy: userId,
      newValue: { orderNumber, itemId: dto.itemId, bomId: dto.bomId, plannedQuantity: dto.plannedQuantity },
    });

    return this.getOrderById(savedId);
  }

  async createFromPlanLine(planLineId: string, quantity: number | undefined, userId: number) {
    const line = await this.planLineRepo.findOne({
      where: { planLineId },
      relations: ['plan', 'item', 'bom'],
    });
    if (!line) throw new NotFoundException(`Production plan line #${planLineId} not found`);

    const remaining = Math.max(0, Number(line.plannedQuantity) - Number(line.orderedQuantity || 0));
    const orderQty = quantity !== undefined ? Number(quantity) : remaining;
    if (orderQty <= 0) {
      throw new BadRequestException('No remaining quantity on this plan line to order');
    }

    return this.createOrder(
      {
        planId: line.planId,
        planLineId: line.planLineId,
        itemId: line.itemId,
        bomId: line.bomId,
        plannedQuantity: orderQty,
        plannedStartDate: line.plannedStartDate,
        plannedCompletionDate: line.plannedCompletionDate,
        warehouseId: line.plan.warehouseId,
        productionLine: line.productionLine,
        priority: line.plan.priority,
        managerUserId: line.plan.managerUserId,
        remarks: `Generated from plan ${line.plan.planNumber}`,
      },
      userId,
    );
  }

  /**
   * Controlled update before release; blocks structural changes after release unless amended.
   */
  async updateOrder(
    orderId: string,
    dto: Partial<CreateProductionOrderDto> & { amendmentReason?: string },
    userId: number,
  ) {
    const order = await this.getOrderById(orderId);
    const postRelease = [
      ProductionOrderStatus.RELEASED,
      ProductionOrderStatus.IN_PRODUCTION,
      ProductionOrderStatus.COMPLETED,
      ProductionOrderStatus.CANCELLED,
    ].includes(order.status);

    if (postRelease) {
      throw new ForbiddenException(
        `Order ${order.orderNumber} is ${order.status}. Structural changes to vehicle model, BOM, or quantity are blocked after release; cancel and recreate or record an authorized amendment.`,
      );
    }

    const qtyChanged = dto.plannedQuantity !== undefined && Number(dto.plannedQuantity) !== order.plannedQuantity;
    const bomChanged = dto.bomId !== undefined && String(dto.bomId) !== String(order.bomId);

    let newBomVersion = order.bomVersion;
    if (bomChanged) {
      const bom = await this.bomRepo.findOne({ where: { bomId: dto.bomId } });
      if (!bom || !['APPROVED', 'ACTIVE'].includes(bom.status)) {
        throw new BadRequestException('New BOM must exist and be APPROVED');
      }
      newBomVersion = bom.version;
    }

    await this.orderRepo.update(
      { orderId },
      {
        bomId: dto.bomId || order.bomId,
        bomVersion: newBomVersion,
        plannedQuantity: dto.plannedQuantity ? Number(dto.plannedQuantity) : order.plannedQuantity,
        plannedStartDate: dto.plannedStartDate || order.plannedStartDate,
        plannedCompletionDate: dto.plannedCompletionDate || order.plannedCompletionDate,
        warehouseId: dto.warehouseId || order.warehouseId,
        productionLine: dto.productionLine !== undefined ? dto.productionLine : order.productionLine,
        priority: dto.priority || order.priority,
        remarks: dto.remarks !== undefined ? dto.remarks : order.remarks,
        updatedBy: userId,
      },
    );

    if (qtyChanged || bomChanged) {
      await this.bomService.explodeBomForOrder({
        orderId,
        bomId: dto.bomId || order.bomId,
        plannedQuantity: dto.plannedQuantity ? Number(dto.plannedQuantity) : order.plannedQuantity,
        userId,
      });
    }

    return this.getOrderById(orderId);
  }

  // =========================================================================
  // 2.6 Production Order Approval Workflow
  // =========================================================================
  async submitOrderForApproval(orderId: string, userId: number) {
    const order = await this.getOrderById(orderId);
    if (![ProductionOrderStatus.DRAFT, ProductionOrderStatus.PLANNED].includes(order.status)) {
      throw new BadRequestException(`Cannot submit order in status ${order.status}`);
    }

    await this.orderRepo.update(
      { orderId },
      {
        status: ProductionOrderStatus.SUBMITTED_FOR_APPROVAL,
        submittedBy: userId,
        submittedAt: new Date(),
        updatedBy: userId,
      },
    );

    await this.recordStatusHistory(
      orderId,
      order.status,
      ProductionOrderStatus.SUBMITTED_FOR_APPROVAL,
      userId,
      'Submitted for approval',
    );
    return this.getOrderById(orderId);
  }

  async approveOrder(orderId: string, comments: string | undefined, userId: number) {
    const order = await this.getOrderById(orderId);
    if (order.status !== ProductionOrderStatus.SUBMITTED_FOR_APPROVAL) {
      throw new BadRequestException(`Only SUBMITTED_FOR_APPROVAL orders can be approved (current: ${order.status})`);
    }
    if (order.submittedBy && order.submittedBy === userId) {
      throw new ForbiddenException('Segregation of duties: submitter cannot approve their own production order');
    }

    await this.orderRepo.update(
      { orderId },
      {
        status: ProductionOrderStatus.APPROVED,
        approvedBy: userId,
        approvedAt: new Date(),
        approvalComments: comments,
        updatedBy: userId,
      },
    );

    await this.recordStatusHistory(
      orderId,
      order.status,
      ProductionOrderStatus.APPROVED,
      userId,
      comments || 'Approved',
    );
    return this.getOrderById(orderId);
  }

  async rejectOrder(orderId: string, reason: string, userId: number) {
    if (!reason?.trim()) throw new BadRequestException('Rejection reason is required');
    const order = await this.getOrderById(orderId);
    if (order.status !== ProductionOrderStatus.SUBMITTED_FOR_APPROVAL) {
      throw new BadRequestException(`Only SUBMITTED_FOR_APPROVAL orders can be rejected`);
    }

    await this.orderRepo.update(
      { orderId },
      {
        status: ProductionOrderStatus.PLANNED,
        rejectedBy: userId,
        rejectedAt: new Date(),
        rejectionReason: reason.trim(),
        updatedBy: userId,
      },
    );

    await this.recordStatusHistory(
      orderId,
      order.status,
      ProductionOrderStatus.PLANNED,
      userId,
      `Rejected: ${reason.trim()}`,
    );
    return this.getOrderById(orderId);
  }

  // =========================================================================
  // 2.7 Exceptions & Production Release & Cancellation
  // =========================================================================
  async recordException(
    orderId: string,
    dto: {
      exceptionType: ProductionOrderExceptionType;
      componentItemId?: string;
      substituteItemId?: string;
      reason: string;
    },
    userId: number,
  ) {
    if (!dto.reason?.trim()) throw new BadRequestException('Exception reason is required');
    const order = await this.getOrderById(orderId);
    const exc = this.exceptionRepo.create({
      orderId: order.orderId,
      exceptionType: dto.exceptionType,
      componentItemId: dto.componentItemId || undefined,
      substituteItemId: dto.substituteItemId || undefined,
      reason: dto.reason.trim(),
      createdBy: userId,
    });
    await this.exceptionRepo.save(exc);
    return this.getOrderById(orderId);
  }

  async approveException(exceptionId: string, userId: number) {
    const exc = await this.exceptionRepo.findOne({ where: { exceptionId } });
    if (!exc) throw new NotFoundException(`Exception #${exceptionId} not found`);
    if (exc.approvedBy) {
      throw new BadRequestException('Exception has already been approved');
    }
    if (exc.createdBy === userId) {
      throw new ForbiddenException(
        'Segregation of duties: the user who recorded an exception cannot approve it',
      );
    }
    await this.exceptionRepo.update(
      { exceptionId },
      { approvedBy: userId, approvedAt: new Date() },
    );
    return this.getOrderById(exc.orderId);
  }

  async releaseOrder(orderId: string, userId: number) {
    const order = await this.getOrderById(orderId);
    if (
      ![
        ProductionOrderStatus.APPROVED,
        ProductionOrderStatus.MATERIALS_RESERVED,
      ].includes(order.status)
    ) {
      throw new BadRequestException(
        `Order must be APPROVED or MATERIALS_RESERVED before release (current: ${order.status})`,
      );
    }
    if (!order.approvedBy) {
      throw new BadRequestException('Production order must have an approval record before release');
    }

    // Check mandatory materials are reserved unless an authorized PARTIAL_RELEASE / MATERIAL_SUBSTITUTION exception exists
    const availability = await this.availabilityService.analyzeOrderAvailability(orderId);
    const unreservedMandatory = availability.components.filter(
      (c) => !c.isOptional && c.alreadyReservedForThisOrder < c.requiredQuantity,
    );
    const hasReleaseException = (order.exceptions || []).some(
      (e) =>
        Boolean(e.approvedBy) &&
        [
          ProductionOrderExceptionType.PARTIAL_RELEASE,
          ProductionOrderExceptionType.MATERIAL_SUBSTITUTION,
        ].includes(e.exceptionType),
    );

    if (unreservedMandatory.length > 0 && !hasReleaseException) {
      throw new BadRequestException(
        `Mandatory materials are not fully reserved (${unreservedMandatory
          .map((c) => c.componentCode)
          .join(', ')}). Reserve materials or record an authorized partial release exception first.`,
      );
    }

    // Generate production units if not already generated
    await this.generateProductionUnits(orderId);
    // Generate job cards idempotently
    await this.generateJobCardsForOrder(orderId, userId);

    await this.orderRepo.update(
      { orderId },
      {
        status: ProductionOrderStatus.RELEASED,
        releasedQuantity: order.plannedQuantity,
        releasedBy: userId,
        releasedAt: new Date(),
        updatedBy: userId,
      },
    );

    await this.recordStatusHistory(
      orderId,
      order.status,
      ProductionOrderStatus.RELEASED,
      userId,
      'Production order released to assembly',
    );
    return this.getOrderById(orderId);
  }

  async cancelOrder(orderId: string, reason: string, userId: number) {
    if (!reason?.trim()) throw new BadRequestException('Cancellation reason is required');
    const order = await this.getOrderById(orderId);
    if ([ProductionOrderStatus.COMPLETED, ProductionOrderStatus.CANCELLED].includes(order.status)) {
      throw new BadRequestException(`Order is already ${order.status}`);
    }
    if (order.completedQuantity > 0) {
      throw new BadRequestException(
        'Cannot cancel an order that already has completed units; use partial completion closure instead',
      );
    }

    await this.availabilityService.releaseOrderReservations(orderId, `Order cancelled: ${reason}`, userId);

    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        ProductionOrder,
        { orderId },
        {
          status: ProductionOrderStatus.CANCELLED,
          cancelledQuantity: order.plannedQuantity,
          cancelledBy: userId,
          cancelledAt: new Date(),
          cancellationReason: reason.trim(),
          updatedBy: userId,
        },
      );
      await manager.update(
        ProductionUnit,
        { orderId },
        { status: ProductionUnitStatus.CANCELLED },
      );
      await manager.update(
        JobCard,
        { orderId },
        { status: JobCardStatus.CANCELLED },
      );
    });

    await this.recordStatusHistory(
      orderId,
      order.status,
      ProductionOrderStatus.CANCELLED,
      userId,
      reason.trim(),
    );
    return this.getOrderById(orderId);
  }

  // =========================================================================
  // 2.8 Production Units & VIN/Chassis Assignment
  // =========================================================================
  async generateProductionUnits(orderId: string) {
    const order = await this.orderRepo.findOne({ where: { orderId } });
    if (!order) throw new NotFoundException(`Production order #${orderId} not found`);

    const existing = await this.unitRepo.find({ where: { orderId } });
    if (existing.length >= order.plannedQuantity) {
      return existing;
    }

    const toCreate = order.plannedQuantity - existing.length;
    const startIdx = existing.length + 1;

    for (let i = 0; i < toCreate; i++) {
      const unitCode = `PU-${order.orderNumber}-${String(startIdx + i).padStart(3, '0')}`;
      const unit = this.unitRepo.create({
        unitCode,
        orderId: order.orderId,
        itemId: order.itemId,
        status: ProductionUnitStatus.PENDING_VIN,
      });
      await this.unitRepo.save(unit);
    }

    return this.unitRepo.find({ where: { orderId }, order: { unitCode: 'ASC' } });
  }

  async assignVinToUnit(
    productionUnitId: string,
    dto: { vinNumber?: string; serialId?: string; reason?: string },
    userId: number,
  ) {
    const unit = await this.unitRepo.findOne({
      where: { productionUnitId },
      relations: ['order'],
    });
    if (!unit) throw new NotFoundException(`Production unit #${productionUnitId} not found`);

    let targetVin = dto.vinNumber?.trim().toUpperCase();
    let linkedSerial: CkdSkdSerial | null = null;

    if (dto.serialId) {
      linkedSerial = await this.serialRepo.findOne({ where: { serialId: dto.serialId } });
      if (!linkedSerial) throw new NotFoundException(`Import serial #${dto.serialId} not found`);
      if (linkedSerial.serialType !== SerialType.VIN) {
        throw new BadRequestException(`Serial ${linkedSerial.serialNumber} is of type ${linkedSerial.serialType}, not VIN`);
      }
      if (![SerialStatus.RECEIVED, SerialStatus.AVAILABLE].includes(linkedSerial.serialStatus)) {
        throw new BadRequestException(
          `Serial ${linkedSerial.serialNumber} is in status ${linkedSerial.serialStatus} and cannot be assigned`,
        );
      }
      targetVin = linkedSerial.serialNumber.trim().toUpperCase();
    }

    if (!targetVin || targetVin.length < 6 || !/^[A-Z0-9-]+$/.test(targetVin)) {
      throw new BadRequestException('Invalid VIN/chassis format (alphanumeric/dash, minimum 6 characters)');
    }

    // Global uniqueness check across production_unit, vehicle_unit, and ckd_skd_serial (excluding the selected serial)
    const dupProd = await this.dataSource.query(
      `SELECT production_unit_id FROM production_unit WHERE LOWER(BTRIM(vin_number)) = LOWER($1) AND production_unit_id <> $2 AND status <> 'CANCELLED' LIMIT 1`,
      [targetVin, productionUnitId],
    );
    if (dupProd.length > 0) {
      throw new BadRequestException(`VIN/Chassis ${targetVin} is already assigned to another active production unit`);
    }

    const dupVeh = await this.dataSource.query(
      `SELECT vehicle_unit_id FROM vehicle_unit WHERE LOWER(BTRIM(chassis_number)) = LOWER($1) LIMIT 1`,
      [targetVin],
    );
    if (dupVeh.length > 0) {
      throw new BadRequestException(`VIN/Chassis ${targetVin} already exists on a finished/sold vehicle unit`);
    }

    if (!linkedSerial) {
      const existingImportSerial = await this.dataSource.query(
        `SELECT serial_id, serial_status FROM ckd_skd_serial WHERE serial_type = 'VIN' AND LOWER(BTRIM(serial_number)) = LOWER($1) LIMIT 1`,
        [targetVin],
      );
      if (existingImportSerial.length > 0) {
        throw new BadRequestException(
          `VIN/Chassis ${targetVin} already exists in Import Serial Registry (status: ${existingImportSerial[0].serial_status}). Select the existing import serial record instead of manual entry.`,
        );
      }
    }

    const prevVin = unit.vinNumber;

    await this.dataSource.transaction(async (manager) => {
      if (linkedSerial) {
        await manager.update(
          CkdSkdSerial,
          { serialId: linkedSerial.serialId },
          { serialStatus: SerialStatus.RESERVED, updatedBy: userId },
        );
      }

      await manager.update(
        ProductionUnit,
        { productionUnitId },
        {
          vinNumber: targetVin,
          serialId: linkedSerial?.serialId || undefined,
          batchId: linkedSerial?.batchId || undefined,
          status:
            unit.status === ProductionUnitStatus.PENDING_VIN
              ? ProductionUnitStatus.VIN_ASSIGNED
              : unit.status,
          assignedBy: userId,
          assignedAt: new Date(),
        },
      );

      const hist = manager.create(ProductionUnitVinHistory, {
        productionUnitId,
        orderId: unit.orderId,
        action: prevVin ? 'REASSIGNED' : 'ASSIGNED',
        previousVin: prevVin,
        newVin: targetVin,
        serialId: linkedSerial?.serialId,
        reason: dto.reason,
        changedBy: userId,
      });
      await manager.save(hist);
    });

    return this.getOrderById(unit.orderId);
  }

  async getVinHistoryForOrder(orderId: string) {
    return this.vinHistoryRepo.find({
      where: { orderId },
      relations: ['productionUnit', 'changer'],
      order: { changedAt: 'DESC' },
    });
  }

  async bulkAssignVin(
    orderId: string,
    assignments: Array<{ productionUnitId: string; vinNumber?: string; serialId?: string; reason?: string }>,
    userId: number,
  ) {
    if (!assignments || assignments.length === 0) {
      throw new BadRequestException('At least one VIN assignment is required');
    }
    for (const a of assignments) {
      await this.assignVinToUnit(a.productionUnitId, a, userId);
    }
    return this.getOrderById(orderId);
  }

  // =========================================================================
  // 2.9 Operation Templates & Job Card Generation
  // =========================================================================
  async listOperationTemplates(itemId?: string) {
    const qb = this.templateRepo
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.item', 'item')
      .orderBy('t.sequenceNo', 'ASC');
    if (itemId) {
      qb.where('(t.itemId = :itemId OR t.itemId IS NULL)', { itemId });
    }
    return qb.getMany();
  }

  async createOperationTemplate(
    dto: {
      itemId?: string;
      stageId?: string;
      operationCode: string;
      operationName: string;
      sequenceNo: number;
      description?: string;
      expectedDurationMinutes?: number;
      responsibleDepartment?: string;
      workstation?: string;
      productionLine?: string;
      requiredTools?: string;
      isMandatory?: boolean;
      isQualityCheckpoint?: boolean;
      trackingMode?: 'UNIT' | 'ORDER';
      version?: string;
      status?: string;
      effectiveFrom?: string;
      effectiveTo?: string;
      prerequisiteTemplateIds?: string[];
      requiredSkills?: string[];
      stageWeight?: number;
      checklistItems?: Array<{ code: string; label: string; required?: boolean }>;
    },
    userId: number,
  ) {
    const tpl = this.templateRepo.create({
      ...dto,
      stageId: dto.stageId || undefined,
      expectedDurationMinutes: dto.expectedDurationMinutes || 30,
      isMandatory: dto.isMandatory !== false,
      isQualityCheckpoint: Boolean(dto.isQualityCheckpoint),
      trackingMode: dto.trackingMode || 'UNIT',
      version: dto.version || '1.0',
      status: dto.status || 'APPROVED',
      stageWeight: dto.stageWeight || 1,
      prerequisiteTemplateIds: dto.prerequisiteTemplateIds || [],
      requiredSkills: dto.requiredSkills || [],
      checklistItems: dto.checklistItems || [],
      createdBy: userId,
    });
    return this.templateRepo.save(tpl);
  }

  async generateJobCardsForOrder(orderId: string, userId: number) {
    const order = await this.orderRepo.findOne({ where: { orderId } });
    if (!order) throw new NotFoundException(`Production order #${orderId} not found`);

    let templates = await this.templateRepo.find({
      where: { itemId: order.itemId, isActive: true, status: 'APPROVED' },
      order: { sequenceNo: 'ASC', templateId: 'DESC' },
    });
    if (templates.length === 0) {
      templates = await this.templateRepo
        .createQueryBuilder('t')
        .where("t.itemId IS NULL AND t.isActive = true AND t.status = 'APPROVED'")
        .orderBy('t.sequenceNo', 'ASC')
        .addOrderBy('t.templateId', 'DESC')
        .getMany();
    }
    // Keep only one approved version per operationCode (latest templateId) to prevent duplicate job_card_number
    const seenOpCodes = new Set<string>();
    templates = templates.filter((t) => {
      const key = `${t.operationCode}::${t.trackingMode}`;
      if (seenOpCodes.has(key)) return false;
      seenOpCodes.add(key);
      return true;
    });
    if (templates.length === 0) {
      return [];
    }

    const units = await this.generateProductionUnits(orderId);
    const created: JobCard[] = [];

    for (const tpl of templates) {
      if (tpl.trackingMode === 'ORDER') {
        const exists = await this.jobCardRepo.findOne({
          where: { orderId, templateId: tpl.templateId, productionUnitId: undefined as any },
        });
        const existingNull = await this.dataSource.query(
          `SELECT job_card_id FROM job_card WHERE order_id = $1 AND template_id = $2 AND production_unit_id IS NULL LIMIT 1`,
          [orderId, tpl.templateId],
        );
        if (existingNull.length === 0 && !exists) {
          const jc = this.jobCardRepo.create({
            jobCardNumber: `JC-${order.orderNumber}-${tpl.operationCode}`,
            orderId,
            templateId: tpl.templateId,
            stageId: tpl.stageId,
            templateVersion: tpl.version,
            operationCode: tpl.operationCode,
            operationName: tpl.operationName,
            sequenceNo: tpl.sequenceNo,
            workstation: tpl.workstation,
            plannedStartDate: order.plannedStartDate,
            plannedEndDate: order.plannedCompletionDate,
            status: JobCardStatus.PENDING,
            isQualityCheckpoint: tpl.isQualityCheckpoint,
            isMandatory: tpl.isMandatory,
            createdBy: userId,
          });
          created.push(await this.jobCardRepo.save(jc));
        }
      } else {
        for (const u of units) {
          const existingUnitJc = await this.jobCardRepo.findOne({
            where: { orderId, templateId: tpl.templateId, productionUnitId: u.productionUnitId },
          });
          if (!existingUnitJc) {
            const suffix = u.unitCode.split('-').pop();
            const jc = this.jobCardRepo.create({
              jobCardNumber: `JC-${order.orderNumber}-${tpl.operationCode}-${suffix}`,
              orderId,
              productionUnitId: u.productionUnitId,
              templateId: tpl.templateId,
              stageId: tpl.stageId,
              templateVersion: tpl.version,
              operationCode: tpl.operationCode,
              operationName: tpl.operationName,
              sequenceNo: tpl.sequenceNo,
              workstation: tpl.workstation,
              plannedStartDate: order.plannedStartDate,
              plannedEndDate: order.plannedCompletionDate,
              status: JobCardStatus.PENDING,
              isQualityCheckpoint: tpl.isQualityCheckpoint,
              isMandatory: tpl.isMandatory,
              createdBy: userId,
            });
            created.push(await this.jobCardRepo.save(jc));
          }
        }
      }
    }

    // Resolve prerequisiteJobCardIds from template prerequisiteTemplateIds
    const allCards = await this.jobCardRepo.find({ where: { orderId } });
    for (const tpl of templates) {
      const prereqTplIds = tpl.prerequisiteTemplateIds || [];
      if (prereqTplIds.length === 0) continue;
      const targetCards = allCards.filter((c) => String(c.templateId) === String(tpl.templateId));
      for (const tc of targetCards) {
        const resolvedPrereqs = allCards
          .filter(
            (c) =>
              prereqTplIds.map(String).includes(String(c.templateId)) &&
              (!tc.productionUnitId || !c.productionUnitId || String(c.productionUnitId) === String(tc.productionUnitId)),
          )
          .map((c) => c.jobCardId);
        if (resolvedPrereqs.length > 0) {
          await this.jobCardRepo.update({ jobCardId: tc.jobCardId }, { prerequisiteJobCardIds: resolvedPrereqs });
        }
      }
    }

    return created;
  }

  async assignJobCard(
    jobCardId: string,
    dto: { assignedUserId?: number; workstation?: string },
    userId: number,
  ) {
    const jc = await this.jobCardRepo.findOne({ where: { jobCardId } });
    if (!jc) throw new NotFoundException(`Job card #${jobCardId} not found`);

    await this.jobCardRepo.update(
      { jobCardId },
      {
        assignedUserId: dto.assignedUserId ?? jc.assignedUserId,
        workstation: dto.workstation ?? jc.workstation,
        status: jc.status === JobCardStatus.PENDING ? JobCardStatus.ASSIGNED : jc.status,
      },
    );
    return this.jobCardRepo.findOne({
      where: { jobCardId },
      relations: ['assignee', 'productionUnit'],
    });
  }

  async updateJobCardStatus(
    jobCardId: string,
    dto: { status: JobCardStatus; completionComments?: string; actualDurationMinutes?: number },
    userId: number,
  ) {
    const jc = await this.jobCardRepo.findOne({
      where: { jobCardId },
      relations: ['order'],
    });
    if (!jc) throw new NotFoundException(`Job card #${jobCardId} not found`);

    if (dto.status === JobCardStatus.COMPLETED && jc.isQualityCheckpoint) {
      // Enforce prerequisite operations are completed
      const openPrereqs = await this.dataSource.query(
        `
        SELECT operation_code, operation_name
        FROM job_card
        WHERE order_id = $1
          AND COALESCE(production_unit_id, 0) = COALESCE($2, 0)
          AND sequence_no < $3
          AND is_mandatory = TRUE
          AND status <> 'COMPLETED'
        `,
        [jc.orderId, jc.productionUnitId || null, jc.sequenceNo],
      );
      if (openPrereqs.length > 0) {
        throw new BadRequestException(
          `Cannot complete quality checkpoint ${jc.operationCode} before prerequisite operation(s): ${openPrereqs
            .map((p: any) => p.operation_code)
            .join(', ')}`,
        );
      }
    }

    const updates: Partial<JobCard> = {
      status: dto.status,
      completionComments: dto.completionComments ?? jc.completionComments,
    };

    if (dto.status === JobCardStatus.IN_PROGRESS && !jc.actualStartAt) {
      updates.actualStartAt = new Date();
    }
    if (dto.status === JobCardStatus.COMPLETED) {
      updates.actualEndAt = new Date();
      updates.completedBy = userId;
      if (dto.actualDurationMinutes !== undefined) {
        updates.actualDurationMinutes = dto.actualDurationMinutes;
      } else if (jc.actualStartAt) {
        updates.actualDurationMinutes = Math.max(
          1,
          Math.round((Date.now() - new Date(jc.actualStartAt).getTime()) / 60000),
        );
      }
    }

    await this.jobCardRepo.update({ jobCardId }, updates);

    // Event-driven order & unit lifecycle transitions
    const order = jc.order;
    if (
      dto.status === JobCardStatus.IN_PROGRESS &&
      order.status === ProductionOrderStatus.RELEASED
    ) {
      await this.orderRepo.update(
        { orderId: order.orderId },
        {
          status: ProductionOrderStatus.IN_PRODUCTION,
          actualStartDate: new Date().toISOString().slice(0, 10),
          updatedBy: userId,
        },
      );
      await this.recordStatusHistory(
        order.orderId,
        ProductionOrderStatus.RELEASED,
        ProductionOrderStatus.IN_PRODUCTION,
        userId,
        `First job card (${jc.jobCardNumber}) started`,
      );
    }

    if (dto.status === JobCardStatus.COMPLETED && jc.productionUnitId) {
      const remainingUnitCards = await this.dataSource.query(
        `
        SELECT COUNT(*) AS cnt
        FROM job_card
        WHERE production_unit_id = $1 AND is_mandatory = TRUE AND status <> 'COMPLETED'
        `,
        [jc.productionUnitId],
      );
      if (Number(remainingUnitCards[0]?.cnt || 0) === 0) {
        await this.unitRepo.update(
          { productionUnitId: jc.productionUnitId },
          { status: ProductionUnitStatus.COMPLETED, completedAt: new Date() },
        );
        const completedUnitsCount = await this.unitRepo.count({
          where: { orderId: order.orderId, status: ProductionUnitStatus.COMPLETED },
        });
        const isFullyCompleted = completedUnitsCount >= order.plannedQuantity;
        await this.orderRepo.update(
          { orderId: order.orderId },
          {
            completedQuantity: completedUnitsCount,
            ...(isFullyCompleted
              ? {
                  status: ProductionOrderStatus.COMPLETED,
                  actualCompletionDate: new Date().toISOString().slice(0, 10),
                }
              : {}),
            updatedBy: userId,
          },
        );
        if (isFullyCompleted && order.status !== ProductionOrderStatus.COMPLETED) {
          await this.recordStatusHistory(
            order.orderId,
            order.status,
            ProductionOrderStatus.COMPLETED,
            userId,
            'All production units completed',
          );
        }
      }
    }

    return this.jobCardRepo.findOne({
      where: { jobCardId },
      relations: ['assignee', 'productionUnit'],
    });
  }

  /**
   * 2.10 Partial completion recording (manual/batch completion support)
   */
  async completeOrderUnits(orderId: string, productionUnitIds: string[], userId: number) {
    const order = await this.getOrderById(orderId);
    if (
      ![
        ProductionOrderStatus.RELEASED,
        ProductionOrderStatus.IN_PRODUCTION,
      ].includes(order.status)
    ) {
      throw new BadRequestException(`Order must be RELEASED or IN_PRODUCTION to record unit completion`);
    }

    await this.dataSource.transaction(async (manager) => {
      for (const uid of productionUnitIds) {
        await manager.update(
          ProductionUnit,
          { productionUnitId: uid, orderId },
          { status: ProductionUnitStatus.COMPLETED, completedAt: new Date() },
        );
      }

      const completedCount = await manager.count(ProductionUnit, {
        where: { orderId, status: ProductionUnitStatus.COMPLETED },
      });
      const isFullyCompleted = completedCount >= order.plannedQuantity;

      await manager.update(
        ProductionOrder,
        { orderId },
        {
          completedQuantity: completedCount,
          status: isFullyCompleted
            ? ProductionOrderStatus.COMPLETED
            : ProductionOrderStatus.IN_PRODUCTION,
          ...(isFullyCompleted
            ? { actualCompletionDate: new Date().toISOString().slice(0, 10) }
            : {}),
          updatedBy: userId,
        },
      );
    });

    return this.getOrderById(orderId);
  }

  // =========================================================================
  // 2.10 Production Dashboard Summary
  // =========================================================================
  async getDashboardSummary() {
    const orders = await this.orderRepo.find({ relations: ['item'] });
    const plans = await this.planRepo.find();
    const today = new Date().toISOString().slice(0, 10);

    const plannedQty = orders.reduce((s, o) => s + Number(o.plannedQuantity || 0), 0);
    const completedUnits = orders.reduce((s, o) => s + Number(o.completedQuantity || 0), 0);

    const approvedOrders = orders.filter((o) => o.status === ProductionOrderStatus.APPROVED).length;
    const awaitingMaterials = orders.filter((o) => o.status === ProductionOrderStatus.APPROVED).length;
    const readyForRelease = orders.filter((o) => o.status === ProductionOrderStatus.MATERIALS_RESERVED).length;
    const inProduction = orders.filter((o) =>
      [ProductionOrderStatus.RELEASED, ProductionOrderStatus.IN_PRODUCTION].includes(o.status),
    ).length;
    const delayedOrders = orders.filter(
      (o) =>
        ![ProductionOrderStatus.COMPLETED, ProductionOrderStatus.CANCELLED].includes(o.status) &&
        o.plannedCompletionDate < today,
    ).length;

    // 2.10 Material shortage summary across active/planned/approved orders
    const activeOrders = orders.filter((o) =>
      [
        ProductionOrderStatus.PLANNED,
        ProductionOrderStatus.SUBMITTED_FOR_APPROVAL,
        ProductionOrderStatus.APPROVED,
        ProductionOrderStatus.MATERIALS_RESERVED,
      ].includes(o.status),
    );
    let ordersWithShortages = 0;
    const shortageMap = new Map<
      string,
      { componentCode: string; componentName: string; totalShortage: number; affectedOrders: number }
    >();
    for (const ord of activeOrders.slice(0, 25)) {
      try {
        const avail = await this.availabilityService.analyzeOrderAvailability(ord.orderId);
        const shorts = (avail.components || []).filter((c) => c.shortageQuantity > 0);
        if (shorts.length > 0) {
          ordersWithShortages += 1;
          for (const s of shorts) {
            const cur = shortageMap.get(s.componentItemId);
            if (cur) {
              cur.totalShortage = Number((cur.totalShortage + s.shortageQuantity).toFixed(4));
              cur.affectedOrders += 1;
            } else {
              shortageMap.set(s.componentItemId, {
                componentCode: s.componentCode,
                componentName: s.componentName,
                totalShortage: s.shortageQuantity,
                affectedOrders: 1,
              });
            }
          }
        }
      } catch {
        // Ignore orders without BOM explosion
      }
    }

    return {
      totalPlans: plans.length,
      approvedPlans: plans.filter((p) =>
        [ProductionPlanStatus.APPROVED, ProductionPlanStatus.IN_PROGRESS].includes(p.status),
      ).length,
      totalOrders: orders.length,
      plannedProductionQuantity: plannedQty,
      approvedOrders,
      awaitingMaterials,
      readyForRelease,
      ordersInProduction: inProduction,
      completedUnits,
      delayedProductionOrders: delayedOrders,
      materialShortageSummary: {
        ordersWithShortages,
        totalShortageComponents: shortageMap.size,
        topShortages: Array.from(shortageMap.values())
          .sort((a, b) => b.totalShortage - a.totalShortage)
          .slice(0, 10),
      },
    };
  }
}
