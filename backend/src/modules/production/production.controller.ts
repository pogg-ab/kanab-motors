import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Body,
  Param,
  Query,
  Req,
} from '@nestjs/common';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { PositiveBigIntIdPipe } from '../../common/pipes/positive-bigint-id.pipe';
import { BomManagementService, SaveBomDto } from './services/bom-management.service';
import {
  ProductionPlanningService,
  CreateProductionPlanDto,
} from './services/production-planning.service';
import {
  ProductionOrderService,
  CreateProductionOrderDto,
} from './services/production-order.service';
import { MaterialAvailabilityService } from './services/material-availability.service';
import { ProductionOrderExceptionType } from './entities/production-order-exception.entity';
import { JobCardStatus } from './entities/job-card.entity';

@Controller('production')
export class ProductionController {
  constructor(
    private readonly bomService: BomManagementService,
    private readonly planningService: ProductionPlanningService,
    private readonly orderService: ProductionOrderService,
    private readonly availabilityService: MaterialAvailabilityService,
  ) {}

  private getUserId(req: any): number {
    return req?.user?.userId || 1;
  }

  // =========================================================================
  // 2.10 Dashboard
  // =========================================================================
  @Get('dashboard')
  @RequirePermissions('PRODUCTION_VIEW', 'INVENTORY_VIEW', 'REPORTS_VIEW')
  getDashboard() {
    return this.orderService.getDashboardSummary();
  }

  // =========================================================================
  // 2.3 BOM Management
  // =========================================================================
  @Get('boms')
  @RequirePermissions('BOM_VIEW', 'INVENTORY_VIEW', 'PRODUCTS_VIEW')
  listBoms(@Query('itemId') itemId?: string, @Query('status') status?: string) {
    return this.bomService.listBoms({ itemId, status });
  }

  @Get('boms/compare')
  @RequirePermissions('BOM_VIEW', 'INVENTORY_VIEW', 'PRODUCTS_VIEW')
  compareBoms(@Query('bomIdA') bomIdA: string, @Query('bomIdB') bomIdB: string) {
    return this.bomService.compareBoms(bomIdA, bomIdB);
  }

  @Get('boms/:id')
  @RequirePermissions('BOM_VIEW', 'INVENTORY_VIEW', 'PRODUCTS_VIEW')
  getBom(@Param('id', PositiveBigIntIdPipe) id: string) {
    return this.bomService.getBomById(id);
  }

  @Post('boms')
  @RequirePermissions('BOM_MANAGE', 'WAREHOUSES_MANAGE')
  createBom(@Body() dto: SaveBomDto, @Req() req: any) {
    return this.bomService.createBom(dto, this.getUserId(req));
  }

  @Put('boms/:id')
  @RequirePermissions('BOM_MANAGE', 'WAREHOUSES_MANAGE')
  updateBom(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() dto: Partial<SaveBomDto>,
    @Req() req: any,
  ) {
    return this.bomService.updateDraftBom(id, dto, this.getUserId(req));
  }

  @Post('boms/:id/new-version')
  @RequirePermissions('BOM_MANAGE', 'WAREHOUSES_MANAGE')
  createNewBomVersion(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() body: { version: string },
    @Req() req: any,
  ) {
    return this.bomService.createNewVersionFromBom(id, body.version, this.getUserId(req));
  }

  @Post('boms/:id/approve')
  @RequirePermissions('BOM_APPROVE', 'WAREHOUSES_MANAGE')
  approveBom(@Param('id', PositiveBigIntIdPipe) id: string, @Req() req: any) {
    return this.bomService.approveBom(id, this.getUserId(req));
  }

  @Post('boms/:id/obsolete')
  @RequirePermissions('BOM_APPROVE', 'WAREHOUSES_MANAGE')
  obsoleteBom(@Param('id', PositiveBigIntIdPipe) id: string, @Req() req: any) {
    return this.bomService.markBomObsolete(id, this.getUserId(req));
  }

  // =========================================================================
  // 2.1 Production Planning
  // =========================================================================
  @Get('plans')
  @RequirePermissions('PRODUCTION_PLANS_VIEW', 'INVENTORY_VIEW')
  listPlans(
    @Query('status') status?: string,
    @Query('warehouseId') warehouseId?: string,
    @Query('period') period?: string,
  ) {
    return this.planningService.listPlans({
      status,
      warehouseId: warehouseId ? Number(warehouseId) : undefined,
      period,
    });
  }

  @Get('plans/calendar')
  @RequirePermissions('PRODUCTION_PLANS_VIEW', 'INVENTORY_VIEW')
  getPlanCalendar(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.planningService.getCalendarTimeline(startDate, endDate);
  }

  @Get('plans/:id')
  @RequirePermissions('PRODUCTION_PLANS_VIEW', 'INVENTORY_VIEW')
  getPlan(@Param('id', PositiveBigIntIdPipe) id: string) {
    return this.planningService.getPlanById(id);
  }

  @Get('plans/:id/availability')
  @RequirePermissions('PRODUCTION_PLANS_VIEW', 'INVENTORY_VIEW')
  getPlanAvailability(@Param('id', PositiveBigIntIdPipe) id: string) {
    return this.availabilityService.analyzePlanAvailability(id);
  }

  @Post('plans')
  @RequirePermissions('PRODUCTION_PLANS_CREATE', 'WAREHOUSES_MANAGE')
  createPlan(@Body() dto: CreateProductionPlanDto, @Req() req: any) {
    return this.planningService.createPlan(dto, this.getUserId(req));
  }

  @Put('plans/:id')
  @RequirePermissions('PRODUCTION_PLANS_CREATE', 'WAREHOUSES_MANAGE')
  updatePlan(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() dto: Partial<CreateProductionPlanDto> & { changeSummary?: string },
    @Req() req: any,
  ) {
    return this.planningService.updatePlan(id, dto, this.getUserId(req));
  }

  @Post('plans/:id/submit')
  @RequirePermissions('PRODUCTION_PLANS_CREATE', 'WAREHOUSES_MANAGE')
  submitPlan(@Param('id', PositiveBigIntIdPipe) id: string, @Req() req: any) {
    return this.planningService.submitPlan(id, this.getUserId(req));
  }

  @Post('plans/:id/approve')
  @RequirePermissions('PRODUCTION_PLANS_APPROVE', 'WAREHOUSES_MANAGE')
  approvePlan(@Param('id', PositiveBigIntIdPipe) id: string, @Req() req: any) {
    return this.planningService.approvePlan(id, this.getUserId(req));
  }

  @Post('plans/:id/cancel')
  @RequirePermissions('PRODUCTION_PLANS_APPROVE', 'WAREHOUSES_MANAGE')
  cancelPlan(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() body: { reason: string },
    @Req() req: any,
  ) {
    return this.planningService.cancelPlan(id, body.reason, this.getUserId(req));
  }

  // =========================================================================
  // 2.2 - 2.10 Production Orders
  // =========================================================================
  @Get('orders')
  @RequirePermissions('PRODUCTION_ORDERS_VIEW', 'INVENTORY_VIEW')
  listOrders(
    @Query('status') status?: string,
    @Query('itemId') itemId?: string,
    @Query('planId') planId?: string,
    @Query('warehouseId') warehouseId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.orderService.listOrders({
      status,
      itemId,
      planId,
      warehouseId: warehouseId ? Number(warehouseId) : undefined,
      startDate,
      endDate,
    });
  }

  @Get('orders/:id')
  @RequirePermissions('PRODUCTION_ORDERS_VIEW', 'INVENTORY_VIEW')
  getOrder(@Param('id', PositiveBigIntIdPipe) id: string) {
    return this.orderService.getOrderById(id);
  }

  @Post('orders')
  @RequirePermissions('PRODUCTION_ORDERS_CREATE', 'WAREHOUSES_MANAGE')
  createOrder(@Body() dto: CreateProductionOrderDto, @Req() req: any) {
    return this.orderService.createOrder(dto, this.getUserId(req), req?.user);
  }

  @Post('orders/from-plan-line/:lineId')
  @RequirePermissions('PRODUCTION_ORDERS_CREATE', 'WAREHOUSES_MANAGE')
  createFromPlanLine(
    @Param('lineId', PositiveBigIntIdPipe) lineId: string,
    @Body() body: { quantity?: number },
    @Req() req: any,
  ) {
    return this.orderService.createFromPlanLine(lineId, body?.quantity, this.getUserId(req));
  }

  @Put('orders/:id')
  @RequirePermissions('PRODUCTION_ORDERS_CREATE', 'WAREHOUSES_MANAGE')
  updateOrder(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() dto: Partial<CreateProductionOrderDto>,
    @Req() req: any,
  ) {
    return this.orderService.updateOrder(id, dto, this.getUserId(req));
  }

  @Get('orders/:id/availability')
  @RequirePermissions('PRODUCTION_ORDERS_VIEW', 'INVENTORY_VIEW')
  getOrderAvailability(@Param('id', PositiveBigIntIdPipe) id: string) {
    return this.availabilityService.analyzeOrderAvailability(id);
  }

  @Post('orders/:id/submit')
  @RequirePermissions('PRODUCTION_ORDERS_CREATE', 'WAREHOUSES_MANAGE')
  submitOrder(@Param('id', PositiveBigIntIdPipe) id: string, @Req() req: any) {
    return this.orderService.submitOrderForApproval(id, this.getUserId(req));
  }

  @Post('orders/:id/approve')
  @RequirePermissions('PRODUCTION_ORDERS_APPROVE', 'WAREHOUSES_MANAGE')
  approveOrder(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() body: { comments?: string },
    @Req() req: any,
  ) {
    return this.orderService.approveOrder(id, body?.comments, this.getUserId(req));
  }

  @Post('orders/:id/reject')
  @RequirePermissions('PRODUCTION_ORDERS_APPROVE', 'WAREHOUSES_MANAGE')
  rejectOrder(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() body: { reason: string },
    @Req() req: any,
  ) {
    return this.orderService.rejectOrder(id, body.reason, this.getUserId(req));
  }

  @Post('orders/:id/reserve')
  @RequirePermissions('PRODUCTION_ORDERS_RELEASE', 'WAREHOUSES_MANAGE')
  reserveMaterials(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() body: { allowPartial?: boolean; idempotencyKey?: string },
    @Req() req: any,
  ) {
    return this.availabilityService.reserveOrderMaterials(id, body || {}, this.getUserId(req));
  }

  @Post('orders/:id/exceptions')
  @RequirePermissions('PRODUCTION_ORDERS_CREATE', 'WAREHOUSES_MANAGE')
  recordException(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body()
    body: {
      exceptionType: ProductionOrderExceptionType;
      componentItemId?: string;
      substituteItemId?: string;
      reason: string;
    },
    @Req() req: any,
  ) {
    return this.orderService.recordException(id, body, this.getUserId(req));
  }

  @Post('exceptions/:exceptionId/approve')
  @RequirePermissions('PRODUCTION_ORDERS_APPROVE', 'WAREHOUSES_MANAGE')
  approveException(
    @Param('exceptionId', PositiveBigIntIdPipe) exceptionId: string,
    @Req() req: any,
  ) {
    return this.orderService.approveException(exceptionId, this.getUserId(req));
  }

  @Post('orders/:id/release')
  @RequirePermissions('PRODUCTION_ORDERS_RELEASE', 'WAREHOUSES_MANAGE')
  releaseOrder(@Param('id', PositiveBigIntIdPipe) id: string, @Req() req: any) {
    return this.orderService.releaseOrder(id, this.getUserId(req));
  }

  @Post('orders/:id/cancel')
  @RequirePermissions('PRODUCTION_ORDERS_APPROVE', 'WAREHOUSES_MANAGE')
  cancelOrder(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() body: { reason: string },
    @Req() req: any,
  ) {
    return this.orderService.cancelOrder(id, body.reason, this.getUserId(req));
  }

  @Post('orders/:id/complete-units')
  @RequirePermissions('PRODUCTION_ORDERS_RELEASE', 'WAREHOUSES_MANAGE')
  completeUnits(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() body: { productionUnitIds: string[] },
    @Req() req: any,
  ) {
    return this.orderService.completeOrderUnits(id, body.productionUnitIds, this.getUserId(req));
  }

  // =========================================================================
  // 2.8 Production Units & VIN Assignment
  // =========================================================================
  @Post('orders/:id/generate-units')
  @RequirePermissions('PRODUCTION_ORDERS_CREATE', 'WAREHOUSES_MANAGE')
  generateUnits(@Param('id', PositiveBigIntIdPipe) id: string) {
    return this.orderService.generateProductionUnits(id);
  }

  @Post('units/:unitId/assign-vin')
  @RequirePermissions('PRODUCTION_ORDERS_CREATE', 'WAREHOUSES_MANAGE')
  assignVin(
    @Param('unitId', PositiveBigIntIdPipe) unitId: string,
    @Body() body: { vinNumber?: string; serialId?: string; reason?: string },
    @Req() req: any,
  ) {
    return this.orderService.assignVinToUnit(unitId, body, this.getUserId(req));
  }

  @Get('orders/:id/vin-history')
  @RequirePermissions('PRODUCTION_ORDERS_VIEW', 'INVENTORY_VIEW')
  getVinHistory(@Param('id', PositiveBigIntIdPipe) id: string) {
    return this.orderService.getVinHistoryForOrder(id);
  }

  @Post('orders/:id/bulk-assign-vin')
  @RequirePermissions('PRODUCTION_ORDERS_CREATE', 'WAREHOUSES_MANAGE')
  bulkAssignVin(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body()
    body: {
      assignments: Array<{ productionUnitId: string; vinNumber?: string; serialId?: string; reason?: string }>;
    },
    @Req() req: any,
  ) {
    return this.orderService.bulkAssignVin(id, body.assignments, this.getUserId(req));
  }

  // =========================================================================
  // 2.9 Operation Templates & Job Cards
  // =========================================================================
  @Get('operation-templates')
  @RequirePermissions('JOB_CARDS_VIEW', 'INVENTORY_VIEW')
  listTemplates(@Query('itemId') itemId?: string) {
    return this.orderService.listOperationTemplates(itemId);
  }

  @Post('operation-templates')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  createTemplate(@Body() dto: any, @Req() req: any) {
    return this.orderService.createOperationTemplate(dto, this.getUserId(req));
  }

  @Post('orders/:id/generate-job-cards')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  generateJobCards(@Param('id', PositiveBigIntIdPipe) id: string, @Req() req: any) {
    return this.orderService.generateJobCardsForOrder(id, this.getUserId(req));
  }

  @Patch('job-cards/:jobCardId/assign')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  assignJobCard(
    @Param('jobCardId', PositiveBigIntIdPipe) jobCardId: string,
    @Body() body: { assignedUserId?: number; workstation?: string },
    @Req() req: any,
  ) {
    return this.orderService.assignJobCard(jobCardId, body, this.getUserId(req));
  }

  @Patch('job-cards/:jobCardId/status')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  updateJobCardStatus(
    @Param('jobCardId', PositiveBigIntIdPipe) jobCardId: string,
    @Body()
    body: {
      status: JobCardStatus;
      completionComments?: string;
      actualDurationMinutes?: number;
    },
    @Req() req: any,
  ) {
    return this.orderService.updateJobCardStatus(jobCardId, body, this.getUserId(req));
  }
}
