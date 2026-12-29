import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ComponentTraceabilityConfig } from './entities/component-traceability-config.entity';
import {
  ComponentAssignmentStatus,
  ComponentRemovalCondition,
  VehicleComponentAssignment,
} from './entities/vehicle-component-assignment.entity';
import { VehicleLifecycleEvent } from './entities/vehicle-lifecycle-event.entity';
import { VehicleWarrantyServiceRef } from './entities/vehicle-warranty-service-ref.entity';
import { CkdSkdSerial, SerialStatus } from '../ckd-skd/entities/ckd-skd-serial.entity';
import { ProductItem } from '../products/entities/product-item.entity';
import { ProductionUnit } from '../production/entities/production-unit.entity';
import { VehicleUnit } from '../vehicles/entities/vehicle-unit.entity';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class VehicleHistoryService {
  constructor(
    @InjectRepository(ComponentTraceabilityConfig)
    private readonly configRepo: Repository<ComponentTraceabilityConfig>,
    @InjectRepository(VehicleComponentAssignment)
    private readonly assignmentRepo: Repository<VehicleComponentAssignment>,
    @InjectRepository(VehicleLifecycleEvent)
    private readonly eventRepo: Repository<VehicleLifecycleEvent>,
    @InjectRepository(VehicleWarrantyServiceRef)
    private readonly warrantyRepo: Repository<VehicleWarrantyServiceRef>,
    @InjectRepository(CkdSkdSerial)
    private readonly serialRepo: Repository<CkdSkdSerial>,
    @InjectRepository(ProductItem)
    private readonly itemRepo: Repository<ProductItem>,
    @InjectRepository(ProductionUnit)
    private readonly prodUnitRepo: Repository<ProductionUnit>,
    @InjectRepository(VehicleUnit)
    private readonly vehicleUnitRepo: Repository<VehicleUnit>,
    private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
  ) {}

  async recordLifecycleEvent(
    dto: {
      vinNumber: string;
      productionUnitId?: string;
      vehicleUnitId?: string;
      eventType: string;
      sourceModule: string;
      sourceEntityType?: string;
      sourceEntityId?: string;
      performedBy?: number;
      stageOrLocation?: string;
      outcomeStatus?: string;
      remarks?: string;
      metadataJson?: Record<string, any>;
    },
    manager?: any,
  ) {
    if (!dto.vinNumber?.trim()) return null;
    const repo = manager ? manager.getRepository(VehicleLifecycleEvent) : this.eventRepo;
    const ev = repo.create({
      vinNumber: dto.vinNumber.trim(),
      productionUnitId: dto.productionUnitId,
      vehicleUnitId: dto.vehicleUnitId,
      eventType: dto.eventType,
      sourceModule: dto.sourceModule,
      sourceEntityType: dto.sourceEntityType,
      sourceEntityId: dto.sourceEntityId ? String(dto.sourceEntityId) : undefined,
      performedBy: dto.performedBy,
      stageOrLocation: dto.stageOrLocation,
      outcomeStatus: dto.outcomeStatus,
      remarks: dto.remarks,
      metadataJson: dto.metadataJson || {},
    });
    return repo.save(ev);
  }

  // =========================================================================
  // 3.3 Component Traceability Configuration
  // =========================================================================
  async listTraceabilityConfigs() {
    return this.configRepo.find({
      relations: ['item'],
      order: { componentCategory: 'ASC', configId: 'ASC' },
    });
  }

  async upsertTraceabilityConfig(
    dto: {
      itemId: string;
      componentCategory: string;
      serialTrackingRequired?: boolean;
      mandatoryForVehicle?: boolean;
      uniqueSerialRequired?: boolean;
      installationCheckpoint?: string;
      replacementAllowed?: boolean;
      removalApprovalRequired?: boolean;
      isActive?: boolean;
    },
    userId: number,
  ) {
    if (!dto.itemId || !dto.componentCategory?.trim()) {
      throw new BadRequestException('Component product and category are required');
    }
    const item = await this.itemRepo.findOne({ where: { itemId: dto.itemId } });
    if (!item) throw new NotFoundException(`Product #${dto.itemId} not found`);

    const existing = await this.configRepo.findOne({ where: { itemId: dto.itemId } });
    const category = dto.componentCategory.trim().toUpperCase();
    if (existing) {
      await this.configRepo.update(
        { configId: existing.configId },
        {
          componentCategory: category,
          serialTrackingRequired: dto.serialTrackingRequired ?? existing.serialTrackingRequired,
          mandatoryForVehicle: dto.mandatoryForVehicle ?? existing.mandatoryForVehicle,
          uniqueSerialRequired: dto.uniqueSerialRequired ?? existing.uniqueSerialRequired,
          installationCheckpoint: dto.installationCheckpoint ?? existing.installationCheckpoint,
          replacementAllowed: dto.replacementAllowed ?? existing.replacementAllowed,
          removalApprovalRequired: dto.removalApprovalRequired ?? existing.removalApprovalRequired,
          isActive: dto.isActive ?? existing.isActive,
        },
      );
      return this.configRepo.findOne({ where: { configId: existing.configId }, relations: ['item'] });
    }

    const created = this.configRepo.create({
      itemId: dto.itemId,
      componentCategory: category,
      serialTrackingRequired: dto.serialTrackingRequired ?? true,
      mandatoryForVehicle: dto.mandatoryForVehicle ?? true,
      uniqueSerialRequired: dto.uniqueSerialRequired ?? true,
      installationCheckpoint: dto.installationCheckpoint,
      replacementAllowed: dto.replacementAllowed ?? true,
      removalApprovalRequired: dto.removalApprovalRequired ?? false,
      isActive: dto.isActive ?? true,
      createdBy: userId,
    });
    const saved = await this.configRepo.save(created);
    return this.configRepo.findOne({ where: { configId: saved.configId }, relations: ['item'] });
  }

  // =========================================================================
  // 3.13 Unified Search & Traceability
  // =========================================================================
  async searchVehicles(params: { q?: string; searchType?: string }) {
    const q = (params.q || '').trim();
    const searchType = (params.searchType || 'ALL').toUpperCase();
    const like = `%${q}%`;

    const vehicles = await this.dataSource.query(
      `
      SELECT DISTINCT ON (COALESCE(pu.vin_number, vu.chassis_number))
        COALESCE(pu.vin_number, vu.chassis_number) AS vin_number,
        pu.production_unit_id,
        pu.unit_code,
        pu.status AS production_status,
        pu.completed_at AS production_completed_at,
        vu.vehicle_unit_id,
        vu.current_status AS vehicle_status,
        vu.hold_for_inspection,
        pi.item_id,
        pi.item_code,
        pi.item_name,
        pi.item_type AS vehicle_type,
        po.order_id,
        po.order_number,
        po.status AS order_status,
        b.batch_id,
        b.batch_code,
        s.shipment_number,
        w.warehouse_name AS current_warehouse,
        c.full_name AS customer_name,
        d.status AS delivery_status
      FROM production_unit pu
      FULL OUTER JOIN vehicle_unit vu ON vu.vehicle_unit_id = pu.vehicle_unit_id
      LEFT JOIN product_item pi ON pi.item_id = COALESCE(pu.item_id, vu.item_id)
      LEFT JOIN production_order po ON po.order_id = pu.order_id
      LEFT JOIN ckd_skd_batch b ON b.batch_id = pu.batch_id
      LEFT JOIN shipment s ON s.shipment_id = b.shipment_id
      LEFT JOIN warehouse w ON w.warehouse_id = COALESCE(vu.current_warehouse_id, po.warehouse_id)
      LEFT JOIN allotment_line al ON al.vehicle_unit_id = vu.vehicle_unit_id AND al.is_active = TRUE
      LEFT JOIN allotment a ON a.allotment_id = al.allotment_id
      LEFT JOIN booking bk ON bk.booking_id = a.booking_id
      LEFT JOIN customer c ON c.customer_id = COALESCE(bk.customer_id, vu.custody_customer_id)
      LEFT JOIN delivery d ON d.vehicle_unit_id = vu.vehicle_unit_id
      WHERE COALESCE(pu.vin_number, vu.chassis_number) IS NOT NULL
        AND (
          $1 = ''
          OR ($2 IN ('ALL', 'VIN') AND COALESCE(pu.vin_number, vu.chassis_number) ILIKE $3)
          OR ($2 IN ('ALL', 'BATCH') AND b.batch_code ILIKE $3)
          OR ($2 IN ('ALL', 'SHIPMENT') AND s.shipment_number ILIKE $3)
          OR ($2 IN ('ALL', 'ORDER') AND po.order_number ILIKE $3)
          OR ($2 IN ('ALL', 'CUSTOMER') AND c.full_name ILIKE $3)
          OR ($2 IN ('ALL', 'SERIAL') AND EXISTS (
            SELECT 1 FROM vehicle_component_assignment vca
            WHERE vca.vin_number = COALESCE(pu.vin_number, vu.chassis_number)
              AND vca.serial_number ILIKE $3
          ))
        )
      ORDER BY COALESCE(pu.vin_number, vu.chassis_number), pu.created_at DESC NULLS LAST
      LIMIT 100
      `,
      [q, searchType, like],
    );

    let componentMatches: any[] = [];
    if (q && (searchType === 'ALL' || searchType === 'SERIAL')) {
      componentMatches = await this.dataSource.query(
        `
        SELECT vca.*, pi.item_code, pi.item_name
        FROM vehicle_component_assignment vca
        JOIN product_item pi ON pi.item_id = vca.component_item_id
        WHERE vca.serial_number ILIKE $1
        ORDER BY vca.installed_at DESC
        LIMIT 50
        `,
        [like],
      );
    }

    return { vehicles, componentMatches };
  }

  // =========================================================================
  // 3.5 & 3.6 Component Installation, Removal & Replacement
  // =========================================================================
  async installComponent(
    dto: {
      vinNumber: string;
      serialId?: string;
      serialNumber?: string;
      componentItemId?: string;
      componentCategory?: string;
      jobCardId?: string;
      orderId?: string;
      consumptionId?: string;
      remarks?: string;
    },
    userId: number,
  ) {
    const vin = dto.vinNumber?.trim();
    if (!vin) throw new BadRequestException('VIN / chassis number is required');
    if (!dto.serialId && !dto.serialNumber?.trim()) {
      throw new BadRequestException('Component serial ID or serial number is required');
    }

    return this.dataSource.transaction(async (manager) => {
      const serial = dto.serialId
        ? await manager.findOne(CkdSkdSerial, {
            where: { serialId: dto.serialId },
            lock: { mode: 'pessimistic_write' },
          })
        : await manager.findOne(CkdSkdSerial, {
            where: { serialNumber: dto.serialNumber!.trim() },
            lock: { mode: 'pessimistic_write' },
          });

      if (!serial) {
        throw new NotFoundException('Component serial not found in inventory serial registry');
      }

      if (dto.componentItemId && String(serial.itemId) !== String(dto.componentItemId)) {
        throw new BadRequestException(
          `Serial ${serial.serialNumber} belongs to product #${serial.itemId}, not #${dto.componentItemId}`,
        );
      }

      if (
        serial.serialStatus !== SerialStatus.AVAILABLE &&
        serial.serialStatus !== SerialStatus.RECEIVED &&
        serial.serialStatus !== SerialStatus.RESERVED
      ) {
        throw new BadRequestException(
          `Serial ${serial.serialNumber} is currently ${serial.serialStatus} and cannot be installed`,
        );
      }

      if (serial.warehouseId) {
        const whRows = await manager.query(
          `SELECT warehouse_classification, warehouse_name FROM warehouse WHERE warehouse_id = $1`,
          [serial.warehouseId],
        );
        if (whRows[0]?.warehouse_classification === 'BONDED') {
          throw new BadRequestException(
            `Serial ${serial.serialNumber} is in bonded warehouse "${whRows[0].warehouse_name}" and cannot be installed`,
          );
        }
      }

      const existingActive = await manager.findOne(VehicleComponentAssignment, {
        where: { serialId: serial.serialId, status: ComponentAssignmentStatus.ACTIVE },
      });
      if (existingActive) {
        throw new BadRequestException(
          `Serial ${serial.serialNumber} is already actively installed in VIN ${existingActive.vinNumber}`,
        );
      }

      const prodUnit = await manager.findOne(ProductionUnit, { where: { vinNumber: vin } });
      const vehUnit = await manager.findOne(VehicleUnit, { where: { chassisNumber: vin } });
      if (!prodUnit && !vehUnit) {
        throw new NotFoundException(`No vehicle or production unit found for VIN ${vin}`);
      }

      const cfg = await manager.findOne(ComponentTraceabilityConfig, {
        where: { itemId: serial.itemId },
      });
      const category = (dto.componentCategory || cfg?.componentCategory || serial.serialType || 'COMPONENT')
        .toUpperCase();

      serial.serialStatus = SerialStatus.INSTALLED;
      if (vehUnit) serial.vehicleUnitId = vehUnit.vehicleUnitId;
      await manager.save(CkdSkdSerial, serial);

      const assignment = manager.create(VehicleComponentAssignment, {
        productionUnitId: prodUnit?.productionUnitId,
        vehicleUnitId: vehUnit?.vehicleUnitId || prodUnit?.vehicleUnitId,
        vinNumber: vin,
        componentItemId: serial.itemId,
        componentCategory: category,
        serialId: serial.serialId,
        serialNumber: serial.serialNumber,
        batchId: serial.batchId,
        orderId: dto.orderId || prodUnit?.orderId,
        jobCardId: dto.jobCardId,
        consumptionId: dto.consumptionId,
        status: ComponentAssignmentStatus.ACTIVE,
        installedBy: userId,
        remarks: dto.remarks,
      });
      const saved = await manager.save(VehicleComponentAssignment, assignment);

      await this.recordLifecycleEvent(
        {
          vinNumber: vin,
          productionUnitId: prodUnit?.productionUnitId,
          vehicleUnitId: vehUnit?.vehicleUnitId || prodUnit?.vehicleUnitId,
          eventType: 'COMPONENT_INSTALLED',
          sourceModule: 'VEHICLE_HISTORY',
          sourceEntityType: 'vehicle_component_assignment',
          sourceEntityId: saved.assignmentId,
          performedBy: userId,
          stageOrLocation: category,
          outcomeStatus: 'ACTIVE',
          remarks: `Installed ${category} serial ${serial.serialNumber}`,
          metadataJson: { serialId: serial.serialId, serialNumber: serial.serialNumber, category },
        },
        manager,
      );

      await this.auditService.log({
        entityType: 'VEHICLE_COMPONENT_ASSIGNMENT',
        entityId: saved.assignmentId,
        action: 'INSERT',
        changedBy: userId,
        newValue: { vin, serialNumber: serial.serialNumber, category },
      });

      return saved;
    });
  }

  async removeComponent(
    assignmentId: string,
    dto: { reason: string; condition: ComponentRemovalCondition; remarks?: string },
    userId: number,
  ) {
    if (!dto.reason?.trim()) throw new BadRequestException('Removal reason is required');
    if (!dto.condition) throw new BadRequestException('Removal condition is required');

    return this.dataSource.transaction(async (manager) => {
      const existing = await manager.findOne(VehicleComponentAssignment, {
        where: { assignmentId },
      });
      if (!existing) throw new NotFoundException(`Component assignment #${assignmentId} not found`);
      if (existing.status !== ComponentAssignmentStatus.ACTIVE) {
        throw new BadRequestException(`Component assignment #${assignmentId} is already ${existing.status}`);
      }

      const cfg = await manager.findOne(ComponentTraceabilityConfig, {
        where: { itemId: existing.componentItemId },
      });
      if (cfg && !cfg.replacementAllowed) {
        throw new BadRequestException(`Replacement/removal is disabled for ${existing.componentCategory}`);
      }

      existing.status = ComponentAssignmentStatus.REMOVED;
      existing.removedBy = userId;
      existing.removedAt = new Date();
      existing.removalReason = dto.reason.trim();
      existing.removalCondition = dto.condition;
      if (dto.remarks) existing.remarks = dto.remarks;
      await manager.save(VehicleComponentAssignment, existing);

      const nextSerialStatus =
        dto.condition === ComponentRemovalCondition.SERVICEABLE
          ? SerialStatus.AVAILABLE
          : dto.condition === ComponentRemovalCondition.RETURNED_TO_SUPPLIER
          ? SerialStatus.RETURNED
          : SerialStatus.REJECTED;

      await manager.update(CkdSkdSerial, { serialId: existing.serialId }, { serialStatus: nextSerialStatus });

      await this.recordLifecycleEvent(
        {
          vinNumber: existing.vinNumber,
          productionUnitId: existing.productionUnitId,
          vehicleUnitId: existing.vehicleUnitId,
          eventType: 'COMPONENT_REMOVED',
          sourceModule: 'VEHICLE_HISTORY',
          sourceEntityType: 'vehicle_component_assignment',
          sourceEntityId: existing.assignmentId,
          performedBy: userId,
          stageOrLocation: existing.componentCategory,
          outcomeStatus: dto.condition,
          remarks: `Removed ${existing.componentCategory} serial ${existing.serialNumber}: ${dto.reason.trim()}`,
          metadataJson: { serialNumber: existing.serialNumber, condition: dto.condition },
        },
        manager,
      );

      return existing;
    });
  }

  async replaceComponent(
    assignmentId: string,
    dto: {
      reason: string;
      condition: ComponentRemovalCondition;
      newSerialId?: string;
      newSerialNumber?: string;
      jobCardId?: string;
      remarks?: string;
    },
    userId: number,
  ) {
    if (!dto.reason?.trim()) throw new BadRequestException('Replacement reason is required');
    if (!dto.newSerialId && !dto.newSerialNumber?.trim()) {
      throw new BadRequestException('Replacement component serial is required');
    }

    const oldRec = await this.removeComponent(
      assignmentId,
      { reason: dto.reason, condition: dto.condition, remarks: dto.remarks },
      userId,
    );

    const newRec = await this.installComponent(
      {
        vinNumber: oldRec.vinNumber,
        serialId: dto.newSerialId,
        serialNumber: dto.newSerialNumber,
        componentItemId: oldRec.componentItemId,
        componentCategory: oldRec.componentCategory,
        jobCardId: dto.jobCardId || oldRec.jobCardId,
        orderId: oldRec.orderId,
        remarks: dto.remarks || `Replaced ${oldRec.serialNumber}`,
      },
      userId,
    );

    await this.assignmentRepo.update(
      { assignmentId: oldRec.assignmentId },
      { status: ComponentAssignmentStatus.REPLACED, replacementAssignmentId: newRec.assignmentId },
    );

    return {
      removedAssignment: await this.assignmentRepo.findOne({ where: { assignmentId: oldRec.assignmentId } }),
      installedAssignment: newRec,
    };
  }

  // =========================================================================
  // 3.12 Warranty & After-Sales Integration Contract
  // =========================================================================
  async addWarrantyServiceRecord(
    dto: {
      vinNumber: string;
      recordType: 'WARRANTY_POLICY' | 'WARRANTY_CLAIM' | 'SERVICE_ORDER';
      referenceNumber: string;
      startDate?: string;
      endDate?: string;
      policyName?: string;
      dealerOrServiceCenter?: string;
      faultDescription?: string;
      replacedSerialNumber?: string;
      partsConsumed?: string;
      repairDetails?: string;
      technicianName?: string;
      disposition?: string;
    },
    userId: number,
  ) {
    const vin = dto.vinNumber?.trim();
    if (!vin || !dto.referenceNumber?.trim()) {
      throw new BadRequestException('VIN and reference number are required');
    }
    const vehUnit = await this.vehicleUnitRepo.findOne({ where: { chassisNumber: vin } });
    const prodUnit = await this.prodUnitRepo.findOne({ where: { vinNumber: vin } });

    const rec = this.warrantyRepo.create({
      vinNumber: vin,
      vehicleUnitId: vehUnit?.vehicleUnitId || prodUnit?.vehicleUnitId,
      recordType: dto.recordType,
      referenceNumber: dto.referenceNumber.trim(),
      startDate: dto.startDate,
      endDate: dto.endDate,
      policyName: dto.policyName,
      dealerOrServiceCenter: dto.dealerOrServiceCenter,
      faultDescription: dto.faultDescription,
      replacedSerialNumber: dto.replacedSerialNumber,
      partsConsumed: dto.partsConsumed,
      repairDetails: dto.repairDetails,
      technicianName: dto.technicianName,
      disposition: dto.disposition,
      createdBy: userId,
    });
    const saved = await this.warrantyRepo.save(rec);

    await this.recordLifecycleEvent({
      vinNumber: vin,
      productionUnitId: prodUnit?.productionUnitId,
      vehicleUnitId: vehUnit?.vehicleUnitId || prodUnit?.vehicleUnitId,
      eventType: dto.recordType,
      sourceModule: 'WARRANTY_SERVICE',
      sourceEntityType: 'vehicle_warranty_service_ref',
      sourceEntityId: saved.recordId,
      performedBy: userId,
      stageOrLocation: dto.dealerOrServiceCenter || 'Service Center',
      outcomeStatus: dto.disposition || 'RECORDED',
      remarks: `${dto.recordType}: ${dto.referenceNumber}${dto.faultDescription ? ` — ${dto.faultDescription}` : ''}`,
    });

    return saved;
  }

  // =========================================================================
  // 3.1 – 3.14 Consolidated 10-Tab Digital Vehicle Profile
  // =========================================================================
  async getVehicleProfileByVin(vinInput: string) {
    const vin = vinInput.trim();
    const prodUnits = await this.dataSource.query(
      `
      SELECT pu.*, po.order_number, po.status AS order_status, po.planned_start_date,
             po.planned_completion_date, po.actual_start_date AS order_actual_start,
             po.actual_completion_date AS order_actual_completion, po.warehouse_id AS order_warehouse_id,
             w.warehouse_name AS order_warehouse_name,
             b.batch_code, b.kit_type, b.shipment_id,
             pi.item_code, pi.item_name, pi.item_type AS vehicle_type, pi.model, pi.colour
      FROM production_unit pu
      LEFT JOIN production_order po ON po.order_id = pu.order_id
      LEFT JOIN warehouse w ON w.warehouse_id = po.warehouse_id
      LEFT JOIN ckd_skd_batch b ON b.batch_id = pu.batch_id
      LEFT JOIN product_item pi ON pi.item_id = pu.item_id
      WHERE pu.vin_number = $1
      ORDER BY pu.created_at DESC
      LIMIT 1
      `,
      [vin],
    );
    const pu = prodUnits[0] || null;

    const vehUnits = await this.dataSource.query(
      `
      SELECT vu.*, w.warehouse_name AS current_warehouse_name, w.warehouse_classification,
             pi.item_code, pi.item_name, pi.item_type AS vehicle_type, pi.model, pi.colour,
             c.full_name AS custody_customer_name
      FROM vehicle_unit vu
      LEFT JOIN warehouse w ON w.warehouse_id = vu.current_warehouse_id
      LEFT JOIN product_item pi ON pi.item_id = vu.item_id
      LEFT JOIN customer c ON c.customer_id = vu.custody_customer_id
      WHERE vu.chassis_number = $1 OR ($2::bigint IS NOT NULL AND vu.vehicle_unit_id = $2::bigint)
      LIMIT 1
      `,
      [vin, pu?.vehicle_unit_id || null],
    );
    const vu = vehUnits[0] || null;

    if (!pu && !vu) {
      throw new NotFoundException(`No vehicle profile found for VIN ${vin}`);
    }

    const orderId = pu?.order_id || null;
    const prodUnitId = pu?.production_unit_id || null;
    const vehicleUnitId = vu?.vehicle_unit_id || pu?.vehicle_unit_id || null;
    const batchId = pu?.batch_id || null;

    // 3.2 Import & CKD/SKD History
    const importRows = batchId
      ? await this.dataSource.query(
          `
          SELECT b.batch_id, b.batch_code, b.kit_type, b.planned_quantity,
                 s.shipment_id, s.shipment_number, s.bill_of_lading_number AS bl_number,
                 s.ckd_skd_classification AS shipment_classification, s.current_stage AS shipment_status,
                 MIN(sup.supplier_name) AS supplier_name,
                 STRING_AGG(DISTINCT po.po_number, ', ') AS po_number
          FROM ckd_skd_batch b
          LEFT JOIN shipment s ON s.shipment_id = b.shipment_id
          LEFT JOIN shipment_line sl ON sl.shipment_id = s.shipment_id
          LEFT JOIN purchase_order_line pol ON pol.po_line_id = sl.po_line_id
          LEFT JOIN purchase_order po ON po.po_id = pol.po_id
          LEFT JOIN supplier sup ON sup.supplier_id = po.supplier_id
          WHERE b.batch_id = $1
          GROUP BY b.batch_id, b.batch_code, b.kit_type, b.planned_quantity,
                   s.shipment_id, s.shipment_number, s.bill_of_lading_number,
                   s.ckd_skd_classification, s.current_stage
          `,
          [batchId],
        )
      : [];

    const receipts = batchId
      ? await this.dataSource.query(
          `
          SELECT br.*, CONCAT('RCP-', sr.receipt_id) AS receipt_number, sr.received_at, w.warehouse_name, w.warehouse_classification
          FROM ckd_skd_batch_receipt br
          JOIN shipment_receipt sr ON sr.receipt_id = br.receipt_id
          LEFT JOIN warehouse w ON w.warehouse_id = sr.warehouse_id
          WHERE br.batch_id = $1
          ORDER BY sr.received_at DESC
          `,
          [batchId],
        )
      : [];

    const clearances = batchId
      ? await this.dataSource.query(
          `
          SELECT cc.*, ccl.cleared_quantity
          FROM customs_clearance_line ccl
          JOIN customs_clearance cc ON cc.clearance_id = ccl.clearance_id
          WHERE ccl.batch_id = $1
          ORDER BY cc.clearance_date DESC
          `,
          [batchId],
        )
      : [];

    // 3.5-3.7 Component Assignments & BOM/Batch Consumptions
    const componentAssignments = await this.assignmentRepo.find({
      where: { vinNumber: vin },
      relations: ['componentItem', 'serial', 'batch', 'installer', 'remover'],
      order: { installedAt: 'DESC' },
    });

    const bomAndConsumptions = orderId
      ? await this.dataSource.query(
          `
          SELECT pom.material_id, pom.component_item_id, pi.item_code, pi.item_name,
                 pom.qty_per_vehicle, pom.total_requirement, pom.is_serialized, pom.serial_type,
                 mc.consumption_id, mc.consumption_number, mc.consumed_quantity, mc.consumed_at,
                 mc.unit_id AS consumption_unit_id, mc.batch_id AS consumption_batch_id, b.batch_code
          FROM production_order_material pom
          JOIN product_item pi ON pi.item_id = pom.component_item_id
          LEFT JOIN material_consumption mc
            ON mc.order_id = pom.order_id AND mc.component_item_id = pom.component_item_id AND mc.status = 'POSTED'
          LEFT JOIN ckd_skd_batch b ON b.batch_id = mc.batch_id
          WHERE pom.order_id = $1 AND pom.is_current = TRUE
          ORDER BY pom.material_id ASC
          `,
          [orderId],
        )
      : [];

    // 3.8 Assembly & Labour (Package 4)
    const jobCards = prodUnitId
      ? await this.dataSource.query(
          `
          SELECT jc.*, st.stage_name, u.full_name AS assignee_name,
                 COALESCE(SUM(le.active_hours), 0) AS logged_labour_hours
          FROM job_card jc
          LEFT JOIN assembly_stage st ON st.stage_id = jc.stage_id
          LEFT JOIN app_user u ON u.user_id = jc.assigned_user_id
          LEFT JOIN job_card_labour_entry le ON le.job_card_id = jc.job_card_id AND le.approval_status <> 'REJECTED'
          WHERE jc.production_unit_id = $1
          GROUP BY jc.job_card_id, st.stage_name, u.full_name
          ORDER BY jc.sequence_no ASC
          `,
          [prodUnitId],
        )
      : [];

    // 3.9 Quality, Inspection & Rework (Package 5)
    const qualityInspections = prodUnitId
      ? await this.dataSource.query(
          `
          SELECT qi.id AS inspection_id, CONCAT('QI-', qi.id) AS inspection_number,
                 qi.outcome AS result, qi.outcome AS status, qi.remarks AS notes,
                 qi.inspected_at, qi.created_at,
                 qcv.name AS checkpoint_name, qcv.inspection_type AS checkpoint_type,
                 u.full_name AS inspector_name
          FROM quality_inspection qi
          LEFT JOIN quality_checkpoint_version qcv
            ON qcv.checkpoint_id = qi.checkpoint_id AND qcv.version = qi.version
          LEFT JOIN app_user u ON u.user_id = qi.inspector_id
          WHERE qi.unit_id = $1
          ORDER BY qi.inspected_at DESC NULLS LAST, qi.created_at DESC
          `,
          [prodUnitId],
        )
      : [];

    const qualityDefects = prodUnitId
      ? await this.dataSource.query(
          `
          SELECT qd.*
          FROM quality_defect qd
          JOIN quality_inspection qi ON qi.id = qd.inspection_id
          WHERE qi.unit_id = $1
          ORDER BY qd.created_at DESC
          `,
          [prodUnitId],
        )
      : [];

    const qualityReworks = prodUnitId
      ? await this.dataSource.query(
          `
          SELECT qr.id AS rework_id, CONCAT('RW-', qr.id) AS rework_number,
                 qr.instructions AS rework_instructions,
                 jc.status, u.full_name AS assigned_to_name
          FROM quality_rework qr
          JOIN quality_defect qd ON qd.id = qr.defect_id
          JOIN quality_inspection qi ON qi.id = qd.inspection_id
          LEFT JOIN job_card jc ON jc.job_card_id = qr.job_card_id
          LEFT JOIN app_user u ON u.user_id = jc.assigned_user_id
          WHERE qi.unit_id = $1
          ORDER BY qr.created_at DESC
          `,
          [prodUnitId],
        )
      : [];

    // 3.10 EOL & PDI
    const pdiInspections = vehicleUnitId
      ? await this.dataSource.query(
          `
          SELECT p.pdi_inspection_id AS pdi_id, p.inspected_at AS created_at,
                 'COMPLETED' AS overall_status, u.full_name AS inspector_name
          FROM pdi_inspection p
          LEFT JOIN app_user u ON u.user_id = p.inspected_by
          WHERE p.vehicle_unit_id = $1
          ORDER BY p.inspected_at DESC
          `,
          [vehicleUnitId],
        )
      : [];

    // 3.11 Sales, Allotment, Invoice & Delivery
    const salesAndDelivery = vehicleUnitId
      ? await this.dataSource.query(
          `
          SELECT al.allotment_line_id, a.allotment_number, a.status AS allotment_status, a.requested_at AS allotted_at,
                 c.customer_id, c.full_name AS customer_name, c.customer_type,
                 si.invoice_id, si.invoice_number, si.status AS invoice_status, si.gross_total AS total_amount,
                 d.delivery_id, d.delivery_number, d.status AS delivery_status, d.delivery_date AS dispatched_at, d.delivered_at
          FROM allotment_line al
          JOIN allotment a ON a.allotment_id = al.allotment_id
          LEFT JOIN booking bk ON bk.booking_id = a.booking_id
          LEFT JOIN customer c ON c.customer_id = bk.customer_id
          LEFT JOIN sales_invoice si ON si.vehicle_unit_id = al.vehicle_unit_id
          LEFT JOIN delivery d ON d.vehicle_unit_id = al.vehicle_unit_id
          WHERE al.vehicle_unit_id = $1
          ORDER BY al.created_at DESC
          LIMIT 5
          `,
          [vehicleUnitId],
        )
      : [];

    // 3.12 Warranty & Service
    const warrantyRecords = await this.warrantyRepo.find({
      where: { vinNumber: vin },
      order: { eventDate: 'DESC' },
    });

    // 2.3 & 3.14 Complete Lifecycle Timeline
    const lifecycleEvents = await this.eventRepo.find({
      where: { vinNumber: vin },
      relations: ['actor'],
      order: { eventAt: 'DESC' },
    });

    // Derive unified lifecycle status
    const latestDelivery = salesAndDelivery[0];
    let lifecycleStatus = 'PLANNED';
    if (warrantyRecords.some((w) => w.recordType === 'SERVICE_ORDER' || w.recordType === 'WARRANTY_CLAIM')) {
      lifecycleStatus = 'IN_SERVICE';
    } else if (latestDelivery?.delivery_status === 'DELIVERED' || vu?.current_status === 'DELIVERED') {
      lifecycleStatus = 'DELIVERED';
    } else if (latestDelivery?.delivery_status === 'DISPATCHED' || latestDelivery?.delivery_status === 'IN_TRANSIT') {
      lifecycleStatus = 'DISPATCHED';
    } else if (vu?.current_status === 'RESERVED' || vu?.current_status === 'ALLOTTED') {
      lifecycleStatus = 'RESERVED';
    } else if (vu && (vu.current_status === 'AVAILABLE_FOR_SALE' || vu.current_status === 'RECEIVED')) {
      lifecycleStatus = 'FINISHED_GOODS';
    } else if (vu?.hold_for_inspection || qualityInspections.some((qi: any) => qi.status === 'HOLD' || qi.result === 'FAIL')) {
      lifecycleStatus = 'QUALITY_HOLD';
    } else if (pu?.status === 'COMPLETED') {
      lifecycleStatus = 'PRODUCTION_COMPLETED';
    } else if (pu?.status === 'IN_PRODUCTION' || jobCards.some((jc: any) => jc.status === 'IN_PROGRESS')) {
      lifecycleStatus = 'IN_PRODUCTION';
    }

    const activeJc = jobCards.find((jc: any) => ['IN_PROGRESS', 'ON_HOLD'].includes(jc.status))
      || jobCards.find((jc: any) => ['ASSIGNED', 'PENDING'].includes(jc.status));
    const currentStage = activeJc?.stage_name || activeJc?.operation_name || (pu?.status === 'COMPLETED' ? 'Completed' : 'Planned');

    const latestQi = qualityInspections[0];
    const currentQualityStatus = vu?.hold_for_inspection
      ? 'QUALITY_HOLD'
      : latestQi?.result || latestQi?.status || 'PENDING';

    // Synthesize timeline entries from source modules + append-only events
    const timeline: any[] = lifecycleEvents.map((e) => ({
      id: `EV-${e.eventId}`,
      eventAt: e.eventAt,
      eventType: e.eventType,
      sourceModule: e.sourceModule,
      sourceEntityId: e.sourceEntityId,
      stageOrLocation: e.stageOrLocation,
      outcomeStatus: e.outcomeStatus,
      actor: e.actor?.fullName || null,
      remarks: e.remarks,
    }));

    if (pu?.assigned_at) {
      timeline.push({
        id: `PU-VIN-${pu.production_unit_id}`,
        eventAt: pu.assigned_at,
        eventType: 'VIN_ASSIGNED',
        sourceModule: 'PRODUCTION',
        sourceEntityId: pu.order_number,
        stageOrLocation: pu.order_warehouse_name,
        outcomeStatus: 'VIN_ASSIGNED',
        actor: null,
        remarks: `Assigned VIN ${vin} to production unit ${pu.unit_code}`,
      });
    }
    for (const jc of jobCards) {
      if (jc.actual_end_at) {
        timeline.push({
          id: `JC-DONE-${jc.job_card_id}`,
          eventAt: jc.actual_end_at,
          eventType: 'JOB_CARD_COMPLETED',
          sourceModule: 'ASSEMBLY',
          sourceEntityId: jc.job_card_number,
          stageOrLocation: jc.workstation || jc.stage_name,
          outcomeStatus: jc.status,
          actor: jc.assignee_name,
          remarks: jc.completion_comments || `${jc.operation_code} — ${jc.operation_name}`,
        });
      }
    }
    for (const qi of qualityInspections) {
      timeline.push({
        id: `QI-${qi.inspection_id}`,
        eventAt: qi.inspected_at || qi.created_at,
        eventType: 'QUALITY_INSPECTION',
        sourceModule: 'QUALITY',
        sourceEntityId: qi.inspection_number || qi.inspection_id,
        stageOrLocation: qi.checkpoint_name,
        outcomeStatus: qi.result || qi.status,
        actor: qi.inspector_name,
        remarks: qi.notes || qi.checkpoint_name,
      });
    }

    timeline.sort((a, b) => new Date(b.eventAt).getTime() - new Date(a.eventAt).getTime());

    return {
      overview: {
        vinNumber: vin,
        productionUnitId: prodUnitId,
        unitCode: pu?.unit_code || null,
        vehicleUnitId,
        itemId: pu?.item_id || vu?.item_id,
        itemCode: pu?.item_code || vu?.item_code,
        itemName: pu?.item_name || vu?.item_name,
        vehicleType: pu?.vehicle_type || vu?.vehicle_type,
        modelVariant: pu?.model || vu?.model,
        colour: pu?.colour || vu?.colour,
        orderId,
        orderNumber: pu?.order_number || null,
        batchId,
        batchCode: pu?.batch_code || null,
        productionDate: pu?.completed_at || pu?.order_actual_completion || null,
        currentProductionStage: currentStage,
        currentQualityStatus,
        currentWarehouse: vu?.current_warehouse_name || pu?.order_warehouse_name || null,
        finishedGoodsStatus: vu?.current_status || null,
        dispatchStatus: latestDelivery?.delivery_status || null,
        customerName: latestDelivery?.customer_name || vu?.custody_customer_name || null,
        lifecycleStatus,
      },
      importAndCkdHistory: {
        importSummary: importRows[0] || null,
        receipts,
        clearances,
      },
      componentConfiguration: {
        activeComponents: componentAssignments.filter((a) => a.status === ComponentAssignmentStatus.ACTIVE),
        componentHistory: componentAssignments,
        bomAndConsumptions,
      },
      assemblyHistory: {
        jobCards,
        totalLabourHours: Number(
          jobCards.reduce((s: number, jc: any) => s + Number(jc.logged_labour_hours || 0), 0).toFixed(2),
        ),
      },
      qualityAndRework: {
        inspections: qualityInspections,
        defects: qualityDefects,
        reworks: qualityReworks,
      },
      eolAndPdi: {
        pdiInspections,
        eolCheckpoints: qualityInspections.filter((qi: any) =>
          ['EOL', 'FINAL', 'PDI'].includes(String(qi.checkpoint_type || '').toUpperCase()),
        ),
      },
      finishedGoodsInventory: vu || null,
      salesDispatchDelivery: salesAndDelivery,
      warrantyAndService: warrantyRecords,
      timeline,
    };
  }
}
