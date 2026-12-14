import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  Request,
} from '@nestjs/common';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { PositiveBigIntIdPipe } from '../../common/pipes/positive-bigint-id.pipe';
import { MaterialExecutionService } from './services/material-execution.service';
import { ReturnCondition } from './entities/material-return.entity';
import { MaterialLossCategory } from './entities/material-loss.entity';

@Controller('production/wp3')
@RequirePermissions('PRODUCTION_ORDERS_VIEW', 'INVENTORY_VIEW')
export class MaterialExecutionController {
  constructor(private readonly service: MaterialExecutionService) {}

  private getUserId(req: any): number {
    return Number(req?.user?.userId || req?.user?.id || req?.user?.sub || 1);
  }

  // 2.1 Requirements & Supplementary Materials
  @Get('orders/:orderId/materials-summary')
  getOrderMaterialSummary(@Param('orderId', PositiveBigIntIdPipe) orderId: string) {
    return this.service.getOrderMaterialSummary(orderId);
  }

  @Post('orders/:orderId/supplementary-materials')
  @RequirePermissions('PRODUCTION_ORDERS_CREATE', 'INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  addSupplementaryMaterial(
    @Param('orderId', PositiveBigIntIdPipe) orderId: string,
    @Body()
    dto: {
      componentItemId: string;
      quantity: number;
      reason: string;
      specification?: string;
    },
    @Request() req: any,
  ) {
    return this.service.addSupplementaryMaterial(orderId, dto, this.getUserId(req));
  }

  // 2.2 Atomic Reservations
  @Get('reservations')
  listReservations(@Query('orderId') orderId?: string) {
    return this.service.listReservations(orderId);
  }

  @Post('orders/:orderId/reserve')
  @RequirePermissions('PRODUCTION_ORDERS_RELEASE', 'INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  reserveMaterialAtomic(
    @Param('orderId', PositiveBigIntIdPipe) orderId: string,
    @Body()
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
    @Request() req: any,
  ) {
    return this.service.reserveMaterialAtomic(orderId, dto, this.getUserId(req));
  }

  // 2.3 Picking Lists
  @Get('picking-lists')
  listPickingLists(@Query('orderId') orderId?: string) {
    return this.service.listPickingLists(orderId);
  }

  @Post('picking-lists')
  @RequirePermissions('PRODUCTION_ORDERS_RELEASE', 'INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  generatePickingList(
    @Body()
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
    @Request() req: any,
  ) {
    return this.service.generatePickingList(dto, this.getUserId(req));
  }

  @Patch('picking-lists/:id/pick')
  @RequirePermissions('INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  updatePickingProgress(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() dto: { lines: Array<{ pickingLineId: string; pickedQuantity: number }> },
    @Request() req: any,
  ) {
    return this.service.updatePickingProgress(id, dto, this.getUserId(req));
  }

  @Post('picking-lists/:id/cancel')
  @RequirePermissions('PRODUCTION_ORDERS_RELEASE', 'INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  cancelPickingList(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() dto: { reason: string },
    @Request() req: any,
  ) {
    return this.service.cancelPickingList(id, dto.reason || 'Cancelled', this.getUserId(req));
  }

  // 2.4 Material Issuance & Reversal
  @Get('issues')
  listMaterialIssues(@Query('orderId') orderId?: string) {
    return this.service.listMaterialIssues(orderId);
  }

  @Post('issues')
  @RequirePermissions('INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  issueMaterials(
    @Body()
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
    @Request() req: any,
  ) {
    return this.service.issueMaterials(dto, this.getUserId(req));
  }

  @Post('issues/:id/reverse')
  @RequirePermissions('INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  reverseMaterialIssue(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() dto: { reason: string },
    @Request() req: any,
  ) {
    return this.service.reverseMaterialIssue(id, dto.reason || 'Reversed', this.getUserId(req));
  }

  // 2.5 Satellite Stores & Line-Side Transfers
  @Get('satellite-stores')
  listSatelliteStores() {
    return this.service.listSatelliteStores();
  }

  @Post('satellite-stores')
  @RequirePermissions('WAREHOUSES_MANAGE', 'INVENTORY_MANAGE')
  upsertSatelliteStore(@Body() dto: any) {
    return this.service.upsertSatelliteStore(dto);
  }

  @Get('satellite-stores/replenishment-alerts')
  getReplenishmentAlerts() {
    return this.service.getReplenishmentAlerts();
  }

  @Get('line-transfers')
  listLineTransfers() {
    return this.service.listLineTransfers();
  }

  @Post('line-transfers')
  @RequirePermissions('INVENTORY_TRANSFER', 'INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  createLineTransfer(@Body() dto: any, @Request() req: any) {
    return this.service.createLineTransfer(dto, this.getUserId(req));
  }

  @Patch('line-transfers/:id/advance')
  @RequirePermissions('INVENTORY_TRANSFER', 'INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  advanceLineTransfer(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() dto: any,
    @Request() req: any,
  ) {
    return this.service.advanceLineTransfer(id, dto, this.getUserId(req));
  }

  // 2.6 Tool Custody
  @Get('tools')
  listToolCustody() {
    return this.service.listToolCustody();
  }

  @Post('tools/issue')
  @RequirePermissions('JOB_CARDS_MANAGE', 'INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  issueTool(@Body() dto: any, @Request() req: any) {
    return this.service.issueTool(dto, this.getUserId(req));
  }

  @Post('tools/:id/return')
  @RequirePermissions('JOB_CARDS_MANAGE', 'INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  returnTool(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() dto: { returnCondition: string; remarks?: string },
    @Request() req: any,
  ) {
    return this.service.returnTool(id, dto, this.getUserId(req));
  }

  // 2.7 Consumption & Reversal
  @Get('consumptions')
  listConsumptions(@Query('orderId') orderId?: string) {
    return this.service.listConsumptions(orderId);
  }

  @Post('consumptions')
  @RequirePermissions('JOB_CARDS_MANAGE', 'INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  recordConsumption(@Body() dto: any, @Request() req: any) {
    return this.service.recordConsumption(dto, this.getUserId(req));
  }

  @Post('consumptions/:id/reverse')
  @RequirePermissions('INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  reverseConsumption(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() dto: { reason: string },
    @Request() req: any,
  ) {
    return this.service.reverseConsumption(id, dto.reason || 'Reversed', this.getUserId(req));
  }

  // 2.8 Returns
  @Get('returns')
  listReturns(@Query('orderId') orderId?: string) {
    return this.service.listReturns(orderId);
  }

  @Post('returns')
  @RequirePermissions('INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  returnUnusedMaterials(
    @Body()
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
    @Request() req: any,
  ) {
    return this.service.returnUnusedMaterials(dto, this.getUserId(req));
  }

  // 2.9 Losses / Damage / Quarantine / Write-Off
  @Get('losses')
  listLosses(@Query('orderId') orderId?: string) {
    return this.service.listLosses(orderId);
  }

  @Post('losses')
  @RequirePermissions('INVENTORY_MANAGE', 'WAREHOUSES_MANAGE', 'JOB_CARDS_MANAGE')
  reportMaterialLoss(
    @Body()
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
    @Request() req: any,
  ) {
    return this.service.reportMaterialLoss(dto, this.getUserId(req));
  }

  @Post('losses/:id/approve-writeoff')
  @RequirePermissions('PRODUCTION_ORDERS_APPROVE', 'INVENTORY_MANAGE', 'WAREHOUSES_MANAGE')
  approveMaterialWriteOff(@Param('id', PositiveBigIntIdPipe) id: string, @Request() req: any) {
    return this.service.approveMaterialWriteOff(id, this.getUserId(req));
  }

  // 2.11 Movement History & 2.12 Reports
  @Get('movements')
  getMovementHistory(
    @Query('orderId') orderId?: string,
    @Query('componentItemId') componentItemId?: string,
    @Query('batchId') batchId?: string,
    @Query('serialId') serialId?: string,
    @Query('warehouseId') warehouseId?: string,
  ) {
    return this.service.getMovementHistory({
      orderId,
      componentItemId,
      batchId,
      serialId,
      warehouseId: warehouseId ? Number(warehouseId) : undefined,
    });
  }

  @Get('reports')
  getWp3Reports(@Query('orderId') orderId?: string) {
    return this.service.getWp3Reports(orderId);
  }
}
