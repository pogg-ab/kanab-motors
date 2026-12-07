import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ProductionOrder, ProductionOrderStatus } from '../entities/production-order.entity';
import { ProductionOrderMaterial } from '../entities/production-order-material.entity';
import {
  MaterialReservation,
  MaterialReservationStatus,
} from '../entities/material-reservation.entity';
import { ProductionPlan } from '../entities/production-plan.entity';
import { StockBalance } from '../../inventory/entities/stock-balance.entity';
import { WarehouseClassification } from '../../lookups/entities/warehouse.entity';
import { CkdSkdSerial, SerialStatus } from '../../ckd-skd/entities/ckd-skd-serial.entity';
import { CkdSkdService } from '../../ckd-skd/ckd-skd.service';
import { AuditService } from '../../audit/audit.service';

export interface ComponentAvailabilityRow {
  materialId?: string;
  componentItemId: string;
  componentCode: string;
  componentName: string;
  specification?: string;
  uomName?: string;
  isOptional: boolean;
  isCritical: boolean;
  isSerialized: boolean;
  serialType?: string;
  requiredQuantity: number;
  eligibleAvailableQuantity: number;
  alreadyReservedForThisOrder: number;
  shortageQuantity: number;
  status: 'AVAILABLE' | 'SHORTAGE' | 'RESERVED';
  shortageReasons: string[];
  sourceWarehouses: Array<{
    warehouseId: number;
    warehouseName: string;
    classification: string;
    onHand: number;
    reserved: number;
    available: number;
    eligible: number;
  }>;
  availableSerialCount?: number;
}

@Injectable()
export class MaterialAvailabilityService {
  constructor(
    @InjectRepository(ProductionOrder) private readonly orderRepo: Repository<ProductionOrder>,
    @InjectRepository(ProductionOrderMaterial)
    private readonly orderMaterialRepo: Repository<ProductionOrderMaterial>,
    @InjectRepository(MaterialReservation)
    private readonly reservationRepo: Repository<MaterialReservation>,
    @InjectRepository(ProductionPlan) private readonly planRepo: Repository<ProductionPlan>,
    @InjectRepository(StockBalance) private readonly stockBalanceRepo: Repository<StockBalance>,
    @InjectRepository(CkdSkdSerial) private readonly serialRepo: Repository<CkdSkdSerial>,
    private readonly ckdSkdService: CkdSkdService,
    private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
  ) {}

  /**
   * 2.5 Read-only inventory availability & shortage analysis for a Production Order
   */
  async analyzeOrderAvailability(orderId: string) {
    const order = await this.orderRepo.findOne({
      where: { orderId },
      relations: ['warehouse', 'item'],
    });
    if (!order) throw new NotFoundException(`Production order #${orderId} not found`);

    const materials = await this.orderMaterialRepo.find({
      where: { orderId, isCurrent: true },
      relations: ['componentItem', 'uom'],
      order: { materialId: 'ASC' },
    });

    const activeReservations = await this.reservationRepo.find({
      where: { orderId, status: MaterialReservationStatus.ACTIVE },
    });

    const outstandingClearances = await this.ckdSkdService.getOutstandingClearances();

    const rows: ComponentAvailabilityRow[] = [];

    for (const mat of materials) {
      const balances = await this.stockBalanceRepo.find({
        where: { itemId: mat.componentItemId },
        relations: ['warehouse'],
      });

      const reservedForOrder = activeReservations
        .filter((r) => String(r.componentItemId) === String(mat.componentItemId))
        .reduce((s, r) => s + Number(r.reservedQuantity), 0);

      let eligibleAvailable = 0;
      let bondedOrUnclearedQty = 0;
      let wrongWarehouseQty = 0;
      let reservedElsewhereQty = 0;

      const sourceWarehouses = balances.map((sb) => {
        const cls = sb.warehouse?.warehouseClassification || WarehouseClassification.STANDARD;
        const onHand = Number(sb.quantityOnHand || 0);
        const reserved = Number(sb.quantityReserved || 0);
        const available = Number(sb.quantityAvailable || 0);
        const isEligibleCls =
          cls === WarehouseClassification.PRODUCTION ||
          cls === WarehouseClassification.SATELLITE_STORE ||
          cls === WarehouseClassification.CUSTOMS_RELEASED;
        const matchesOrderWarehouse = Number(sb.warehouseId) === Number(order.warehouseId);

        const eligible = isEligibleCls && matchesOrderWarehouse ? available : 0;
        eligibleAvailable += eligible;

        if (cls === WarehouseClassification.BONDED) {
          bondedOrUnclearedQty += onHand;
        } else if (isEligibleCls && !matchesOrderWarehouse && available > 0) {
          wrongWarehouseQty += available;
        }
        if (reserved > 0) {
          reservedElsewhereQty += reserved;
        }

        return {
          warehouseId: sb.warehouseId,
          warehouseName: sb.warehouse?.warehouseName || `Warehouse #${sb.warehouseId}`,
          classification: cls,
          onHand,
          reserved,
          available,
          eligible,
        };
      });

      // Serialized component check
      let availableSerialCount: number | undefined;
      if (mat.isSerialized) {
        const serials = await this.serialRepo.find({
          where: {
            itemId: mat.componentItemId,
            serialStatus: SerialStatus.AVAILABLE,
          },
        });
        availableSerialCount = serials.length;
      }

      const required = Number(mat.totalRequirement);
      const effectiveRequiredRemaining = Math.max(0, required - reservedForOrder);
      const shortage = Math.max(0, Number((effectiveRequiredRemaining - eligibleAvailable).toFixed(4)));

      const shortageReasons: string[] = [];
      if (shortage > 0) {
        const pendingClearance = outstandingClearances.some(
          (c) => String(c.itemId) === String(mat.componentItemId) && c.eligibleToTransferToProduction > 0,
        );
        if (bondedOrUnclearedQty > 0 || pendingClearance) {
          shortageReasons.push('CUSTOMS_PENDING');
        }
        if (wrongWarehouseQty > 0) {
          shortageReasons.push('WRONG_WAREHOUSE');
        }
        if (reservedElsewhereQty > 0) {
          shortageReasons.push('EXISTING_RESERVATION');
        }
        if (mat.isSerialized && availableSerialCount !== undefined && availableSerialCount < effectiveRequiredRemaining) {
          shortageReasons.push('MISSING_SERIAL');
        }
        if (shortageReasons.length === 0) {
          shortageReasons.push('INSUFFICIENT_STOCK');
        }
      }

      const status: ComponentAvailabilityRow['status'] =
        reservedForOrder >= required
          ? 'RESERVED'
          : shortage === 0
            ? 'AVAILABLE'
            : 'SHORTAGE';

      rows.push({
        materialId: mat.materialId,
        componentItemId: mat.componentItemId,
        componentCode: mat.componentItem?.itemCode || '',
        componentName: mat.componentItem?.itemName || '',
        specification: mat.specification,
        uomName: mat.uom?.uomName,
        isOptional: mat.isOptional,
        isCritical: mat.isCritical,
        isSerialized: mat.isSerialized,
        serialType: mat.serialType,
        requiredQuantity: required,
        eligibleAvailableQuantity: eligibleAvailable,
        alreadyReservedForThisOrder: reservedForOrder,
        shortageQuantity: shortage,
        status,
        shortageReasons,
        sourceWarehouses,
        availableSerialCount,
      });
    }

    const mandatoryShortages = rows.filter((r) => !r.isOptional && r.shortageQuantity > 0);
    return {
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      warehouseId: order.warehouseId,
      warehouseName: order.warehouse?.warehouseName,
      checkedAt: new Date().toISOString(),
      allMandatoryAvailable: mandatoryShortages.length === 0,
      shortageCount: rows.filter((r) => r.shortageQuantity > 0).length,
      components: rows,
    };
  }

  /**
   * 2.5 Plan-level material shortage summary
   */
  async analyzePlanAvailability(planId: string) {
    const plan = await this.planRepo.findOne({
      where: { planId },
      relations: ['lines', 'lines.item', 'lines.bom', 'lines.bom.lines', 'lines.bom.lines.componentItem', 'warehouse'],
    });
    if (!plan) throw new NotFoundException(`Production plan #${planId} not found`);

    const demandMap = new Map<
      string,
      { componentItemId: string; componentCode: string; componentName: string; requiredQuantity: number }
    >();

    for (const line of plan.lines || []) {
      const qty = Number(line.plannedQuantity);
      for (const bl of line.bom?.lines || []) {
        const gross = qty * Number(bl.requiredQuantity);
        const withWastage = gross * (1 + Number(bl.wastagePercent || 0) / 100);
        const existing = demandMap.get(bl.componentItemId);
        if (existing) {
          existing.requiredQuantity += withWastage;
        } else {
          demandMap.set(bl.componentItemId, {
            componentItemId: bl.componentItemId,
            componentCode: bl.componentItem?.itemCode || '',
            componentName: bl.componentItem?.itemName || '',
            requiredQuantity: withWastage,
          });
        }
      }
    }

    const items = [];
    for (const d of demandMap.values()) {
      const balances = await this.stockBalanceRepo.find({
        where: { itemId: d.componentItemId, warehouseId: plan.warehouseId },
        relations: ['warehouse'],
      });
      const eligible = balances.reduce((s, sb) => {
        const cls = sb.warehouse?.warehouseClassification || WarehouseClassification.STANDARD;
        const ok =
          cls === WarehouseClassification.PRODUCTION ||
          cls === WarehouseClassification.SATELLITE_STORE ||
          cls === WarehouseClassification.CUSTOMS_RELEASED;
        return s + (ok ? Number(sb.quantityAvailable || 0) : 0);
      }, 0);
      const reqRounded = Number(d.requiredQuantity.toFixed(4));
      const shortage = Math.max(0, Number((reqRounded - eligible).toFixed(4)));
      items.push({
        ...d,
        requiredQuantity: reqRounded,
        eligibleAvailableQuantity: eligible,
        shortageQuantity: shortage,
        status: shortage > 0 ? 'SHORTAGE' : 'AVAILABLE',
      });
    }

    return {
      planId: plan.planId,
      planNumber: plan.planNumber,
      warehouseId: plan.warehouseId,
      warehouseName: plan.warehouse?.warehouseName,
      items,
    };
  }

  /**
   * 2.7 Transactional & Idempotent Material Reservation
   */
  async reserveOrderMaterials(
    orderId: string,
    params: { allowPartial?: boolean; idempotencyKey?: string },
    userId: number,
  ) {
    const idempotencyKey = params.idempotencyKey?.trim() || `RES-${orderId}-${Date.now()}`;

    const order = await this.orderRepo.findOne({ where: { orderId }, relations: ['warehouse'] });
    if (!order) throw new NotFoundException(`Production order #${orderId} not found`);
    if (
      ![
        ProductionOrderStatus.APPROVED,
        ProductionOrderStatus.MATERIALS_RESERVED,
      ].includes(order.status)
    ) {
      throw new BadRequestException(
        `Only APPROVED orders can reserve materials (current status: ${order.status})`,
      );
    }

    const materials = await this.orderMaterialRepo.find({
      where: { orderId, isCurrent: true },
      relations: ['componentItem'],
    });
    if (materials.length === 0) {
      throw new BadRequestException('No BOM explosion materials found for this production order');
    }

    const result = await this.dataSource.transaction(async (manager) => {
      // Idempotency check
      if (params.idempotencyKey) {
        const existingWithKey = await manager.find(MaterialReservation, {
          where: { orderId, idempotencyKey, status: MaterialReservationStatus.ACTIVE },
        });
        if (existingWithKey.length > 0) {
          return { idempotentHit: true, reservations: existingWithKey, shortages: [] };
        }
      }

      const createdReservations: MaterialReservation[] = [];
      const shortages: Array<{ componentCode: string; needed: number; available: number }> = [];

      for (const mat of materials) {
        const alreadyReservedRows = await manager.find(MaterialReservation, {
          where: {
            orderId,
            componentItemId: mat.componentItemId,
            status: MaterialReservationStatus.ACTIVE,
          },
        });
        const alreadyReserved = alreadyReservedRows.reduce((s, r) => s + Number(r.reservedQuantity), 0);
        const remainingToReserve = Math.max(
          0,
          Number((Number(mat.totalRequirement) - alreadyReserved).toFixed(4)),
        );
        if (remainingToReserve <= 0) continue;

        // Lock stock_balance row for the order's warehouse
        const lockedRows = await manager.query(
          `
          SELECT sb.warehouse_id, sb.item_id, sb.quantity_on_hand, sb.quantity_reserved,
                 (sb.quantity_on_hand - sb.quantity_reserved) AS quantity_available,
                 w.warehouse_classification
          FROM stock_balance sb
          JOIN warehouse w ON w.warehouse_id = sb.warehouse_id
          WHERE sb.warehouse_id = $1 AND sb.item_id = $2
          FOR UPDATE OF sb
          `,
          [order.warehouseId, mat.componentItemId],
        );

        const sbRow = lockedRows[0];
        const cls = sbRow?.warehouse_classification;
        const isEligible =
          cls === WarehouseClassification.PRODUCTION ||
          cls === WarehouseClassification.SATELLITE_STORE ||
          cls === WarehouseClassification.CUSTOMS_RELEASED;
        const avail = sbRow && isEligible ? Math.max(0, Number(sbRow.quantity_available || 0)) : 0;

        if (avail < remainingToReserve && !mat.isOptional && !params.allowPartial) {
          shortages.push({
            componentCode: mat.componentItem?.itemCode || mat.componentItemId,
            needed: remainingToReserve,
            available: avail,
          });
          continue;
        }

        const qtyToReserve = Math.min(remainingToReserve, avail);
        if (qtyToReserve <= 0) {
          if (!mat.isOptional) {
            shortages.push({
              componentCode: mat.componentItem?.itemCode || mat.componentItemId,
              needed: remainingToReserve,
              available: avail,
            });
          }
          continue;
        }

        await manager.query(
          `
          UPDATE stock_balance
          SET quantity_reserved = quantity_reserved + $1, updated_at = NOW()
          WHERE warehouse_id = $2 AND item_id = $3
          `,
          [qtyToReserve, order.warehouseId, mat.componentItemId],
        );

        // If serialized, reserve up to floor(qtyToReserve) AVAILABLE serials
        if (mat.isSerialized) {
          const serialCount = Math.floor(qtyToReserve);
          const serialRows = await manager.query(
            `
            SELECT serial_id, batch_id
            FROM ckd_skd_serial
            WHERE item_id = $1 AND serial_status = 'AVAILABLE'
            ORDER BY serial_id ASC
            LIMIT $2
            FOR UPDATE
            `,
            [mat.componentItemId, serialCount],
          );

          if (serialRows.length > 0) {
            for (const sr of serialRows) {
              await manager.query(
                `UPDATE ckd_skd_serial SET serial_status = 'RESERVED', updated_by = $1, updated_at = NOW() WHERE serial_id = $2`,
                [userId, sr.serial_id],
              );
              const resRec = manager.create(MaterialReservation, {
                orderId,
                materialId: mat.materialId,
                componentItemId: mat.componentItemId,
                warehouseId: order.warehouseId,
                batchId: sr.batch_id,
                serialId: sr.serial_id,
                reservedQuantity: 1,
                status: MaterialReservationStatus.ACTIVE,
                idempotencyKey,
                reservedBy: userId,
              });
              createdReservations.push(await manager.save(resRec));
            }
            const unserializedRemainder = qtyToReserve - serialRows.length;
            if (unserializedRemainder > 0) {
              const remRec = manager.create(MaterialReservation, {
                orderId,
                materialId: mat.materialId,
                componentItemId: mat.componentItemId,
                warehouseId: order.warehouseId,
                reservedQuantity: unserializedRemainder,
                status: MaterialReservationStatus.ACTIVE,
                idempotencyKey,
                reservedBy: userId,
              });
              createdReservations.push(await manager.save(remRec));
            }
            continue;
          }
        }

        const resRec = manager.create(MaterialReservation, {
          orderId,
          materialId: mat.materialId,
          componentItemId: mat.componentItemId,
          warehouseId: order.warehouseId,
          reservedQuantity: qtyToReserve,
          status: MaterialReservationStatus.ACTIVE,
          idempotencyKey,
          reservedBy: userId,
        });
        createdReservations.push(await manager.save(resRec));
      }

      if (shortages.length > 0 && !params.allowPartial) {
        throw new BadRequestException(
          `Insufficient eligible stock to reserve mandatory components: ${shortages
            .map((s) => `${s.componentCode} (need ${s.needed}, avail ${s.available})`)
            .join('; ')}`,
        );
      }

      if (shortages.length === 0 && order.status === ProductionOrderStatus.APPROVED) {
        await manager.update(
          ProductionOrder,
          { orderId },
          { status: ProductionOrderStatus.MATERIALS_RESERVED, updatedBy: userId },
        );
      }

      return { idempotentHit: false, reservations: createdReservations, shortages };
    });

    await this.auditService.log({
      entityType: 'PRODUCTION_ORDER',
      entityId: orderId,
      action: 'UPDATE',
      changedBy: userId,
      newValue: {
        action: 'RESERVE_MATERIALS',
        createdCount: result.reservations.length,
        shortages: result.shortages,
      },
    });

    return result;
  }

  /**
   * Releases all active reservations for a cancelled/unreserved order
   */
  async releaseOrderReservations(orderId: string, reason: string, userId: number) {
    return this.dataSource.transaction(async (manager) => {
      const active = await manager.find(MaterialReservation, {
        where: { orderId, status: MaterialReservationStatus.ACTIVE },
      });

      for (const r of active) {
        await manager.query(
          `
          UPDATE stock_balance
          SET quantity_reserved = GREATEST(0, quantity_reserved - $1), updated_at = NOW()
          WHERE warehouse_id = $2 AND item_id = $3
          `,
          [r.reservedQuantity, r.warehouseId, r.componentItemId],
        );

        if (r.serialId) {
          await manager.query(
            `
            UPDATE ckd_skd_serial
            SET serial_status = 'AVAILABLE', updated_by = $1, updated_at = NOW()
            WHERE serial_id = $2 AND serial_status = 'RESERVED'
            `,
            [userId, r.serialId],
          );
        }

        await manager.update(
          MaterialReservation,
          { reservationId: r.reservationId },
          {
            status: MaterialReservationStatus.RELEASED,
            releasedBy: userId,
            releasedAt: new Date(),
            releaseReason: reason,
          },
        );
      }

      return { releasedCount: active.length };
    });
  }
}
