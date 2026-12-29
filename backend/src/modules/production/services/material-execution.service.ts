import {
  Injectable,
  BadRequestException,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ProductionOrder, ProductionOrderStatus } from '../entities/production-order.entity';
import { ProductionOrderMaterial } from '../entities/production-order-material.entity';
import {
  MaterialReservation,
  MaterialReservationStatus,
} from '../entities/material-reservation.entity';
import {
  MaterialPickingList,
  PickingListStatus,
} from '../entities/material-picking-list.entity';
import { MaterialPickingListLine } from '../entities/material-picking-list-line.entity';
import { MaterialIssue, MaterialIssueStatus } from '../entities/material-issue.entity';
import { MaterialIssueLine } from '../entities/material-issue-line.entity';
import { SatelliteStoreConfig } from '../entities/satellite-store-config.entity';
import {
  LineSideTransfer,
  LineTransferStatus,
} from '../entities/line-side-transfer.entity';
import { LineSideTransferLine } from '../entities/line-side-transfer-line.entity';
import { ToolCustody, ToolCustodyStatus } from '../entities/tool-custody.entity';
import { MaterialConsumption } from '../entities/material-consumption.entity';
import { MaterialReturn, ReturnCondition } from '../entities/material-return.entity';
import { MaterialLoss, MaterialLossCategory } from '../entities/material-loss.entity';
import { MaterialMovementLog } from '../entities/material-movement-log.entity';
import { StockBalance } from '../../inventory/entities/stock-balance.entity';
import { Warehouse, WarehouseClassification } from '../../lookups/entities/warehouse.entity';
import { ProductItem } from '../../products/entities/product-item.entity';
import { CkdSkdSerial, SerialStatus } from '../../ckd-skd/entities/ckd-skd-serial.entity';
import { AuditService } from '../../audit/audit.service';

@Injectable()
export class MaterialExecutionService implements OnModuleInit {
  constructor(
    @InjectRepository(ProductionOrder) private readonly orderRepo: Repository<ProductionOrder>,
    @InjectRepository(ProductionOrderMaterial)
    private readonly orderMaterialRepo: Repository<ProductionOrderMaterial>,
    @InjectRepository(MaterialReservation)
    private readonly reservationRepo: Repository<MaterialReservation>,
    @InjectRepository(MaterialPickingList)
    private readonly pickingRepo: Repository<MaterialPickingList>,
    @InjectRepository(MaterialPickingListLine)
    private readonly pickingLineRepo: Repository<MaterialPickingListLine>,
    @InjectRepository(MaterialIssue) private readonly issueRepo: Repository<MaterialIssue>,
    @InjectRepository(MaterialIssueLine)
    private readonly issueLineRepo: Repository<MaterialIssueLine>,
    @InjectRepository(SatelliteStoreConfig)
    private readonly satelliteRepo: Repository<SatelliteStoreConfig>,
    @InjectRepository(LineSideTransfer)
    private readonly transferRepo: Repository<LineSideTransfer>,
    @InjectRepository(ToolCustody) private readonly toolRepo: Repository<ToolCustody>,
    @InjectRepository(MaterialConsumption)
    private readonly consumptionRepo: Repository<MaterialConsumption>,
    @InjectRepository(MaterialReturn) private readonly returnRepo: Repository<MaterialReturn>,
    @InjectRepository(MaterialLoss) private readonly lossRepo: Repository<MaterialLoss>,
    @InjectRepository(MaterialMovementLog)
    private readonly movementRepo: Repository<MaterialMovementLog>,
    @InjectRepository(StockBalance) private readonly stockRepo: Repository<StockBalance>,
    @InjectRepository(Warehouse) private readonly warehouseRepo: Repository<Warehouse>,
    @InjectRepository(ProductItem) private readonly itemRepo: Repository<ProductItem>,
    @InjectRepository(CkdSkdSerial) private readonly serialRepo: Repository<CkdSkdSerial>,
    private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
  ) {}

  async onModuleInit() {
    const statements = [
      `ALTER TABLE production_order_material
        ADD COLUMN IF NOT EXISTS is_supplementary BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS supplementary_reason TEXT,
        ADD COLUMN IF NOT EXISTS approved_by INT,
        ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ`,
      `ALTER TABLE material_reservation
        ADD COLUMN IF NOT EXISTS picked_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS issued_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS reservation_strategy VARCHAR(20) NOT NULL DEFAULT 'FIFO'`,
      `CREATE TABLE IF NOT EXISTS material_picking_list (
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
      )`,
      `CREATE TABLE IF NOT EXISTS material_picking_list_line (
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
      )`,
      `CREATE TABLE IF NOT EXISTS material_issue (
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
      )`,
      `CREATE TABLE IF NOT EXISTS material_issue_line (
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
      )`,
      `CREATE TABLE IF NOT EXISTS satellite_store_config (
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
      )`,
      `CREATE TABLE IF NOT EXISTS line_side_transfer (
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
      )`,
      `CREATE TABLE IF NOT EXISTS line_side_transfer_line (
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
      )`,
      `CREATE TABLE IF NOT EXISTS tool_custody (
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
      )`,
      `CREATE TABLE IF NOT EXISTS material_consumption (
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
      )`,
      `CREATE TABLE IF NOT EXISTS material_return (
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
      )`,
      `CREATE TABLE IF NOT EXISTS material_loss (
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
      )`,
      `CREATE TABLE IF NOT EXISTS material_movement_log (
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
      )`,
      `CREATE INDEX IF NOT EXISTS idx_mat_mov_order ON material_movement_log(order_id)`,
      `CREATE INDEX IF NOT EXISTS idx_mat_mov_item ON material_movement_log(component_item_id)`,
    ];

    for (const sql of statements) {
      try {
        await this.dataSource.query(sql);
      } catch (err) {
        console.error('⚠️ WP3 schema statement note:', (err as any)?.message || err);
      }
    }
  }

  private genRef(prefix: string): string {
    const ts = Date.now().toString().slice(-6);
    const rnd = Math.floor(100 + Math.random() * 900);
    return `${prefix}-${ts}-${rnd}`;
  }

  private async logMovement(
    manager: any,
    data: Partial<MaterialMovementLog>,
  ): Promise<void> {
    const entry = manager.create(MaterialMovementLog, data);
    await manager.save(MaterialMovementLog, entry);
  }

  // ---------------------------------------------------------------------------
  // 2.1 MATERIAL REQUIREMENTS & SUPPLEMENTARY MATERIALS
  // ---------------------------------------------------------------------------
  async getOrderMaterialSummary(orderId: string) {
    const order = await this.orderRepo.findOne({
      where: { orderId },
      relations: ['item', 'warehouse', 'bom'],
    });
    if (!order) throw new NotFoundException(`Production order #${orderId} not found`);

    const materials = await this.orderMaterialRepo.find({
      where: { orderId, isCurrent: true },
      relations: ['componentItem', 'uom'],
      order: { materialId: 'ASC' },
    });

    const reservations = await this.reservationRepo.find({
      where: { orderId, status: MaterialReservationStatus.ACTIVE },
    });

    const issues = await this.issueRepo.find({
      where: { orderId, status: MaterialIssueStatus.POSTED },
      relations: ['lines'],
    });

    const consumptions = await this.consumptionRepo.find({
      where: { orderId, status: 'POSTED' },
    });

    const returns = await this.returnRepo.find({ where: { orderId } });
    const losses = await this.lossRepo.find({ where: { orderId } });

    const issueLines = issues.flatMap((i) => i.lines || []);

    const rows = materials.map((m) => {
      const req = Number(m.totalRequirement || 0);
      const reservedQty = reservations
        .filter((r) => String(r.componentItemId) === String(m.componentItemId))
        .reduce((s, r) => s + Number(r.reservedQuantity || 0), 0);

      const totalIssuedQty = issueLines
        .filter((l) => String(l.componentItemId) === String(m.componentItemId))
        .reduce((s, l) => s + Number(l.issuedQuantity || 0), 0);

      const returnedQty = returns
        .filter((r) => String(r.componentItemId) === String(m.componentItemId))
        .reduce((s, r) => s + Number(r.returnedQuantity || 0), 0);

      const consumedQty = consumptions
        .filter((c) => String(c.componentItemId) === String(m.componentItemId))
        .reduce((s, c) => s + Number(c.consumedQuantity || 0), 0);

      const damagedQty = losses
        .filter((l) => String(l.componentItemId) === String(m.componentItemId))
        .reduce((s, l) => s + Number(l.quantity || 0), 0);

      const netIssuedQty = Math.max(0, totalIssuedQty - returnedQty);
      const outstandingToIssue = Math.max(0, req - netIssuedQty);

      return {
        materialId: m.materialId,
        componentItemId: m.componentItemId,
        itemCode: m.componentItem?.itemCode,
        itemName: m.componentItem?.itemName,
        uomName: m.uom?.uomName || 'PCS',
        qtyPerVehicle: Number(m.qtyPerVehicle),
        requiredQuantity: req,
        reservedQuantity: reservedQty,
        totalIssuedQuantity: totalIssuedQty,
        returnedQuantity: returnedQty,
        netIssuedQuantity: netIssuedQty,
        consumedQuantity: consumedQty,
        damagedQuantity: damagedQty,
        outstandingToIssue,
        isSupplementary: m.isSupplementary,
        supplementaryReason: m.supplementaryReason,
        isSerialized: m.isSerialized,
        serialType: m.serialType,
      };
    });

    return { order, materials: rows };
  }

  async addSupplementaryMaterial(
    orderId: string,
    dto: { componentItemId: string; quantity: number; reason: string; specification?: string },
    userId: number,
  ) {
    const order = await this.orderRepo.findOne({ where: { orderId } });
    if (!order) throw new NotFoundException(`Production order #${orderId} not found`);

    const blocked = [ProductionOrderStatus.CANCELLED, ProductionOrderStatus.COMPLETED];
    if (blocked.includes(order.status)) {
      throw new BadRequestException(`Cannot add supplementary material to a ${order.status} order`);
    }

    const item = await this.itemRepo.findOne({ where: { itemId: dto.componentItemId } });
    if (!item) throw new NotFoundException(`Component item #${dto.componentItemId} not found`);
    if (!dto.quantity || Number(dto.quantity) <= 0) {
      throw new BadRequestException('Quantity must be greater than zero');
    }

    const existingDup = await this.orderMaterialRepo.findOne({
      where: {
        orderId,
        componentItemId: dto.componentItemId,
        isCurrent: true,
        isSupplementary: true,
      },
    });
    if (existingDup) {
      throw new BadRequestException(
        'Supplementary requirement for this component already exists on this production order',
      );
    }

    const existing = await this.orderMaterialRepo.findOne({
      where: { orderId, isCurrent: true },
    });

    const row = this.orderMaterialRepo.create({
      orderId,
      revisionNo: existing?.revisionNo || 1,
      isCurrent: true,
      componentItemId: dto.componentItemId,
      specification: dto.specification || 'Supplementary material',
      uomId: item.uomId || existing?.uomId || 1,
      qtyPerVehicle: 0,
      plannedOrderQty: order.plannedQuantity,
      grossRequirement: dto.quantity,
      wastagePercent: 0,
      wastageQuantity: 0,
      totalRequirement: dto.quantity,
      isOptional: false,
      isCritical: false,
      isSerialized: false,
      isSupplementary: true,
      supplementaryReason: dto.reason,
      approvedBy: userId,
      approvedAt: new Date(),
      calculatedBy: userId,
    });

    return this.orderMaterialRepo.save(row);
  }

  // ---------------------------------------------------------------------------
  // 2.2 ATOMIC MATERIAL RESERVATION (FIFO / FEFO / BATCH / SERIAL)
  // ---------------------------------------------------------------------------
  async reserveMaterialAtomic(
    orderId: string,
    dto: {
      componentItemId: string;
      warehouseId: number;
      quantity: number;
      strategy?: string;
      batchId?: string;
      serialId?: string;
      materialId?: string;
      idempotencyKey?: string;
    },
    userId: number,
  ) {
    if (!dto.quantity || Number(dto.quantity) <= 0) {
      throw new BadRequestException('Reservation quantity must be positive');
    }

    if (dto.idempotencyKey) {
      const dup = await this.reservationRepo.findOne({
        where: { idempotencyKey: dto.idempotencyKey },
      });
      if (dup) return dup;
    }

    return this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(ProductionOrder, { where: { orderId } });
      if (!order) throw new NotFoundException(`Production order #${orderId} not found`);
      if (order.status === ProductionOrderStatus.CANCELLED) {
        throw new BadRequestException('Cannot reserve stock for a cancelled production order');
      }

      // Lock & validate order material requirement to prevent double/over-reservation of the same product
      const orderMaterials = await manager.find(ProductionOrderMaterial, {
        where: { orderId, componentItemId: dto.componentItemId, isCurrent: true },
      });
      if (orderMaterials.length === 0) {
        throw new BadRequestException(
          'This component is not part of the production order material requirements',
        );
      }
      const totalRequiredForOrder = orderMaterials.reduce(
        (s, m) => s + Number(m.totalRequirement || 0),
        0,
      );
      const existingActiveRes = await manager.find(MaterialReservation, {
        where: {
          orderId,
          componentItemId: dto.componentItemId,
          status: MaterialReservationStatus.ACTIVE,
        },
      });
      const alreadyReservedForOrder = existingActiveRes.reduce(
        (s, r) => s + Number(r.reservedQuantity || 0),
        0,
      );
      const remainingToReserve = Math.max(0, totalRequiredForOrder - alreadyReservedForOrder);
      if (remainingToReserve <= 0) {
        throw new BadRequestException(
          `Component is already fully reserved for this order (Required: ${totalRequiredForOrder}, Reserved: ${alreadyReservedForOrder})`,
        );
      }
      if (Number(dto.quantity) > remainingToReserve) {
        throw new BadRequestException(
          `Reservation quantity (${dto.quantity}) exceeds remaining order requirement (${remainingToReserve})`,
        );
      }

      const warehouse = await manager.findOne(Warehouse, {
        where: { warehouseId: dto.warehouseId },
      });
      if (!warehouse) throw new NotFoundException(`Warehouse #${dto.warehouseId} not found`);

      const eligibleCls = [
        WarehouseClassification.PRODUCTION,
        WarehouseClassification.SATELLITE_STORE,
      ];
      if (!eligibleCls.includes(warehouse.warehouseClassification)) {
        throw new BadRequestException(
          `Warehouse "${warehouse.warehouseName}" (${warehouse.warehouseClassification}) is not eligible for production reservation. Bonded or standard stock must be cleared and transferred first.`,
        );
      }

      // Atomic pessimistic write lock on stock_balance to prevent concurrent over-reservation
      const sb = await manager
        .createQueryBuilder(StockBalance, 'sb')
        .setLock('pessimistic_write')
        .where('sb.warehouse_id = :wid AND sb.item_id = :iid', {
          wid: dto.warehouseId,
          iid: dto.componentItemId,
        })
        .getOne();

      if (!sb) {
        throw new BadRequestException('No stock balance found for this component in the selected warehouse');
      }

      const onHand = Number(sb.quantityOnHand || 0);
      const reserved = Number(sb.quantityReserved || 0);
      const onHold = Number(sb.quantityOnHold || 0);
      const trueAvailable = Math.max(0, onHand - reserved - onHold);

      if (Number(dto.quantity) > trueAvailable) {
        throw new BadRequestException(
          `Insufficient eligible available stock. Requested: ${dto.quantity}, Available: ${trueAvailable} (On-hand: ${onHand}, Reserved: ${reserved}, On-hold: ${onHold})`,
        );
      }

      if (dto.serialId) {
        const serial = await manager.findOne(CkdSkdSerial, {
          where: { serialId: dto.serialId },
        });
        if (!serial) throw new NotFoundException(`Serial #${dto.serialId} not found`);
        if (
          serial.serialStatus !== SerialStatus.AVAILABLE &&
          serial.serialStatus !== SerialStatus.RECEIVED
        ) {
          throw new BadRequestException(
            `Serial ${serial.serialNumber} is currently ${serial.serialStatus} and cannot be reserved`,
          );
        }
        serial.serialStatus = SerialStatus.RESERVED;
        await manager.save(CkdSkdSerial, serial);
      }

      sb.quantityReserved = reserved + Number(dto.quantity);
      await manager.save(StockBalance, sb);

      const res = manager.create(MaterialReservation, {
        orderId,
        materialId: dto.materialId,
        componentItemId: dto.componentItemId,
        warehouseId: dto.warehouseId,
        batchId: dto.batchId,
        serialId: dto.serialId,
        reservedQuantity: Number(dto.quantity),
        pickedQuantity: 0,
        issuedQuantity: 0,
        reservationStrategy: dto.strategy || 'FIFO',
        status: MaterialReservationStatus.ACTIVE,
        idempotencyKey: dto.idempotencyKey,
        reservedBy: userId,
      });
      const saved = await manager.save(MaterialReservation, res);

      await this.logMovement(manager, {
        movementType: 'RESERVATION',
        orderId,
        componentItemId: dto.componentItemId,
        batchId: dto.batchId,
        serialId: dto.serialId,
        sourceWarehouseId: dto.warehouseId,
        quantity: Number(dto.quantity),
        transactionRef: `RES-${saved.reservationId}`,
        notes: `Strategy: ${dto.strategy || 'FIFO'}`,
        performedBy: userId,
      });

      return saved;
    });
  }

  async listReservations(orderId?: string) {
    const where: any = {};
    if (orderId) where.orderId = orderId;
    return this.reservationRepo.find({
      where,
      relations: ['order', 'componentItem', 'warehouse', 'batch', 'serial'],
      order: { reservationId: 'DESC' },
    });
  }

  // ---------------------------------------------------------------------------
  // 2.3 PICKING LIST GENERATION & EXECUTION
  // ---------------------------------------------------------------------------
  async listPickingLists(orderId?: string) {
    const where: any = {};
    if (orderId) where.orderId = orderId;
    return this.pickingRepo.find({
      where,
      relations: [
        'order',
        'sourceWarehouse',
        'destinationWarehouse',
        'lines',
        'lines.componentItem',
        'lines.batch',
        'lines.serial',
      ],
      order: { pickingListId: 'DESC' },
    });
  }

  async generatePickingList(
    dto: {
      orderId: string;
      scopeType?: string;
      batchRef?: string;
      unitId?: string;
      sourceWarehouseId: number;
      destinationWarehouseId?: number;
      destinationLine?: string;
      priority?: string;
      remarks?: string;
    },
    userId: number,
  ) {
    const order = await this.orderRepo.findOne({ where: { orderId: dto.orderId } });
    if (!order) throw new NotFoundException(`Production order #${dto.orderId} not found`);

    const reservations = await this.reservationRepo.find({
      where: {
        orderId: dto.orderId,
        warehouseId: dto.sourceWarehouseId,
        status: MaterialReservationStatus.ACTIVE,
      },
      relations: ['material'],
    });

    const eligibleReservations = reservations.filter(
      (r) => Number(r.reservedQuantity) > Number(r.pickedQuantity || 0),
    );
    if (eligibleReservations.length === 0) {
      throw new BadRequestException(
        'No unpicked active material reservations found for this order and source warehouse',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const picking = manager.create(MaterialPickingList, {
        pickingNumber: this.genRef('PICK'),
        orderId: dto.orderId,
        scopeType: dto.scopeType || 'ORDER',
        batchRef: dto.batchRef,
        unitId: dto.unitId,
        sourceWarehouseId: dto.sourceWarehouseId,
        destinationWarehouseId: dto.destinationWarehouseId,
        destinationLine: dto.destinationLine || order.productionLine,
        priority: dto.priority || 'NORMAL',
        status: PickingListStatus.RELEASED_FOR_PICKING,
        remarks: dto.remarks,
        createdBy: userId,
      });
      const savedPicking = await manager.save(MaterialPickingList, picking);

      for (const r of eligibleReservations) {
        const remainingToPick = Number(r.reservedQuantity) - Number(r.pickedQuantity || 0);
        const line = manager.create(MaterialPickingListLine, {
          pickingListId: savedPicking.pickingListId,
          reservationId: r.reservationId,
          materialId: r.materialId,
          componentItemId: r.componentItemId,
          sourceWarehouseId: r.warehouseId,
          batchId: r.batchId,
          serialId: r.serialId,
          requiredQuantity: Number(r.material?.totalRequirement || r.reservedQuantity),
          reservedQuantity: remainingToPick,
          pickedQuantity: 0,
          issuedQuantity: 0,
          barcodeRef: `PK-${savedPicking.pickingListId}-${r.componentItemId}`,
        });
        await manager.save(MaterialPickingListLine, line);
      }

      return manager.findOne(MaterialPickingList, {
        where: { pickingListId: savedPicking.pickingListId },
        relations: ['lines', 'lines.componentItem', 'sourceWarehouse', 'destinationWarehouse'],
      });
    });
  }

  async updatePickingProgress(
    pickingListId: string,
    dto: { lines: Array<{ pickingLineId: string; pickedQuantity: number }> },
    userId: number,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const picking = await manager.findOne(MaterialPickingList, {
        where: { pickingListId },
        relations: ['lines'],
      });
      if (!picking) throw new NotFoundException(`Picking list #${pickingListId} not found`);
      if (picking.status === PickingListStatus.CANCELLED) {
        throw new BadRequestException('Cannot pick a cancelled picking list');
      }

      for (const input of dto.lines || []) {
        const line = picking.lines.find(
          (l) => String(l.pickingLineId) === String(input.pickingLineId),
        );
        if (!line) throw new NotFoundException(`Picking line #${input.pickingLineId} not found`);
        const qty = Number(input.pickedQuantity);
        if (qty < 0 || qty > Number(line.reservedQuantity)) {
          throw new BadRequestException(
            `Picked quantity (${qty}) cannot be negative or exceed reserved quantity (${line.reservedQuantity})`,
          );
        }
        const delta = qty - Number(line.pickedQuantity || 0);
        line.pickedQuantity = qty;
        await manager.save(MaterialPickingListLine, line);

        if (line.reservationId && delta !== 0) {
          const res = await manager.findOne(MaterialReservation, {
            where: { reservationId: line.reservationId },
          });
          if (res) {
            res.pickedQuantity = Math.max(0, Number(res.pickedQuantity || 0) + delta);
            await manager.save(MaterialReservation, res);
          }
        }

        if (delta > 0) {
          await this.logMovement(manager, {
            movementType: 'PICKING',
            orderId: picking.orderId,
            componentItemId: line.componentItemId,
            batchId: line.batchId,
            serialId: line.serialId,
            sourceWarehouseId: line.sourceWarehouseId,
            destinationWarehouseId: picking.destinationWarehouseId,
            quantity: delta,
            transactionRef: picking.pickingNumber,
            performedBy: userId,
          });
        }
      }

      const updatedLines = await manager.find(MaterialPickingListLine, {
        where: { pickingListId },
      });
      const allFull = updatedLines.every(
        (l) => Number(l.pickedQuantity) >= Number(l.reservedQuantity),
      );
      const anyPicked = updatedLines.some((l) => Number(l.pickedQuantity) > 0);
      picking.status = allFull
        ? PickingListStatus.FULLY_PICKED
        : anyPicked
        ? PickingListStatus.PARTIALLY_PICKED
        : PickingListStatus.PICKING_IN_PROGRESS;

      await manager.save(MaterialPickingList, picking);
      return picking;
    });
  }

  async cancelPickingList(pickingListId: string, reason: string, userId: number) {
    const picking = await this.pickingRepo.findOne({
      where: { pickingListId },
      relations: ['lines'],
    });
    if (!picking) throw new NotFoundException(`Picking list #${pickingListId} not found`);
    const anyIssued = picking.lines.some((l) => Number(l.issuedQuantity || 0) > 0);
    if (anyIssued) {
      throw new BadRequestException('Cannot cancel a picking list that already has issued materials');
    }
    picking.status = PickingListStatus.CANCELLED;
    picking.cancelReason = reason;
    await this.pickingRepo.save(picking);
    await this.auditService.log({
      entityType: 'material_picking_list',
      entityId: pickingListId,
      action: 'UPDATE',
      changedBy: userId,
      newValue: { status: 'CANCELLED', reason },
    });
    return picking;
  }

  // ---------------------------------------------------------------------------
  // 2.4 MATERIAL ISSUANCE FROM PRODUCTION WAREHOUSE
  // ---------------------------------------------------------------------------
  async listMaterialIssues(orderId?: string) {
    const where: any = {};
    if (orderId) where.orderId = orderId;
    return this.issueRepo.find({
      where,
      relations: [
        'order',
        'pickingList',
        'sourceWarehouse',
        'destinationWarehouse',
        'lines',
        'lines.componentItem',
        'lines.batch',
        'lines.serial',
      ],
      order: { issueId: 'DESC' },
    });
  }

  async issueMaterials(
    dto: {
      orderId: string;
      pickingListId?: string;
      sourceWarehouseId: number;
      destinationWarehouseId?: number;
      destinationLine?: string;
      receivedBy?: number;
      remarks?: string;
      idempotencyKey?: string;
      lines: Array<{
        pickingLineId?: string;
        reservationId?: string;
        materialId?: string;
        componentItemId: string;
        batchId?: string;
        serialId?: string;
        issuedQuantity: number;
      }>;
    },
    userId: number,
  ) {
    if (dto.idempotencyKey) {
      const dup = await this.issueRepo.findOne({
        where: { idempotencyKey: dto.idempotencyKey },
        relations: ['lines'],
      });
      if (dup) return dup;
    }

    if (!dto.lines || dto.lines.length === 0) {
      throw new BadRequestException('At least one issue line is required');
    }

    return this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(ProductionOrder, { where: { orderId: dto.orderId } });
      if (!order) throw new NotFoundException(`Production order #${dto.orderId} not found`);

      const issue = manager.create(MaterialIssue, {
        issueNumber: this.genRef('ISS'),
        orderId: dto.orderId,
        pickingListId: dto.pickingListId,
        sourceWarehouseId: dto.sourceWarehouseId,
        destinationWarehouseId: dto.destinationWarehouseId,
        destinationLine: dto.destinationLine || order.productionLine,
        receivedBy: dto.receivedBy,
        remarks: dto.remarks,
        idempotencyKey: dto.idempotencyKey,
        status: MaterialIssueStatus.POSTED,
        issuedBy: userId,
      });
      const savedIssue = await manager.save(MaterialIssue, issue);

      for (const l of dto.lines) {
        const qty = Number(l.issuedQuantity);
        if (qty <= 0) throw new BadRequestException('Issued quantity must be positive');

        if (l.pickingLineId) {
          const pl = await manager.findOne(MaterialPickingListLine, {
            where: { pickingLineId: l.pickingLineId },
          });
          if (!pl) throw new NotFoundException(`Picking line #${l.pickingLineId} not found`);
          const remainingPicked = Number(pl.pickedQuantity) - Number(pl.issuedQuantity || 0);
          if (qty > remainingPicked) {
            throw new BadRequestException(
              `Issued quantity (${qty}) exceeds picked unissued quantity (${remainingPicked})`,
            );
          }
          pl.issuedQuantity = Number(pl.issuedQuantity || 0) + qty;
          await manager.save(MaterialPickingListLine, pl);
        }

        if (l.reservationId) {
          const res = await manager.findOne(MaterialReservation, {
            where: { reservationId: l.reservationId },
          });
          if (res) {
            const remRes = Number(res.reservedQuantity) - Number(res.issuedQuantity || 0);
            if (qty > remRes) {
              throw new BadRequestException(
                `Issued quantity (${qty}) exceeds remaining reserved quantity (${remRes})`,
              );
            }
            res.issuedQuantity = Number(res.issuedQuantity || 0) + qty;
            await manager.save(MaterialReservation, res);
          }
        }

        // Atomic stock balance update on source warehouse
        const srcSb = await manager
          .createQueryBuilder(StockBalance, 'sb')
          .setLock('pessimistic_write')
          .where('sb.warehouse_id = :wid AND sb.item_id = :iid', {
            wid: dto.sourceWarehouseId,
            iid: l.componentItemId,
          })
          .getOne();

        if (!srcSb || Number(srcSb.quantityOnHand) < qty) {
          throw new BadRequestException(
            `Insufficient on-hand stock at source warehouse for item #${l.componentItemId}`,
          );
        }
        srcSb.quantityOnHand = Number(srcSb.quantityOnHand) - qty;
        srcSb.quantityReserved = Math.max(0, Number(srcSb.quantityReserved || 0) - qty);
        await manager.save(StockBalance, srcSb);

        // If issuing to a satellite store / line warehouse, credit destination stock_balance
        if (
          dto.destinationWarehouseId &&
          Number(dto.destinationWarehouseId) !== Number(dto.sourceWarehouseId)
        ) {
          let dstSb = await manager
            .createQueryBuilder(StockBalance, 'sb')
            .setLock('pessimistic_write')
            .where('sb.warehouse_id = :wid AND sb.item_id = :iid', {
              wid: dto.destinationWarehouseId,
              iid: l.componentItemId,
            })
            .getOne();

          if (!dstSb) {
            dstSb = manager.create(StockBalance, {
              warehouseId: dto.destinationWarehouseId,
              itemId: l.componentItemId,
              quantityOnHand: qty,
              quantityReserved: 0,
              quantityOnHold: 0,
            });
          } else {
            dstSb.quantityOnHand = Number(dstSb.quantityOnHand || 0) + qty;
          }
          await manager.save(StockBalance, dstSb);
        }

        const issueLine = manager.create(MaterialIssueLine, {
          issueId: savedIssue.issueId,
          materialId: l.materialId,
          reservationId: l.reservationId,
          pickingLineId: l.pickingLineId,
          componentItemId: l.componentItemId,
          batchId: l.batchId,
          serialId: l.serialId,
          issuedQuantity: qty,
        });
        await manager.save(MaterialIssueLine, issueLine);

        await this.logMovement(manager, {
          movementType: 'ISSUANCE',
          orderId: dto.orderId,
          componentItemId: l.componentItemId,
          batchId: l.batchId,
          serialId: l.serialId,
          sourceWarehouseId: dto.sourceWarehouseId,
          destinationWarehouseId: dto.destinationWarehouseId,
          quantity: qty,
          transactionRef: savedIssue.issueNumber,
          notes: `Issued to ${dto.destinationLine || 'Assembly Line'}`,
          performedBy: userId,
        });
      }

      return manager.findOne(MaterialIssue, {
        where: { issueId: savedIssue.issueId },
        relations: ['lines', 'lines.componentItem', 'sourceWarehouse', 'destinationWarehouse'],
      });
    });
  }

  async reverseMaterialIssue(issueId: string, reason: string, userId: number) {
    return this.dataSource.transaction(async (manager) => {
      const issue = await manager.findOne(MaterialIssue, {
        where: { issueId },
        relations: ['lines'],
      });
      if (!issue) throw new NotFoundException(`Material issue #${issueId} not found`);
      if (issue.status === MaterialIssueStatus.REVERSED) {
        throw new BadRequestException('Material issue is already reversed');
      }

      for (const l of issue.lines) {
        if (Number(l.consumedQuantity) > 0) {
          throw new BadRequestException(
            'Cannot reverse an issue line that already has recorded consumption',
          );
        }
        const qty = Number(l.issuedQuantity);

        const srcSb = await manager
          .createQueryBuilder(StockBalance, 'sb')
          .setLock('pessimistic_write')
          .where('sb.warehouse_id = :wid AND sb.item_id = :iid', {
            wid: issue.sourceWarehouseId,
            iid: l.componentItemId,
          })
          .getOne();
        if (srcSb) {
          srcSb.quantityOnHand = Number(srcSb.quantityOnHand) + qty;
          srcSb.quantityReserved = Number(srcSb.quantityReserved || 0) + qty;
          await manager.save(StockBalance, srcSb);
        }

        if (
          issue.destinationWarehouseId &&
          Number(issue.destinationWarehouseId) !== Number(issue.sourceWarehouseId)
        ) {
          const dstSb = await manager
            .createQueryBuilder(StockBalance, 'sb')
            .setLock('pessimistic_write')
            .where('sb.warehouse_id = :wid AND sb.item_id = :iid', {
              wid: issue.destinationWarehouseId,
              iid: l.componentItemId,
            })
            .getOne();
          if (dstSb) {
            dstSb.quantityOnHand = Math.max(0, Number(dstSb.quantityOnHand) - qty);
            await manager.save(StockBalance, dstSb);
          }
        }

        await this.logMovement(manager, {
          movementType: 'REVERSAL',
          orderId: issue.orderId,
          componentItemId: l.componentItemId,
          batchId: l.batchId,
          serialId: l.serialId,
          sourceWarehouseId: issue.destinationWarehouseId,
          destinationWarehouseId: issue.sourceWarehouseId,
          quantity: qty,
          transactionRef: issue.issueNumber,
          notes: `Issue Reversal: ${reason}`,
          performedBy: userId,
        });
      }

      issue.status = MaterialIssueStatus.REVERSED;
      issue.reversedBy = userId;
      issue.reversedAt = new Date();
      issue.reversalReason = reason;
      return manager.save(MaterialIssue, issue);
    });
  }

  // ---------------------------------------------------------------------------
  // 2.5 SATELLITE STORE CONFIG, LINE-SIDE TRANSFERS & REPLENISHMENT
  // ---------------------------------------------------------------------------
  async listSatelliteStores() {
    return this.satelliteRepo.find({
      relations: ['warehouse', 'storekeeper'],
      order: { configId: 'ASC' },
    });
  }

  async upsertSatelliteStore(dto: Partial<SatelliteStoreConfig>) {
    if (!dto.warehouseId) throw new BadRequestException('warehouseId is required');
    let cfg = await this.satelliteRepo.findOne({ where: { warehouseId: dto.warehouseId } });
    if (!cfg) {
      cfg = this.satelliteRepo.create(dto);
    } else {
      Object.assign(cfg, dto);
    }
    return this.satelliteRepo.save(cfg);
  }

  async listLineTransfers() {
    return this.transferRepo.find({
      relations: [
        'order',
        'sourceWarehouse',
        'destinationWarehouse',
        'lines',
        'lines.componentItem',
      ],
      order: { transferId: 'DESC' },
    });
  }

  async createLineTransfer(
    dto: {
      orderId?: string;
      sourceWarehouseId: number;
      destinationWarehouseId: number;
      productionLine?: string;
      isReplenishmentRequest?: boolean;
      remarks?: string;
      lines: Array<{
        componentItemId: string;
        batchId?: string;
        serialId?: string;
        requestedQuantity: number;
      }>;
    },
    userId: number,
  ) {
    if (Number(dto.sourceWarehouseId) === Number(dto.destinationWarehouseId)) {
      throw new BadRequestException('Source and destination warehouses must be different');
    }
    const dst = await this.warehouseRepo.findOne({
      where: { warehouseId: dto.destinationWarehouseId },
    });
    if (!dst || !dst.isActive) {
      throw new BadRequestException('Destination warehouse/location is inactive or not found');
    }

    return this.dataSource.transaction(async (manager) => {
      const trf = manager.create(LineSideTransfer, {
        transferNumber: this.genRef('LTRF'),
        orderId: dto.orderId,
        sourceWarehouseId: dto.sourceWarehouseId,
        destinationWarehouseId: dto.destinationWarehouseId,
        productionLine: dto.productionLine,
        isReplenishmentRequest: Boolean(dto.isReplenishmentRequest),
        status: LineTransferStatus.SUBMITTED,
        remarks: dto.remarks,
        requestedBy: userId,
      });
      const saved = await manager.save(LineSideTransfer, trf);

      for (const l of dto.lines || []) {
        const line = manager.create(LineSideTransferLine, {
          transferId: saved.transferId,
          componentItemId: l.componentItemId,
          batchId: l.batchId,
          serialId: l.serialId,
          requestedQuantity: Number(l.requestedQuantity),
          dispatchedQuantity: Number(l.requestedQuantity),
          receivedQuantity: 0,
        });
        await manager.save(LineSideTransferLine, line);
      }

      return manager.findOne(LineSideTransfer, {
        where: { transferId: saved.transferId },
        relations: ['lines', 'lines.componentItem', 'sourceWarehouse', 'destinationWarehouse'],
      });
    });
  }

  async advanceLineTransfer(
    transferId: string,
    dto: {
      action: 'APPROVE' | 'DISPATCH' | 'RECEIVE' | 'COMPLETE' | 'CANCEL';
      receivedLines?: Array<{
        transferLineId: string;
        receivedQuantity: number;
        discrepancyReason?: string;
      }>;
    },
    userId: number,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const trf = await manager.findOne(LineSideTransfer, {
        where: { transferId },
        relations: ['lines'],
      });
      if (!trf) throw new NotFoundException(`Line transfer #${transferId} not found`);

      if (dto.action === 'APPROVE') {
        trf.status = LineTransferStatus.APPROVED;
        trf.approvedBy = userId;
        trf.approvedAt = new Date();
      } else if (dto.action === 'DISPATCH') {
        trf.status = LineTransferStatus.IN_TRANSIT;
      } else if (dto.action === 'CANCEL') {
        if (
          trf.status === LineTransferStatus.RECEIVED ||
          trf.status === LineTransferStatus.COMPLETED
        ) {
          throw new BadRequestException('Cannot cancel a completed or received transfer');
        }
        trf.status = LineTransferStatus.CANCELLED;
      } else if (dto.action === 'RECEIVE' || dto.action === 'COMPLETE') {
        if (
          trf.status === LineTransferStatus.RECEIVED ||
          trf.status === LineTransferStatus.COMPLETED
        ) {
          throw new BadRequestException('Transfer stock has already been received');
        }

        for (const l of trf.lines) {
          const override = dto.receivedLines?.find(
            (r) => String(r.transferLineId) === String(l.transferLineId),
          );
          const recQty = override ? Number(override.receivedQuantity) : Number(l.dispatchedQuantity);
          if (recQty < 0 || recQty > Number(l.dispatchedQuantity)) {
            throw new BadRequestException(
              `Received quantity (${recQty}) cannot exceed dispatched quantity (${l.dispatchedQuantity})`,
            );
          }

          l.receivedQuantity = recQty;
          l.discrepancyQuantity = Math.max(0, Number(l.dispatchedQuantity) - recQty);
          l.discrepancyReason = override?.discrepancyReason;
          await manager.save(LineSideTransferLine, l);

          if (recQty > 0) {
            const srcSb = await manager
              .createQueryBuilder(StockBalance, 'sb')
              .setLock('pessimistic_write')
              .where('sb.warehouse_id = :wid AND sb.item_id = :iid', {
                wid: trf.sourceWarehouseId,
                iid: l.componentItemId,
              })
              .getOne();

            if (!srcSb || Number(srcSb.quantityOnHand) < recQty) {
              throw new BadRequestException(
                `Insufficient stock at source warehouse for item #${l.componentItemId}`,
              );
            }
            srcSb.quantityOnHand = Number(srcSb.quantityOnHand) - recQty;
            await manager.save(StockBalance, srcSb);

            let dstSb = await manager
              .createQueryBuilder(StockBalance, 'sb')
              .setLock('pessimistic_write')
              .where('sb.warehouse_id = :wid AND sb.item_id = :iid', {
                wid: trf.destinationWarehouseId,
                iid: l.componentItemId,
              })
              .getOne();

            if (!dstSb) {
              dstSb = manager.create(StockBalance, {
                warehouseId: trf.destinationWarehouseId,
                itemId: l.componentItemId,
                quantityOnHand: recQty,
                quantityReserved: 0,
                quantityOnHold: 0,
              });
            } else {
              dstSb.quantityOnHand = Number(dstSb.quantityOnHand) + recQty;
            }
            await manager.save(StockBalance, dstSb);

            await this.logMovement(manager, {
              movementType: 'LINE_RECEIPT',
              orderId: trf.orderId,
              componentItemId: l.componentItemId,
              batchId: l.batchId,
              serialId: l.serialId,
              sourceWarehouseId: trf.sourceWarehouseId,
              destinationWarehouseId: trf.destinationWarehouseId,
              quantity: recQty,
              transactionRef: trf.transferNumber,
              notes: l.discrepancyQuantity > 0 ? `Discrepancy: ${l.discrepancyQuantity}` : undefined,
              performedBy: userId,
            });
          }
        }

        trf.receivedBy = userId;
        trf.receivedAt = new Date();
        trf.status =
          dto.action === 'COMPLETE' ? LineTransferStatus.COMPLETED : LineTransferStatus.RECEIVED;
      }

      return manager.save(LineSideTransfer, trf);
    });
  }

  async getReplenishmentAlerts() {
    const configs = await this.satelliteRepo.find({
      where: { isActive: true },
      relations: ['warehouse', 'storekeeper'],
    });
    const alerts: any[] = [];
    for (const c of configs) {
      const balances = await this.stockRepo.find({
        where: { warehouseId: c.warehouseId },
        relations: ['item'],
      });
      for (const b of balances) {
        const avail = Number(b.quantityAvailable || 0);
        if (Number(c.minQuantity) > 0 && avail < Number(c.minQuantity)) {
          alerts.push({
            warehouseId: c.warehouseId,
            warehouseName: c.warehouse?.warehouseName,
            productionLine: c.productionLine,
            componentItemId: b.itemId,
            itemCode: b.item?.itemCode,
            itemName: b.item?.itemName,
            currentAvailable: avail,
            minQuantity: Number(c.minQuantity),
            maxQuantity: Number(c.maxQuantity),
            suggestedReorderQty:
              Number(c.reorderQuantity) > 0
                ? Number(c.reorderQuantity)
                : Math.max(0, Number(c.maxQuantity) - avail),
          });
        }
      }
    }
    return alerts;
  }

  // ---------------------------------------------------------------------------
  // 2.6 TOOL & REUSABLE EQUIPMENT CUSTODY
  // ---------------------------------------------------------------------------
  async listToolCustody() {
    return this.toolRepo.find({
      relations: ['toolItem', 'warehouse', 'employee'],
      order: { custodyId: 'DESC' },
    });
  }

  async issueTool(
    dto: {
      toolItemId: string;
      toolSerialCode?: string;
      warehouseId: number;
      employeeUserId: number;
      workstation?: string;
      quantity?: number;
      remarks?: string;
    },
    userId: number,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const record = manager.create(ToolCustody, {
        custodyNumber: this.genRef('TOOL'),
        toolItemId: dto.toolItemId,
        toolSerialCode: dto.toolSerialCode,
        warehouseId: dto.warehouseId,
        employeeUserId: dto.employeeUserId,
        workstation: dto.workstation,
        quantity: Number(dto.quantity || 1),
        status: ToolCustodyStatus.ISSUED,
        issuedCondition: 'GOOD',
        remarks: dto.remarks,
        issuedBy: userId,
      });
      const saved = await manager.save(ToolCustody, record);
      await this.logMovement(manager, {
        movementType: 'TOOL_ISSUANCE',
        componentItemId: dto.toolItemId,
        sourceWarehouseId: dto.warehouseId,
        quantity: Number(dto.quantity || 1),
        transactionRef: saved.custodyNumber,
        notes: `Tool custody to user #${dto.employeeUserId} (${dto.workstation || 'Line'})`,
        performedBy: userId,
      });
      return saved;
    });
  }

  async returnTool(
    custodyId: string,
    dto: { returnCondition: string; remarks?: string },
    userId: number,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const record = await manager.findOne(ToolCustody, { where: { custodyId } });
      if (!record) throw new NotFoundException(`Tool custody #${custodyId} not found`);
      if (record.status === ToolCustodyStatus.RETURNED) {
        throw new BadRequestException('Tool has already been returned');
      }
      record.status =
        dto.returnCondition === 'DAMAGED' ? ToolCustodyStatus.DAMAGED : ToolCustodyStatus.RETURNED;
      record.returnCondition = dto.returnCondition || 'GOOD';
      if (dto.remarks) record.remarks = dto.remarks;
      record.returnedBy = userId;
      record.returnedAt = new Date();
      const saved = await manager.save(ToolCustody, record);

      await this.logMovement(manager, {
        movementType: 'TOOL_RETURN',
        componentItemId: record.toolItemId,
        destinationWarehouseId: record.warehouseId,
        quantity: Number(record.quantity),
        transactionRef: record.custodyNumber,
        notes: `Return condition: ${record.returnCondition}`,
        performedBy: userId,
      });
      return saved;
    });
  }

  // ---------------------------------------------------------------------------
  // 2.7 ACTUAL MATERIAL CONSUMPTION RECORDING & REVERSAL
  // ---------------------------------------------------------------------------
  async listConsumptions(orderId?: string) {
    const where: any = {};
    if (orderId) where.orderId = orderId;
    return this.consumptionRepo.find({
      where,
      relations: ['order', 'unit', 'componentItem', 'warehouse', 'batch', 'serial'],
      order: { consumptionId: 'DESC' },
    });
  }

  async recordConsumption(
    dto: {
      orderId: string;
      unitId?: string;
      jobCardId?: string;
      materialId?: string;
      issueLineId?: string;
      componentItemId: string;
      warehouseId: number;
      batchId?: string;
      serialId?: string;
      consumedQuantity: number;
      idempotencyKey?: string;
    },
    userId: number,
  ) {
    if (dto.idempotencyKey && !dto.idempotencyKey.startsWith('quality:')) {
      const dup = await this.consumptionRepo.findOne({
        where: { idempotencyKey: dto.idempotencyKey },
      });
      if (dup) return dup;
    }
    const qty = Number(dto.consumedQuantity);
    if (qty <= 0) throw new BadRequestException('Consumed quantity must be positive');

    return this.dataSource.transaction(async (manager) => {
      const [rework] = dto.jobCardId ? await manager.query(`SELECT j.production_unit_id,j.order_id
        FROM job_card j WHERE j.job_card_id=$1 AND j.is_rework`, [dto.jobCardId]) : [];
      if (rework) {
        await manager.query(`SELECT 1 FROM production_unit WHERE production_unit_id=$1 FOR NO KEY UPDATE`, [rework.production_unit_id]);
        if (dto.orderId !== rework.order_id || dto.unitId !== rework.production_unit_id || !dto.issueLineId) {
          throw new BadRequestException('Rework consumption requires a posted issue line for this job card and vehicle');
        }
        const duplicate = dto.idempotencyKey && await manager.findOne(MaterialConsumption, {
          where: { idempotencyKey: dto.idempotencyKey },
        });
        if (duplicate) {
          if (duplicate.jobCardId === dto.jobCardId && duplicate.issueLineId === dto.issueLineId && Number(duplicate.consumedQuantity) === qty) return duplicate;
          throw new BadRequestException('The rework request key has already been used for another posting');
        }
        const [card] = await manager.query(`SELECT status FROM job_card WHERE job_card_id=$1`, [dto.jobCardId]);
        if (card.status !== 'IN_PROGRESS') throw new BadRequestException('Start rework before posting its consumed materials');
      } else if (dto.idempotencyKey?.startsWith('quality:')) {
        throw new BadRequestException('Quality request keys must reference a rework job card');
      }
      if (dto.issueLineId) {
        const il = await manager.findOne(MaterialIssueLine, {
          where: { issueLineId: dto.issueLineId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!il) throw new NotFoundException(`Issue line #${dto.issueLineId} not found`);
        if (rework) {
          const issue = await manager.findOne(MaterialIssue, { where: { issueId: il.issueId } });
          if (issue?.status !== MaterialIssueStatus.POSTED || issue.orderId !== dto.orderId ||
              il.componentItemId !== dto.componentItemId || Number(issue.destinationWarehouseId ?? issue.sourceWarehouseId) !== dto.warehouseId ||
              (il.serialId ?? null) !== (dto.serialId ?? null) || (il.batchId ?? null) !== (dto.batchId ?? null) ||
              (il.materialId ?? null) !== (dto.materialId ?? null)) {
            throw new BadRequestException('The issued material does not match the rework consumption');
          }
        }
        const availableOnIssue =
          Number(il.issuedQuantity) -
          Number(il.consumedQuantity || 0) -
          Number(il.returnedQuantity || 0) -
          Number(il.damagedQuantity || 0);
        if (qty > availableOnIssue) {
          throw new BadRequestException(
            `Consumed quantity (${qty}) exceeds unconsumed issued quantity (${availableOnIssue})`,
          );
        }
        il.consumedQuantity = Number(il.consumedQuantity || 0) + qty;
        await manager.save(MaterialIssueLine, il);
      }

      if (dto.serialId) {
        const serial = await manager.findOne(CkdSkdSerial, {
          where: { serialId: dto.serialId },
        });
        if (!serial) throw new NotFoundException(`Serial #${dto.serialId} not found`);
        if (serial.serialStatus === SerialStatus.INSTALLED) {
          throw new BadRequestException(
            `Serial ${serial.serialNumber} is already installed on another vehicle`,
          );
        }
        serial.serialStatus = SerialStatus.INSTALLED;
        await manager.save(CkdSkdSerial, serial);
      }

      // If consuming directly from a satellite/line warehouse without prior deduction, deduct on-hand
      const wh = await manager.findOne(Warehouse, { where: { warehouseId: dto.warehouseId } });
      if (wh && wh.warehouseClassification === WarehouseClassification.SATELLITE_STORE) {
        const sb = await manager
          .createQueryBuilder(StockBalance, 'sb')
          .setLock('pessimistic_write')
          .where('sb.warehouse_id = :wid AND sb.item_id = :iid', {
            wid: dto.warehouseId,
            iid: dto.componentItemId,
          })
          .getOne();
        if (sb && Number(sb.quantityOnHand) >= qty) {
          sb.quantityOnHand = Number(sb.quantityOnHand) - qty;
          await manager.save(StockBalance, sb);
        }
      }

      const rec = manager.create(MaterialConsumption, {
        consumptionNumber: this.genRef('CONS'),
        orderId: dto.orderId,
        unitId: dto.unitId,
        jobCardId: dto.jobCardId,
        materialId: dto.materialId,
        issueLineId: dto.issueLineId,
        componentItemId: dto.componentItemId,
        warehouseId: dto.warehouseId,
        batchId: dto.batchId,
        serialId: dto.serialId,
        consumedQuantity: qty,
        status: 'POSTED',
        consumedBy: userId,
        idempotencyKey: dto.idempotencyKey,
      });
      const saved = await manager.save(MaterialConsumption, rec);

      await this.logMovement(manager, {
        movementType: 'CONSUMPTION',
        orderId: dto.orderId,
        unitId: dto.unitId,
        componentItemId: dto.componentItemId,
        batchId: dto.batchId,
        serialId: dto.serialId,
        sourceWarehouseId: dto.warehouseId,
        quantity: qty,
        transactionRef: saved.consumptionNumber,
        performedBy: userId,
      });

      return saved;
    });
  }

  async reverseConsumption(consumptionId: string, reason: string, userId: number) {
    return this.dataSource.transaction(async (manager) => {
      const rec = await manager.findOne(MaterialConsumption, { where: { consumptionId } });
      if (!rec) throw new NotFoundException(`Consumption #${consumptionId} not found`);
      if (rec.status === 'REVERSED') throw new BadRequestException('Already reversed');

      if (rec.issueLineId) {
        const il = await manager.findOne(MaterialIssueLine, {
          where: { issueLineId: rec.issueLineId },
        });
        if (il) {
          il.consumedQuantity = Math.max(
            0,
            Number(il.consumedQuantity || 0) - Number(rec.consumedQuantity),
          );
          await manager.save(MaterialIssueLine, il);
        }
      }
      if (rec.serialId) {
        const serial = await manager.findOne(CkdSkdSerial, {
          where: { serialId: rec.serialId },
        });
        if (serial) {
          serial.serialStatus = SerialStatus.AVAILABLE;
          await manager.save(CkdSkdSerial, serial);
        }
      }

      rec.status = 'REVERSED';
      rec.reversedBy = userId;
      rec.reversedAt = new Date();
      rec.reversalReason = reason;
      await manager.save(MaterialConsumption, rec);

      await this.logMovement(manager, {
        movementType: 'REVERSAL',
        orderId: rec.orderId,
        unitId: rec.unitId,
        componentItemId: rec.componentItemId,
        batchId: rec.batchId,
        serialId: rec.serialId,
        destinationWarehouseId: rec.warehouseId,
        quantity: Number(rec.consumedQuantity),
        transactionRef: rec.consumptionNumber,
        notes: `Consumption Reversal: ${reason}`,
        performedBy: userId,
      });
      return rec;
    });
  }

  // ---------------------------------------------------------------------------
  // 2.8 RETURN OF UNUSED MATERIALS
  // ---------------------------------------------------------------------------
  async listReturns(orderId?: string) {
    const where: any = {};
    if (orderId) where.orderId = orderId;
    return this.returnRepo.find({
      where,
      relations: ['order', 'componentItem', 'sourceWarehouse', 'destinationWarehouse'],
      order: { returnId: 'DESC' },
    });
  }

  async returnUnusedMaterials(
    dto: {
      orderId: string;
      issueLineId?: string;
      componentItemId: string;
      sourceWarehouseId?: number;
      destinationWarehouseId: number;
      batchId?: string;
      serialId?: string;
      returnedQuantity: number;
      condition: ReturnCondition;
      reason: string;
    },
    userId: number,
  ) {
    const qty = Number(dto.returnedQuantity);
    if (qty <= 0) throw new BadRequestException('Returned quantity must be positive');

    return this.dataSource.transaction(async (manager) => {
      if (dto.issueLineId) {
        const il = await manager.findOne(MaterialIssueLine, {
          where: { issueLineId: dto.issueLineId },
        });
        if (!il) throw new NotFoundException(`Issue line #${dto.issueLineId} not found`);
        const returnable =
          Number(il.issuedQuantity) -
          Number(il.consumedQuantity || 0) -
          Number(il.returnedQuantity || 0) -
          Number(il.damagedQuantity || 0);
        if (qty > returnable) {
          throw new BadRequestException(
            `Return quantity (${qty}) exceeds remaining issued unconsumed quantity (${returnable})`,
          );
        }
        il.returnedQuantity = Number(il.returnedQuantity || 0) + qty;
        await manager.save(MaterialIssueLine, il);
      }

      if (dto.sourceWarehouseId) {
        const srcSb = await manager
          .createQueryBuilder(StockBalance, 'sb')
          .setLock('pessimistic_write')
          .where('sb.warehouse_id = :wid AND sb.item_id = :iid', {
            wid: dto.sourceWarehouseId,
            iid: dto.componentItemId,
          })
          .getOne();
        if (srcSb && Number(srcSb.quantityOnHand) >= qty) {
          srcSb.quantityOnHand = Number(srcSb.quantityOnHand) - qty;
          await manager.save(StockBalance, srcSb);
        }
      }

      let dstSb = await manager
        .createQueryBuilder(StockBalance, 'sb')
        .setLock('pessimistic_write')
        .where('sb.warehouse_id = :wid AND sb.item_id = :iid', {
          wid: dto.destinationWarehouseId,
          iid: dto.componentItemId,
        })
        .getOne();

      const isQuarantine = dto.condition !== ReturnCondition.GOOD;
      if (!dstSb) {
        dstSb = manager.create(StockBalance, {
          warehouseId: dto.destinationWarehouseId,
          itemId: dto.componentItemId,
          quantityOnHand: qty,
          quantityReserved: 0,
          quantityOnHold: isQuarantine ? qty : 0,
        });
      } else {
        dstSb.quantityOnHand = Number(dstSb.quantityOnHand || 0) + qty;
        if (isQuarantine) {
          dstSb.quantityOnHold = Number(dstSb.quantityOnHold || 0) + qty;
        }
      }
      await manager.save(StockBalance, dstSb);

      if (dto.serialId) {
        const serial = await manager.findOne(CkdSkdSerial, {
          where: { serialId: dto.serialId },
        });
        if (serial) {
          serial.serialStatus = isQuarantine ? SerialStatus.REJECTED : SerialStatus.AVAILABLE;
          await manager.save(CkdSkdSerial, serial);
        }
      }

      const ret = manager.create(MaterialReturn, {
        returnNumber: this.genRef('RET'),
        orderId: dto.orderId,
        issueLineId: dto.issueLineId,
        componentItemId: dto.componentItemId,
        sourceWarehouseId: dto.sourceWarehouseId,
        destinationWarehouseId: dto.destinationWarehouseId,
        batchId: dto.batchId,
        serialId: dto.serialId,
        returnedQuantity: qty,
        condition: dto.condition || ReturnCondition.GOOD,
        reason: dto.reason,
        status: 'COMPLETED',
        returnedBy: userId,
        approvedBy: userId,
      });
      const saved = await manager.save(MaterialReturn, ret);

      await this.logMovement(manager, {
        movementType: 'RETURN',
        orderId: dto.orderId,
        componentItemId: dto.componentItemId,
        batchId: dto.batchId,
        serialId: dto.serialId,
        sourceWarehouseId: dto.sourceWarehouseId,
        destinationWarehouseId: dto.destinationWarehouseId,
        quantity: qty,
        transactionRef: saved.returnNumber,
        notes: `Condition: ${dto.condition} — ${dto.reason}`,
        performedBy: userId,
      });
      return saved;
    });
  }

  // ---------------------------------------------------------------------------
  // 2.9 DAMAGED, REJECTED & WASTED MATERIAL MANAGEMENT
  // ---------------------------------------------------------------------------
  async listLosses(orderId?: string) {
    const where: any = {};
    if (orderId) where.orderId = orderId;
    return this.lossRepo.find({
      where,
      relations: ['order', 'unit', 'componentItem', 'warehouse'],
      order: { lossId: 'DESC' },
    });
  }

  async reportMaterialLoss(
    dto: {
      orderId: string;
      unitId?: string;
      issueLineId?: string;
      componentItemId: string;
      warehouseId: number;
      batchId?: string;
      serialId?: string;
      quantity: number;
      lossCategory: MaterialLossCategory;
      reason: string;
      replacementRequested?: boolean;
    },
    userId: number,
  ) {
    const qty = Number(dto.quantity);
    if (qty <= 0) throw new BadRequestException('Loss quantity must be positive');

    return this.dataSource.transaction(async (manager) => {
      if (dto.issueLineId) {
        const il = await manager.findOne(MaterialIssueLine, {
          where: { issueLineId: dto.issueLineId },
        });
        if (il) {
          il.damagedQuantity = Number(il.damagedQuantity || 0) + qty;
          await manager.save(MaterialIssueLine, il);
        }
      }

      const sb = await manager
        .createQueryBuilder(StockBalance, 'sb')
        .setLock('pessimistic_write')
        .where('sb.warehouse_id = :wid AND sb.item_id = :iid', {
          wid: dto.warehouseId,
          iid: dto.componentItemId,
        })
        .getOne();
      if (sb) {
        sb.quantityOnHold = Number(sb.quantityOnHold || 0) + qty;
        await manager.save(StockBalance, sb);
      }

      if (dto.serialId) {
        const serial = await manager.findOne(CkdSkdSerial, {
          where: { serialId: dto.serialId },
        });
        if (serial) {
          serial.serialStatus = SerialStatus.REJECTED;
          await manager.save(CkdSkdSerial, serial);
        }
      }

      const loss = manager.create(MaterialLoss, {
        lossNumber: this.genRef('LOSS'),
        orderId: dto.orderId,
        unitId: dto.unitId,
        issueLineId: dto.issueLineId,
        componentItemId: dto.componentItemId,
        warehouseId: dto.warehouseId,
        batchId: dto.batchId,
        serialId: dto.serialId,
        quantity: qty,
        lossCategory: dto.lossCategory,
        reason: dto.reason,
        replacementRequested: Boolean(dto.replacementRequested),
        status: 'QUARANTINED',
        reportedBy: userId,
      });
      const saved = await manager.save(MaterialLoss, loss);

      await this.logMovement(manager, {
        movementType: 'DAMAGE_QUARANTINE',
        orderId: dto.orderId,
        unitId: dto.unitId,
        componentItemId: dto.componentItemId,
        batchId: dto.batchId,
        serialId: dto.serialId,
        sourceWarehouseId: dto.warehouseId,
        quantity: qty,
        transactionRef: saved.lossNumber,
        notes: `${dto.lossCategory}: ${dto.reason}`,
        performedBy: userId,
      });
      return saved;
    });
  }

  async approveMaterialWriteOff(lossId: string, userId: number) {
    return this.dataSource.transaction(async (manager) => {
      const loss = await manager.findOne(MaterialLoss, { where: { lossId } });
      if (!loss) throw new NotFoundException(`Loss record #${lossId} not found`);
      if (loss.status === 'WRITE_OFF_APPROVED') {
        throw new BadRequestException('Write-off already approved');
      }

      const qty = Number(loss.quantity);
      const sb = await manager
        .createQueryBuilder(StockBalance, 'sb')
        .setLock('pessimistic_write')
        .where('sb.warehouse_id = :wid AND sb.item_id = :iid', {
          wid: loss.warehouseId,
          iid: loss.componentItemId,
        })
        .getOne();
      if (sb) {
        sb.quantityOnHold = Math.max(0, Number(sb.quantityOnHold || 0) - qty);
        sb.quantityOnHand = Math.max(0, Number(sb.quantityOnHand || 0) - qty);
        await manager.save(StockBalance, sb);
      }

      loss.status = 'WRITE_OFF_APPROVED';
      loss.reviewedBy = userId;
      loss.reviewedAt = new Date();
      const saved = await manager.save(MaterialLoss, loss);

      await this.logMovement(manager, {
        movementType: 'SCRAP_WRITEOFF',
        orderId: loss.orderId,
        unitId: loss.unitId,
        componentItemId: loss.componentItemId,
        batchId: loss.batchId,
        serialId: loss.serialId,
        sourceWarehouseId: loss.warehouseId,
        quantity: qty,
        transactionRef: loss.lossNumber,
        notes: 'Approved scrap write-off',
        performedBy: userId,
      });
      return saved;
    });
  }

  // ---------------------------------------------------------------------------
  // 2.11 MOVEMENT HISTORY & 2.12 VARIANCE / SHORTAGE REPORTS
  // ---------------------------------------------------------------------------
  async getMovementHistory(filters: {
    orderId?: string;
    componentItemId?: string;
    batchId?: string;
    serialId?: string;
    warehouseId?: number;
  }) {
    const qb = this.movementRepo
      .createQueryBuilder('m')
      .leftJoinAndSelect('m.order', 'order')
      .leftJoinAndSelect('m.componentItem', 'item')
      .leftJoinAndSelect('m.batch', 'batch')
      .leftJoinAndSelect('m.serial', 'serial')
      .leftJoinAndSelect('m.sourceWarehouse', 'src')
      .leftJoinAndSelect('m.destinationWarehouse', 'dst')
      .leftJoinAndSelect('m.performer', 'performer')
      .orderBy('m.performedAt', 'DESC')
      .take(200);

    if (filters.orderId) qb.andWhere('m.order_id = :oid', { oid: filters.orderId });
    if (filters.componentItemId) {
      qb.andWhere('m.component_item_id = :cid', { cid: filters.componentItemId });
    }
    if (filters.batchId) qb.andWhere('m.batch_id = :bid', { bid: filters.batchId });
    if (filters.serialId) qb.andWhere('m.serial_id = :sid', { sid: filters.serialId });
    if (filters.warehouseId) {
      qb.andWhere('(m.source_warehouse_id = :wid OR m.destination_warehouse_id = :wid)', {
        wid: filters.warehouseId,
      });
    }

    return qb.getMany();
  }

  async getWp3Reports(orderId?: string) {
    const orderWhere: any = orderId ? { orderId } : {};
    const orders = await this.orderRepo.find({
      where: orderWhere,
      relations: ['item', 'warehouse'],
      order: { orderId: 'DESC' },
      take: 30,
    });

    const varianceRows: any[] = [];
    for (const o of orders) {
      const summary = await this.getOrderMaterialSummary(o.orderId);
      for (const m of summary.materials) {
        const consumptionVariance = m.consumedQuantity - m.requiredQuantity;
        varianceRows.push({
          orderId: o.orderId,
          orderNumber: o.orderNumber,
          vehicleModel: o.item?.itemName,
          componentItemId: m.componentItemId,
          itemCode: m.itemCode,
          itemName: m.itemName,
          requiredQuantity: m.requiredQuantity,
          reservedQuantity: m.reservedQuantity,
          unreservedQuantity: Math.max(0, m.requiredQuantity - m.reservedQuantity),
          issuedQuantity: m.totalIssuedQuantity,
          returnedQuantity: m.returnedQuantity,
          netIssuedQuantity: m.netIssuedQuantity,
          unissuedQuantity: m.outstandingToIssue,
          consumedQuantity: m.consumedQuantity,
          unconsumedIssuedQuantity: Math.max(0, m.netIssuedQuantity - m.consumedQuantity),
          damagedQuantity: m.damagedQuantity,
          consumptionVariance,
        });
      }
    }

    const lineSideBalances = await this.stockRepo.find({
      relations: ['warehouse', 'item'],
    });
    const lineSideStock = lineSideBalances.filter(
      (b) =>
        b.warehouse?.warehouseClassification === WarehouseClassification.SATELLITE_STORE ||
        b.warehouse?.warehouseClassification === WarehouseClassification.PRODUCTION,
    );

    const returns = await this.listReturns(orderId);
    const losses = await this.listLosses(orderId);

    return {
      varianceRows,
      lineSideStock,
      returns,
      losses,
    };
  }
}
