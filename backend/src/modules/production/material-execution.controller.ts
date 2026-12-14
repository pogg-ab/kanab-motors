import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { MaterialExecutionService } from './services/material-execution.service';
import { ReturnCondition } from './entities/material-return.entity';
import { MaterialLossCategory } from './entities/material-loss.entity';

@Controller('production/wp3')
@UseGuards(AuthGuard('jwt'))
export class MaterialExecutionController {
  constructor(private readonly service: MaterialExecutionService) {}

  // 2.1 Requirements & Supplementary Materials
  @Get('orders/:orderId/materials-summary')
  getOrderMaterialSummary(@Param('orderId') orderId: string) {
    return this.service.getOrderMaterialSummary(orderId);
  }

  @Post('orders/:orderId/supplementary-materials')
  addSupplementaryMaterial(
    @Param('orderId') orderId: string,
    @Body()
    dto: {
      componentItemId: string;
      quantity: number;
      reason: string;
      specification?: string;
    },
    @Request() req: any,
  ) {
    return this.service.addSupplementaryMaterial(orderId, dto, req.user.userId);
  }

  // 2.2 Atomic Reservations
  @Get('reservations')
  listReservations(@Query('orderId') orderId?: string) {
    return this.service.listReservations(orderId);
  }

  @Post('orders/:orderId/reserve')
  reserveMaterialAtomic(
    @Param('orderId') orderId: string,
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
    return this.service.reserveMaterialAtomic(orderId, dto, req.user.userId);
  }

  // 2.3 Picking Lists
  @Get('picking-lists')
  listPickingLists(@Query('orderId') orderId?: string) {
    return this.service.listPickingLists(orderId);
  }

  @Post('picking-lists')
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
    return this.service.generatePickingList(dto, req.user.userId);
  }

  @Patch('picking-lists/:id/pick')
  updatePickingProgress(
    @Param('id') id: string,
    @Body() dto: { lines: Array<{ pickingLineId: string; pickedQuantity: number }> },
    @Request() req: any,
  ) {
    return this.service.updatePickingProgress(id, dto, req.user.userId);
  }

  @Post('picking-lists/:id/cancel')
  cancelPickingList(
    @Param('id') id: string,
    @Body() dto: { reason: string },
    @Request() req: any,
  ) {
    return this.service.cancelPickingList(id, dto.reason || 'Cancelled', req.user.userId);
  }

  // 2.4 Material Issuance & Reversal
  @Get('issues')
  listMaterialIssues(@Query('orderId') orderId?: string) {
    return this.service.listMaterialIssues(orderId);
  }

  @Post('issues')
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
    return this.service.issueMaterials(dto, req.user.userId);
  }

  @Post('issues/:id/reverse')
  reverseMaterialIssue(
    @Param('id') id: string,
    @Body() dto: { reason: string },
    @Request() req: any,
  ) {
    return this.service.reverseMaterialIssue(id, dto.reason || 'Reversed', req.user.userId);
  }

  // 2.5 Satellite Stores & Line-Side Transfers
  @Get('satellite-stores')
  listSatelliteStores() {
    return this.service.listSatelliteStores();
  }

  @Post('satellite-stores')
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
  createLineTransfer(@Body() dto: any, @Request() req: any) {
    return this.service.createLineTransfer(dto, req.user.userId);
  }

  @Patch('line-transfers/:id/advance')
  advanceLineTransfer(
    @Param('id') id: string,
    @Body() dto: any,
    @Request() req: any,
  ) {
    return this.service.advanceLineTransfer(id, dto, req.user.userId);
  }

  // 2.6 Tool Custody
  @Get('tools')
  listToolCustody() {
    return this.service.listToolCustody();
  }

  @Post('tools/issue')
  issueTool(@Body() dto: any, @Request() req: any) {
    return this.service.issueTool(dto, req.user.userId);
  }

  @Post('tools/:id/return')
  returnTool(
    @Param('id') id: string,
    @Body() dto: { returnCondition: string; remarks?: string },
    @Request() req: any,
  ) {
    return this.service.returnTool(id, dto, req.user.userId);
  }

  // 2.7 Consumption & Reversal
  @Get('consumptions')
  listConsumptions(@Query('orderId') orderId?: string) {
    return this.service.listConsumptions(orderId);
  }

  @Post('consumptions')
  recordConsumption(@Body() dto: any, @Request() req: any) {
    return this.service.recordConsumption(dto, req.user.userId);
  }

  @Post('consumptions/:id/reverse')
  reverseConsumption(
    @Param('id') id: string,
    @Body() dto: { reason: string },
    @Request() req: any,
  ) {
    return this.service.reverseConsumption(id, dto.reason || 'Reversed', req.user.userId);
  }

  // 2.8 Returns
  @Get('returns')
  listReturns(@Query('orderId') orderId?: string) {
    return this.service.listReturns(orderId);
  }

  @Post('returns')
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
    return this.service.returnUnusedMaterials(dto, req.user.userId);
  }

  // 2.9 Losses / Damage / Quarantine / Write-Off
  @Get('losses')
  listLosses(@Query('orderId') orderId?: string) {
    return this.service.listLosses(orderId);
  }

  @Post('losses')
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
    return this.service.reportMaterialLoss(dto, req.user.userId);
  }

  @Post('losses/:id/approve-writeoff')
  approveMaterialWriteOff(@Param('id') id: string, @Request() req: any) {
    return this.service.approveMaterialWriteOff(id, req.user.userId);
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
