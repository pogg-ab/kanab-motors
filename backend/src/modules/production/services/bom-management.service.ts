import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Bom } from '../../ckd-skd/entities/bom.entity';
import { BomLine } from '../../ckd-skd/entities/bom-line.entity';
import { ProductItem } from '../../products/entities/product-item.entity';
import { UnitOfMeasure } from '../../products/entities/unit-of-measure.entity';
import { ProductionOrderMaterial } from '../entities/production-order-material.entity';
import { AuditService } from '../../audit/audit.service';

export interface BomLineInput {
  componentItemId: string;
  requiredQuantity: number;
  uomId?: number;
  specification?: string;
  isOptional?: boolean;
  wastagePercent?: number;
  isCritical?: boolean;
  applicableVariant?: string;
  isSerialized?: boolean;
  serialType?: string;
}

export interface SaveBomDto {
  bomCode?: string;
  itemId: string;
  version?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  notes?: string;
  lines: BomLineInput[];
}

@Injectable()
export class BomManagementService {
  constructor(
    @InjectRepository(Bom) private readonly bomRepo: Repository<Bom>,
    @InjectRepository(BomLine) private readonly bomLineRepo: Repository<BomLine>,
    @InjectRepository(ProductItem) private readonly productRepo: Repository<ProductItem>,
    @InjectRepository(UnitOfMeasure) private readonly uomRepo: Repository<UnitOfMeasure>,
    @InjectRepository(ProductionOrderMaterial)
    private readonly orderMaterialRepo: Repository<ProductionOrderMaterial>,
    private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
  ) {}

  async listBoms(filters?: { itemId?: string; status?: string }) {
    const qb = this.bomRepo
      .createQueryBuilder('b')
      .leftJoinAndSelect('b.item', 'item')
      .leftJoinAndSelect('b.creator', 'creator')
      .leftJoinAndSelect('b.approver', 'approver')
      .leftJoinAndSelect('b.lines', 'lines')
      .leftJoinAndSelect('lines.componentItem', 'componentItem')
      .leftJoinAndSelect('lines.uom', 'uom')
      .orderBy('b.createdAt', 'DESC');

    if (filters?.itemId) {
      qb.andWhere('b.itemId = :itemId', { itemId: filters.itemId });
    }
    if (filters?.status && filters.status !== 'ALL') {
      qb.andWhere('b.status = :status', { status: filters.status });
    }

    return qb.getMany();
  }

  async getBomById(bomId: string) {
    const bom = await this.bomRepo.findOne({
      where: { bomId },
      relations: ['item', 'creator', 'approver', 'lines', 'lines.componentItem', 'lines.uom'],
    });
    if (!bom) throw new NotFoundException(`BOM #${bomId} not found`);
    return bom;
  }

  private async validateBomLines(lines: BomLineInput[]) {
    if (!lines || lines.length === 0) {
      throw new BadRequestException('BOM must contain at least one component line');
    }

    const seenKeys = new Set<string>();
    for (const line of lines) {
      const qty = Number(line.requiredQuantity);
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new BadRequestException('All BOM component required quantities must be greater than zero');
      }
      const wastage = Number(line.wastagePercent || 0);
      if (wastage < 0 || wastage > 100) {
        throw new BadRequestException('Wastage percentage must be between 0 and 100');
      }

      const comp = await this.productRepo.findOne({ where: { itemId: line.componentItemId } });
      if (!comp) {
        throw new NotFoundException(`Component product #${line.componentItemId} not found`);
      }
      if (!comp.isActive) {
        throw new BadRequestException(`Component product ${comp.itemCode} is inactive and cannot be used in a BOM`);
      }
      if (comp.usageType === 'SALES_ONLY') {
        throw new BadRequestException(
          `Component product ${comp.itemCode} is configured as SALES_ONLY and is not eligible for assembly`,
        );
      }

      const uomId = line.uomId || comp.uomId;
      const uom = await this.uomRepo.findOne({ where: { uomId } });
      if (!uom) {
        throw new BadRequestException(`Invalid Unit of Measure #${uomId} for component ${comp.itemCode}`);
      }

      const dedupKey = `${line.componentItemId}::${(line.specification || '').trim().toLowerCase()}::${(line.applicableVariant || '').trim().toLowerCase()}`;
      if (seenKeys.has(dedupKey)) {
        throw new BadRequestException(
          `Duplicate BOM component line for ${comp.itemCode}. Differentiate by specification or variant if multiple lines are needed.`,
        );
      }
      seenKeys.add(dedupKey);
    }
  }

  async createBom(dto: SaveBomDto, userId: number) {
    const vehicle = await this.productRepo.findOne({ where: { itemId: dto.itemId } });
    if (!vehicle) throw new NotFoundException(`Vehicle model #${dto.itemId} not found`);
    if (!vehicle.isActive) {
      throw new BadRequestException(`Vehicle model ${vehicle.itemCode} is inactive`);
    }

    await this.validateBomLines(dto.lines);

    const version = dto.version?.trim() || '1.0';
    const bomCode =
      dto.bomCode?.trim() ||
      `BOM-${vehicle.itemCode}-V${version.replace(/[^a-zA-Z0-9.]/g, '')}-${Date.now().toString().slice(-4)}`;

    const savedId = await this.dataSource.transaction(async (manager) => {
      const bom = manager.create(Bom, {
        bomCode,
        itemId: dto.itemId,
        version,
        status: 'DRAFT',
        effectiveFrom: dto.effectiveFrom || undefined,
        effectiveTo: dto.effectiveTo || undefined,
        notes: dto.notes,
        createdBy: userId,
      });
      const savedBom = await manager.save(bom);

      for (const l of dto.lines) {
        const comp = await manager.findOne(ProductItem, { where: { itemId: l.componentItemId } });
        const line = manager.create(BomLine, {
          bomId: savedBom.bomId,
          componentItemId: l.componentItemId,
          requiredQuantity: Number(l.requiredQuantity),
          uomId: l.uomId || comp!.uomId,
          specification: l.specification?.trim() || undefined,
          isOptional: Boolean(l.isOptional),
          wastagePercent: Number(l.wastagePercent || 0),
          isCritical: Boolean(l.isCritical),
          applicableVariant: l.applicableVariant?.trim() || undefined,
          isSerialized: Boolean(l.isSerialized),
          serialType: l.serialType || undefined,
        });
        await manager.save(line);
      }

      return savedBom.bomId;
    });

    await this.auditService.log({
      entityType: 'BOM',
      entityId: savedId,
      action: 'INSERT',
      changedBy: userId,
      newValue: { bomCode, itemId: dto.itemId, version, status: 'DRAFT', lineCount: dto.lines.length },
    });

    return this.getBomById(savedId);
  }

  async updateDraftBom(bomId: string, dto: Partial<SaveBomDto>, userId: number) {
    const existing = await this.getBomById(bomId);
    if (existing.status !== 'DRAFT') {
      throw new ForbiddenException(
        `BOM ${existing.bomCode} is ${existing.status}. Approved or obsolete BOM versions cannot be edited; create a new version instead.`,
      );
    }

    if (dto.lines) {
      await this.validateBomLines(dto.lines);
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        Bom,
        { bomId },
        {
          version: dto.version?.trim() || existing.version,
          effectiveFrom: dto.effectiveFrom !== undefined ? dto.effectiveFrom : existing.effectiveFrom,
          effectiveTo: dto.effectiveTo !== undefined ? dto.effectiveTo : existing.effectiveTo,
          notes: dto.notes !== undefined ? dto.notes : existing.notes,
        },
      );

      if (dto.lines) {
        await manager.delete(BomLine, { bomId });
        for (const l of dto.lines) {
          const comp = await manager.findOne(ProductItem, { where: { itemId: l.componentItemId } });
          const line = manager.create(BomLine, {
            bomId,
            componentItemId: l.componentItemId,
            requiredQuantity: Number(l.requiredQuantity),
            uomId: l.uomId || comp!.uomId,
            specification: l.specification?.trim() || undefined,
            isOptional: Boolean(l.isOptional),
            wastagePercent: Number(l.wastagePercent || 0),
            isCritical: Boolean(l.isCritical),
            applicableVariant: l.applicableVariant?.trim() || undefined,
            isSerialized: Boolean(l.isSerialized),
            serialType: l.serialType || undefined,
          });
          await manager.save(line);
        }
      }
    });

    await this.auditService.log({
      entityType: 'BOM',
      entityId: bomId,
      action: 'UPDATE',
      changedBy: userId,
      oldValue: { version: existing.version, lineCount: existing.lines?.length },
      newValue: { version: dto.version || existing.version, lineCount: dto.lines?.length ?? existing.lines?.length },
    });

    return this.getBomById(bomId);
  }

  async createNewVersionFromBom(bomId: string, newVersion: string, userId: number) {
    const source = await this.getBomById(bomId);
    const versionStr = newVersion?.trim();
    if (!versionStr) {
      throw new BadRequestException('New BOM version string is required');
    }

    const dto: SaveBomDto = {
      itemId: source.itemId,
      version: versionStr,
      effectiveFrom: source.effectiveFrom,
      notes: source.notes ? `${source.notes} (Cloned from v${source.version})` : `Cloned from v${source.version}`,
      lines: (source.lines || []).map((l) => ({
        componentItemId: l.componentItemId,
        requiredQuantity: Number(l.requiredQuantity),
        uomId: l.uomId,
        specification: l.specification,
        isOptional: l.isOptional,
        wastagePercent: Number(l.wastagePercent || 0),
        isCritical: l.isCritical,
        applicableVariant: l.applicableVariant,
        isSerialized: l.isSerialized,
        serialType: l.serialType,
      })),
    };

    return this.createBom(dto, userId);
  }

  async approveBom(bomId: string, userId: number) {
    const bom = await this.getBomById(bomId);
    if (bom.status !== 'DRAFT') {
      throw new BadRequestException(`Only DRAFT BOMs can be approved (current status: ${bom.status})`);
    }
    if (!bom.lines || bom.lines.length === 0) {
      throw new BadRequestException('Cannot approve a BOM with zero component lines');
    }

    await this.bomRepo.update(
      { bomId },
      {
        status: 'APPROVED',
        approvedBy: userId,
        approvedAt: new Date(),
      },
    );

    await this.auditService.log({
      entityType: 'BOM',
      entityId: bomId,
      action: 'UPDATE',
      changedBy: userId,
      oldValue: { status: 'DRAFT' },
      newValue: { status: 'APPROVED', approvedBy: userId },
    });

    return this.getBomById(bomId);
  }

  async markBomObsolete(bomId: string, userId: number) {
    const bom = await this.getBomById(bomId);
    if (bom.status === 'OBSOLETE') {
      throw new BadRequestException('BOM is already obsolete');
    }
    await this.bomRepo.update({ bomId }, { status: 'OBSOLETE' });

    await this.auditService.log({
      entityType: 'BOM',
      entityId: bomId,
      action: 'UPDATE',
      changedBy: userId,
      oldValue: { status: bom.status },
      newValue: { status: 'OBSOLETE' },
    });

    return this.getBomById(bomId);
  }

  async compareBoms(bomIdA: string, bomIdB: string) {
    const [bomA, bomB] = await Promise.all([this.getBomById(bomIdA), this.getBomById(bomIdB)]);

    const mapLines = (bom: Bom) => {
      const m = new Map<string, BomLine>();
      for (const l of bom.lines || []) {
        const key = `${l.componentItemId}::${(l.specification || '').toLowerCase()}`;
        m.set(key, l);
      }
      return m;
    };

    const mapA = mapLines(bomA);
    const mapB = mapLines(bomB);
    const allKeys = new Set([...mapA.keys(), ...mapB.keys()]);

    const differences: any[] = [];
    for (const key of allKeys) {
      const a = mapA.get(key);
      const b = mapB.get(key);
      if (!a && b) {
        differences.push({
          changeType: 'ADDED',
          componentItemId: b.componentItemId,
          componentCode: b.componentItem?.itemCode,
          componentName: b.componentItem?.itemName,
          specification: b.specification || null,
          qtyA: null,
          qtyB: Number(b.requiredQuantity),
          wastageA: null,
          wastageB: Number(b.wastagePercent || 0),
        });
      } else if (a && !b) {
        differences.push({
          changeType: 'REMOVED',
          componentItemId: a.componentItemId,
          componentCode: a.componentItem?.itemCode,
          componentName: a.componentItem?.itemName,
          specification: a.specification || null,
          qtyA: Number(a.requiredQuantity),
          qtyB: null,
          wastageA: Number(a.wastagePercent || 0),
          wastageB: null,
        });
      } else if (a && b) {
        const changed =
          Number(a.requiredQuantity) !== Number(b.requiredQuantity) ||
          Number(a.wastagePercent || 0) !== Number(b.wastagePercent || 0) ||
          Boolean(a.isOptional) !== Boolean(b.isOptional) ||
          Boolean(a.isCritical) !== Boolean(b.isCritical);
        differences.push({
          changeType: changed ? 'MODIFIED' : 'UNCHANGED',
          componentItemId: a.componentItemId,
          componentCode: a.componentItem?.itemCode,
          componentName: a.componentItem?.itemName,
          specification: a.specification || null,
          qtyA: Number(a.requiredQuantity),
          qtyB: Number(b.requiredQuantity),
          wastageA: Number(a.wastagePercent || 0),
          wastageB: Number(b.wastagePercent || 0),
        });
      }
    }

    return {
      bomA: { bomId: bomA.bomId, bomCode: bomA.bomCode, version: bomA.version, status: bomA.status },
      bomB: { bomId: bomB.bomId, bomCode: bomB.bomCode, version: bomB.version, status: bomB.status },
      differences,
    };
  }

  /**
   * 2.4 BOM Explosion & Material Requirement Calculation
   * Aggregates repeated component + specification lines, applies wastage %,
   * and persists a revisioned snapshot for the production order.
   */
  async explodeBomForOrder(params: {
    orderId: string;
    bomId: string;
    plannedQuantity: number;
    userId: number;
  }) {
    const bom = await this.getBomById(params.bomId);
    if (!['APPROVED', 'ACTIVE'].includes(bom.status)) {
      throw new BadRequestException(`BOM ${bom.bomCode} must be APPROVED before explosion`);
    }

    // Aggregate identical component + specification, calculating wastage per line before combining
    const aggregated = new Map<
      string,
      {
        componentItemId: string;
        specification?: string;
        uomId: number;
        qtyPerVehicle: number;
        grossRequirement: number;
        wastageQuantity: number;
        isOptional: boolean;
        isCritical: boolean;
        isSerialized: boolean;
        serialType?: string;
      }
    >();

    for (const line of bom.lines || []) {
      const key = `${line.componentItemId}::${(line.specification || '').trim().toLowerCase()}`;
      const lineQty = Number(line.requiredQuantity);
      const lineGross = params.plannedQuantity * lineQty;
      const lineWastage = lineGross * (Number(line.wastagePercent || 0) / 100);
      const existing = aggregated.get(key);
      if (existing) {
        existing.qtyPerVehicle += lineQty;
        existing.grossRequirement += lineGross;
        existing.wastageQuantity += lineWastage;
        existing.isOptional = existing.isOptional && line.isOptional;
        existing.isCritical = existing.isCritical || line.isCritical;
        existing.isSerialized = existing.isSerialized || line.isSerialized;
      } else {
        aggregated.set(key, {
          componentItemId: line.componentItemId,
          specification: line.specification,
          uomId: line.uomId,
          qtyPerVehicle: lineQty,
          grossRequirement: lineGross,
          wastageQuantity: lineWastage,
          isOptional: Boolean(line.isOptional),
          isCritical: Boolean(line.isCritical),
          isSerialized: Boolean(line.isSerialized),
          serialType: line.serialType,
        });
      }
    }

    return this.dataSource.transaction(async (manager) => {
      const maxRevRow = await manager.query(
        `SELECT COALESCE(MAX(revision_no), 0) AS max_rev FROM production_order_material WHERE order_id = $1`,
        [params.orderId],
      );
      const nextRev = Number(maxRevRow[0]?.max_rev || 0) + 1;

      await manager.update(
        ProductionOrderMaterial,
        { orderId: params.orderId, isCurrent: true },
        { isCurrent: false },
      );

      const savedMaterials: ProductionOrderMaterial[] = [];
      for (const item of aggregated.values()) {
        const gross = Number(item.grossRequirement.toFixed(4));
        const wastageQty = Number(item.wastageQuantity.toFixed(4));
        const effectiveWastagePct = gross > 0 ? Number(((wastageQty / gross) * 100).toFixed(2)) : 0;
        const totalReq = Number((gross + wastageQty).toFixed(4));

        const mat = manager.create(ProductionOrderMaterial, {
          orderId: params.orderId,
          revisionNo: nextRev,
          isCurrent: true,
          componentItemId: item.componentItemId,
          specification: item.specification,
          uomId: item.uomId,
          qtyPerVehicle: item.qtyPerVehicle,
          plannedOrderQty: params.plannedQuantity,
          grossRequirement: gross,
          wastagePercent: effectiveWastagePct,
          wastageQuantity: wastageQty,
          totalRequirement: totalReq,
          isOptional: item.isOptional,
          isCritical: item.isCritical,
          isSerialized: item.isSerialized,
          serialType: item.serialType,
          calculatedBy: params.userId,
        });
        savedMaterials.push(await manager.save(mat));
      }

      return savedMaterials;
    });
  }
}
