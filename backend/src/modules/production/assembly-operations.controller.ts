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
import { AssemblyOperationsService } from './services/assembly-operations.service';
import { JobCardStatus } from './entities/job-card.entity';

@Controller('production/assembly')
export class AssemblyOperationsController {
  constructor(private readonly assemblyService: AssemblyOperationsService) {}

  private getUserId(req: any): number {
    return req?.user?.userId || 1;
  }

  // =========================================================================
  // 2.1 Stages & Versioned Operation Templates
  // =========================================================================
  @Get('stages')
  @RequirePermissions('JOB_CARDS_VIEW', 'INVENTORY_VIEW')
  listStages(@Query('itemId') itemId?: string) {
    return this.assemblyService.listStages(itemId);
  }

  @Post('stages')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  createStage(@Body() dto: any, @Req() req: any) {
    return this.assemblyService.createStage(dto, this.getUserId(req));
  }

  @Put('stages/:id')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  updateStage(@Param('id', PositiveBigIntIdPipe) id: string, @Body() dto: any) {
    return this.assemblyService.updateStage(id, dto);
  }

  @Get('sequence')
  @RequirePermissions('JOB_CARDS_VIEW', 'INVENTORY_VIEW')
  getOperationSequence(@Query('itemId') itemId?: string) {
    return this.assemblyService.getOperationSequence(itemId);
  }

  @Put('templates/:id')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  updateTemplate(@Param('id', PositiveBigIntIdPipe) id: string, @Body() dto: any) {
    return this.assemblyService.updateTemplate(id, dto);
  }

  @Post('templates/:id/approve')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  approveTemplate(@Param('id', PositiveBigIntIdPipe) id: string, @Req() req: any) {
    return this.assemblyService.approveTemplate(id, this.getUserId(req));
  }

  @Post('templates/:id/clone')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  cloneTemplate(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() body: { version: string },
    @Req() req: any,
  ) {
    return this.assemblyService.cloneTemplateVersion(id, body.version, this.getUserId(req));
  }

  // =========================================================================
  // 2.2 Workstations & Assembly Teams
  // =========================================================================
  @Get('workstations')
  @RequirePermissions('JOB_CARDS_VIEW', 'INVENTORY_VIEW')
  listWorkstations(
    @Query('status') status?: string,
    @Query('stageId') stageId?: string,
    @Query('productionLine') productionLine?: string,
  ) {
    return this.assemblyService.listWorkstations({ status, stageId, productionLine });
  }

  @Post('workstations')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  createWorkstation(@Body() dto: any, @Req() req: any) {
    return this.assemblyService.createWorkstation(dto, this.getUserId(req));
  }

  @Put('workstations/:id')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  updateWorkstation(@Param('id', PositiveBigIntIdPipe) id: string, @Body() dto: any) {
    return this.assemblyService.updateWorkstation(id, dto);
  }

  @Get('workstations/:id/workload')
  @RequirePermissions('JOB_CARDS_VIEW', 'INVENTORY_VIEW')
  getWorkstationWorkload(@Param('id', PositiveBigIntIdPipe) id: string) {
    return this.assemblyService.getWorkstationWorkload(id);
  }

  @Get('teams')
  @RequirePermissions('JOB_CARDS_VIEW', 'INVENTORY_VIEW')
  listTeams() {
    return this.assemblyService.listTeams();
  }

  @Post('teams')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  createTeam(@Body() dto: any, @Req() req: any) {
    return this.assemblyService.createTeam(dto, this.getUserId(req));
  }

  @Post('teams/:id/members')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  addTeamMember(@Param('id', PositiveBigIntIdPipe) id: string, @Body() dto: any) {
    return this.assemblyService.addTeamMember(id, dto);
  }

  // =========================================================================
  // 2.4 – 2.7 Job Card Execution, Sessions & Labour
  // =========================================================================
  @Get('job-cards/:id')
  @RequirePermissions('JOB_CARDS_VIEW', 'INVENTORY_VIEW')
  getJobCardDetail(@Param('id', PositiveBigIntIdPipe) id: string) {
    return this.assemblyService.getJobCardDetail(id);
  }

  @Patch('job-cards/:id/assign-detailed')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  assignDetailed(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() dto: any,
    @Req() req: any,
  ) {
    return this.assemblyService.assignJobCardDetailed(id, dto, this.getUserId(req));
  }

  @Patch('job-cards/:id/transition')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  transitionJobCard(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body()
    dto: {
      status: JobCardStatus;
      reason?: string;
      completionComments?: string;
      issuesEncountered?: string;
      checklistResponses?: Array<{ code: string; label: string; checked: boolean; notes?: string }>;
      installedSerialIds?: string[];
      actualDurationMinutes?: number;
    },
    @Req() req: any,
  ) {
    return this.assemblyService.transitionJobCard(id, dto, this.getUserId(req));
  }

  @Patch('sessions/:sessionId/correct')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  correctSession(
    @Param('sessionId', PositiveBigIntIdPipe) sessionId: string,
    @Body() dto: { startedAt: string; endedAt: string; activeMinutes: number; correctionReason: string },
    @Req() req: any,
  ) {
    return this.assemblyService.correctWorkSession(sessionId, dto, this.getUserId(req));
  }

  @Post('job-cards/:id/labour')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  recordLabour(
    @Param('id', PositiveBigIntIdPipe) id: string,
    @Body() dto: any,
    @Req() req: any,
  ) {
    return this.assemblyService.recordLabourEntry(id, dto, this.getUserId(req));
  }

  @Get('labour')
  @RequirePermissions('JOB_CARDS_VIEW', 'INVENTORY_VIEW')
  listLabour(
    @Query('orderId') orderId?: string,
    @Query('userId') userId?: string,
    @Query('approvalStatus') approvalStatus?: string,
  ) {
    return this.assemblyService.listLabourEntries({
      orderId,
      userId: userId ? Number(userId) : undefined,
      approvalStatus,
    });
  }

  @Patch('labour/:labourEntryId/approve')
  @RequirePermissions('JOB_CARDS_MANAGE', 'WAREHOUSES_MANAGE')
  approveLabour(
    @Param('labourEntryId', PositiveBigIntIdPipe) labourEntryId: string,
    @Body() dto: { approvalStatus: 'APPROVED' | 'REJECTED'; remarks?: string },
    @Req() req: any,
  ) {
    return this.assemblyService.approveLabourEntry(labourEntryId, dto, this.getUserId(req));
  }

  // =========================================================================
  // 2.8, 2.10, 2.11 Progress, Supervisor Dashboard & VIN Assembly History
  // =========================================================================
  @Get('units/:unitId/progress')
  @RequirePermissions('JOB_CARDS_VIEW', 'INVENTORY_VIEW')
  getUnitProgress(@Param('unitId', PositiveBigIntIdPipe) unitId: string) {
    return this.assemblyService.getUnitProgress(unitId);
  }

  @Get('units/:unitId/history')
  @RequirePermissions('JOB_CARDS_VIEW', 'INVENTORY_VIEW')
  getVinHistory(@Param('unitId', PositiveBigIntIdPipe) unitId: string) {
    return this.assemblyService.getVinAssemblyHistory(unitId);
  }

  @Get('units-progress')
  @RequirePermissions('JOB_CARDS_VIEW', 'INVENTORY_VIEW')
  getAllUnitsProgress(@Query('orderId') orderId?: string, @Query('stageName') stageName?: string) {
    return this.assemblyService.getAllUnitsProgress({ orderId, stageName });
  }

  @Get('supervisor-dashboard')
  @RequirePermissions('JOB_CARDS_VIEW', 'INVENTORY_VIEW')
  getSupervisorDashboard(
    @Query('orderId') orderId?: string,
    @Query('status') status?: string,
    @Query('workstation') workstation?: string,
    @Query('assignedUserId') assignedUserId?: string,
    @Query('assignedTeamId') assignedTeamId?: string,
    @Query('vinNumber') vinNumber?: string,
    @Query('itemId') itemId?: string,
    @Query('stageId') stageId?: string,
    @Query('plannedDate') plannedDate?: string,
  ) {
    return this.assemblyService.getSupervisorDashboard({
      orderId,
      status,
      workstation,
      assignedUserId: assignedUserId ? Number(assignedUserId) : undefined,
      assignedTeamId,
      vinNumber,
      itemId,
      stageId,
      plannedDate,
    });
  }
}
