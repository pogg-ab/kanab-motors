import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { PositiveBigIntIdPipe } from '../../common/pipes/positive-bigint-id.pipe';
import { VehicleHistoryService } from './vehicle-history.service';
import { ComponentRemovalCondition } from './entities/vehicle-component-assignment.entity';

@Controller('vehicle-history')
export class VehicleHistoryController {
  constructor(private readonly service: VehicleHistoryService) {}

  private getUserId(req: any): number {
    return req?.user?.userId || 1;
  }

  @Get('search')
  @RequirePermissions('VEHICLES_VIEW', 'PRODUCTION_VIEW', 'INVENTORY_VIEW')
  searchVehicles(
    @Query('q') q?: string,
    @Query('searchType') searchType?: string,
  ) {
    return this.service.searchVehicles({ q, searchType });
  }

  @Get('vin/:vin')
  @RequirePermissions('VEHICLES_VIEW', 'PRODUCTION_VIEW', 'INVENTORY_VIEW')
  getVehicleProfileByVin(@Param('vin') vin: string) {
    return this.service.getVehicleProfileByVin(vin);
  }

  @Get('traceability-config')
  @RequirePermissions('PRODUCTS_VIEW', 'PRODUCTION_VIEW', 'INVENTORY_VIEW')
  listTraceabilityConfigs() {
    return this.service.listTraceabilityConfigs();
  }

  @Put('traceability-config')
  @RequirePermissions('PRODUCTS_MANAGE', 'BOM_MANAGE', 'WAREHOUSES_MANAGE')
  upsertTraceabilityConfig(@Body() dto: any, @Req() req: any) {
    return this.service.upsertTraceabilityConfig(dto, this.getUserId(req));
  }

  @Post('components/install')
  @RequirePermissions('JOB_CARDS_MANAGE', 'INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  installComponent(@Body() dto: any, @Req() req: any) {
    return this.service.installComponent(dto, this.getUserId(req));
  }

  @Post('components/:assignmentId/remove')
  @RequirePermissions('JOB_CARDS_MANAGE', 'INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  removeComponent(
    @Param('assignmentId', PositiveBigIntIdPipe) assignmentId: string,
    @Body() dto: { reason: string; condition: ComponentRemovalCondition; remarks?: string },
    @Req() req: any,
  ) {
    return this.service.removeComponent(assignmentId, dto, this.getUserId(req));
  }

  @Post('components/:assignmentId/replace')
  @RequirePermissions('JOB_CARDS_MANAGE', 'INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  replaceComponent(
    @Param('assignmentId', PositiveBigIntIdPipe) assignmentId: string,
    @Body()
    dto: {
      reason: string;
      condition: ComponentRemovalCondition;
      newSerialId?: string;
      newSerialNumber?: string;
      jobCardId?: string;
      remarks?: string;
    },
    @Req() req: any,
  ) {
    return this.service.replaceComponent(assignmentId, dto, this.getUserId(req));
  }

  @Post('warranty-service')
  @RequirePermissions('VEHICLES_MANAGE', 'DELIVERIES_MANAGE', 'WAREHOUSES_MANAGE')
  addWarrantyServiceRecord(@Body() dto: any, @Req() req: any) {
    return this.service.addWarrantyServiceRecord(dto, this.getUserId(req));
  }
}
