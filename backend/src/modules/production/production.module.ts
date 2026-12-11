import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductionController } from './production.controller';
import { BomManagementService } from './services/bom-management.service';
import { ProductionPlanningService } from './services/production-planning.service';
import { ProductionOrderService } from './services/production-order.service';
import { MaterialAvailabilityService } from './services/material-availability.service';
import { ProductionPlan } from './entities/production-plan.entity';
import { ProductionPlanLine } from './entities/production-plan-line.entity';
import { ProductionPlanRevision } from './entities/production-plan-revision.entity';
import { ProductionOrder } from './entities/production-order.entity';
import { ProductionOrderMaterial } from './entities/production-order-material.entity';
import { ProductionOrderStatusHistory } from './entities/production-order-status-history.entity';
import { ProductionOrderException } from './entities/production-order-exception.entity';
import { MaterialReservation } from './entities/material-reservation.entity';
import { ProductionUnit } from './entities/production-unit.entity';
import { ProductionUnitVinHistory } from './entities/production-unit-vin-history.entity';
import { AssemblyOperationTemplate } from './entities/assembly-operation-template.entity';
import { JobCard } from './entities/job-card.entity';
import { Bom } from '../ckd-skd/entities/bom.entity';
import { BomLine } from '../ckd-skd/entities/bom-line.entity';
import { CkdSkdSerial } from '../ckd-skd/entities/ckd-skd-serial.entity';
import { ProductItem } from '../products/entities/product-item.entity';
import { UnitOfMeasure } from '../products/entities/unit-of-measure.entity';
import { Warehouse } from '../lookups/entities/warehouse.entity';
import { StockBalance } from '../inventory/entities/stock-balance.entity';
import { CkdSkdModule } from '../ckd-skd/ckd-skd.module';
import { InventoryModule } from '../inventory/inventory.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProductionPlan,
      ProductionPlanLine,
      ProductionPlanRevision,
      ProductionOrder,
      ProductionOrderMaterial,
      ProductionOrderStatusHistory,
      ProductionOrderException,
      MaterialReservation,
      ProductionUnit,
      ProductionUnitVinHistory,
      AssemblyOperationTemplate,
      JobCard,
      Bom,
      BomLine,
      CkdSkdSerial,
      ProductItem,
      UnitOfMeasure,
      Warehouse,
      StockBalance,
    ]),
    CkdSkdModule,
    InventoryModule,
    AuditModule,
  ],
  controllers: [ProductionController],
  providers: [
    BomManagementService,
    ProductionPlanningService,
    ProductionOrderService,
    MaterialAvailabilityService,
  ],
  exports: [
    BomManagementService,
    ProductionPlanningService,
    ProductionOrderService,
    MaterialAvailabilityService,
  ],
})
export class ProductionModule {}
