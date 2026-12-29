import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductionController } from './production.controller';
import { MaterialExecutionController } from './material-execution.controller';
import { AssemblyOperationsController } from './assembly-operations.controller';
import { QualityControlController } from './quality-control.controller';
import { QualityControlService } from './services/quality-control.service';
import { BomManagementService } from './services/bom-management.service';
import { ProductionPlanningService } from './services/production-planning.service';
import { ProductionOrderService } from './services/production-order.service';
import { MaterialAvailabilityService } from './services/material-availability.service';
import { MaterialExecutionService } from './services/material-execution.service';
import { AssemblyOperationsService } from './services/assembly-operations.service';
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
import { AssemblyStage } from './entities/assembly-stage.entity';
import { AssemblyWorkstation } from './entities/assembly-workstation.entity';
import { AssemblyTeam } from './entities/assembly-team.entity';
import { AssemblyTeamMember } from './entities/assembly-team-member.entity';
import { JobCardStatusHistory } from './entities/job-card-status-history.entity';
import { JobCardAssignmentHistory } from './entities/job-card-assignment-history.entity';
import { JobCardWorkSession } from './entities/job-card-work-session.entity';
import { JobCardLabourEntry } from './entities/job-card-labour-entry.entity';
import { MaterialPickingList } from './entities/material-picking-list.entity';
import { MaterialPickingListLine } from './entities/material-picking-list-line.entity';
import { MaterialIssue } from './entities/material-issue.entity';
import { MaterialIssueLine } from './entities/material-issue-line.entity';
import { SatelliteStoreConfig } from './entities/satellite-store-config.entity';
import { LineSideTransfer } from './entities/line-side-transfer.entity';
import { LineSideTransferLine } from './entities/line-side-transfer-line.entity';
import { ToolCustody } from './entities/tool-custody.entity';
import { MaterialConsumption } from './entities/material-consumption.entity';
import { MaterialReturn } from './entities/material-return.entity';
import { MaterialLoss } from './entities/material-loss.entity';
import { MaterialMovementLog } from './entities/material-movement-log.entity';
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
      AssemblyStage,
      AssemblyWorkstation,
      AssemblyTeam,
      AssemblyTeamMember,
      JobCardStatusHistory,
      JobCardAssignmentHistory,
      JobCardWorkSession,
      JobCardLabourEntry,
      MaterialPickingList,
      MaterialPickingListLine,
      MaterialIssue,
      MaterialIssueLine,
      SatelliteStoreConfig,
      LineSideTransfer,
      LineSideTransferLine,
      ToolCustody,
      MaterialConsumption,
      MaterialReturn,
      MaterialLoss,
      MaterialMovementLog,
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
  controllers: [ProductionController, MaterialExecutionController, AssemblyOperationsController, QualityControlController],
  providers: [
    BomManagementService,
    ProductionPlanningService,
    ProductionOrderService,
    MaterialAvailabilityService,
    MaterialExecutionService,
    AssemblyOperationsService,
    QualityControlService,
  ],
  exports: [
    BomManagementService,
    ProductionPlanningService,
    ProductionOrderService,
    MaterialAvailabilityService,
    MaterialExecutionService,
  ],
})
export class ProductionModule {}
