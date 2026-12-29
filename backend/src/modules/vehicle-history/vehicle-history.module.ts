import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VehicleHistoryController } from './vehicle-history.controller';
import { VehicleHistoryService } from './vehicle-history.service';
import { ComponentTraceabilityConfig } from './entities/component-traceability-config.entity';
import { VehicleComponentAssignment } from './entities/vehicle-component-assignment.entity';
import { VehicleLifecycleEvent } from './entities/vehicle-lifecycle-event.entity';
import { VehicleWarrantyServiceRef } from './entities/vehicle-warranty-service-ref.entity';
import { CkdSkdSerial } from '../ckd-skd/entities/ckd-skd-serial.entity';
import { ProductItem } from '../products/entities/product-item.entity';
import { ProductionUnit } from '../production/entities/production-unit.entity';
import { VehicleUnit } from '../vehicles/entities/vehicle-unit.entity';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ComponentTraceabilityConfig,
      VehicleComponentAssignment,
      VehicleLifecycleEvent,
      VehicleWarrantyServiceRef,
      CkdSkdSerial,
      ProductItem,
      ProductionUnit,
      VehicleUnit,
    ]),
    AuditModule,
  ],
  controllers: [VehicleHistoryController],
  providers: [VehicleHistoryService],
  exports: [VehicleHistoryService],
})
export class VehicleHistoryModule {}
