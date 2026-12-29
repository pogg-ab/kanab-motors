import { Body, Controller, Get, Param, Patch, Post, Req, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsDateString, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { PositiveBigIntIdPipe } from '../../common/pipes/positive-bigint-id.pipe';
import { JobCardStatus } from './entities/job-card.entity';
import {
  QUALITY_READ, QualityActionDto, QualityActionStatusDto, QualityActiveDto, QualityCategoryDto,
  QualityCheckpointDto, QualityReasonDto, QualityReworkDto, QualitySubmitDto,
} from './quality.dto';
import { AssemblyOperationsService } from './services/assembly-operations.service';
import { MaterialExecutionService } from './services/material-execution.service';
import { QualityControlService } from './services/quality-control.service';

class ReworkTransitionDto {
  @IsIn([JobCardStatus.IN_PROGRESS, JobCardStatus.ON_HOLD, JobCardStatus.COMPLETED, JobCardStatus.CANCELLED]) status: JobCardStatus;
  @IsString() @IsOptional() @MaxLength(3000) reason?: string;
}

class ReworkLabourDto {
  @IsDateString() startTime: string;
  @IsDateString() endTime: string;
  @IsOptional() @IsInt() @Min(0) breakMinutes?: number;
  @IsOptional() @IsString() @MaxLength(3000) remarks?: string;
}

class ReworkConsumptionDto {
  @Matches(/^[1-9]\d{0,18}$/) issueLineId: string;
  @Matches(/^\d{1,12}(?:\.\d{1,4})?$/) quantity: string;
  @IsString() @IsNotEmpty() @MaxLength(90) requestKey: string;
}

@Controller('production/quality')
export class QualityControlController {
  constructor(
    private readonly quality: QualityControlService,
    private readonly assembly: AssemblyOperationsService,
    private readonly materials: MaterialExecutionService,
  ) {}

  @Get('catalog') @RequirePermissions(...QUALITY_READ)
  catalog() { return this.quality.catalog(); }

  @Get('dashboard') @RequirePermissions(...QUALITY_READ)
  dashboard() { return this.quality.dashboard(); }

  @Get('inspections') @RequirePermissions(...QUALITY_READ)
  inspections() { return this.quality.inspections(); }

  @Get('inspections/:id') @RequirePermissions(...QUALITY_READ)
  inspection(@Param('id', PositiveBigIntIdPipe) id: string) { return this.quality.inspection(id); }

  @Get('defects') @RequirePermissions(...QUALITY_READ)
  defects() { return this.quality.defects(); }

  @Get('history/:vin') @RequirePermissions(...QUALITY_READ)
  history(@Param('vin') vin: string) { return this.quality.history(vin); }

  @Post('checkpoints') @RequirePermissions('QUALITY_CONFIGURE')
  create(@Body() dto: QualityCheckpointDto, @Req() req: any) { return this.quality.saveCheckpoint(dto, req.user.userId); }

  @Post('checkpoints/:id/versions') @RequirePermissions('QUALITY_CONFIGURE')
  version(@Param('id', PositiveBigIntIdPipe) id: string, @Body() dto: QualityCheckpointDto, @Req() req: any) {
    return this.quality.saveCheckpoint(dto, req.user.userId, id);
  }

  @Patch('checkpoints/:id/active') @RequirePermissions('QUALITY_CONFIGURE')
  active(@Param('id', PositiveBigIntIdPipe) id: string, @Body() dto: QualityActiveDto, @Req() req: any) {
    return this.quality.setActive(id, dto.active, req.user.userId);
  }

  @Post('categories') @RequirePermissions('QUALITY_CONFIGURE')
  category(@Body() dto: QualityCategoryDto, @Req() req: any) { return this.quality.saveCategory(dto, req.user.userId); }

  @Post('inspections/:id/submit') @RequirePermissions('QUALITY_INSPECT')
  submit(@Param('id', PositiveBigIntIdPipe) id: string, @Body() dto: QualitySubmitDto, @Req() req: any) {
    return this.quality.submit(id, dto, req.user);
  }

  @Post('inspections/:id/evidence') @RequirePermissions('QUALITY_INSPECT')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  upload(@Param('id', PositiveBigIntIdPipe) id: string, @UploadedFile() file: Express.Multer.File, @Req() req: any) {
    return this.quality.uploadEvidence(id, file, req.user);
  }

  @Get('evidence/:id') @RequirePermissions(...QUALITY_READ)
  async download(@Param('id', PositiveBigIntIdPipe) id: string) {
    const file = await this.quality.downloadEvidence(id);
    return new StreamableFile(file.content, { type: file.content_type,
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(file.filename).replace(/['()]/g, escape)}` });
  }

  @Post('defects/:id/action') @RequirePermissions('QUALITY_REWORK')
  assign(@Param('id', PositiveBigIntIdPipe) id: string, @Body() dto: QualityActionDto, @Req() req: any) {
    return this.quality.assign(id, dto, req.user.userId);
  }

  @Patch('defects/:id/action') @RequirePermissions('QUALITY_REWORK')
  actionStatus(@Param('id', PositiveBigIntIdPipe) id: string, @Body() dto: QualityActionStatusDto, @Req() req: any) {
    return this.quality.actionStatus(id, dto, req.user.userId);
  }

  @Post('defects/:id/rework') @RequirePermissions('QUALITY_REWORK')
  rework(@Param('id', PositiveBigIntIdPipe) id: string, @Body() dto: QualityReworkDto, @Req() req: any) {
    return this.quality.createRework(id, dto, req.user.userId);
  }

  @Patch('rework/:id/status') @RequirePermissions('QUALITY_REWORK', 'QUALITY_REWORK_EXECUTE')
  async transition(@Param('id', PositiveBigIntIdPipe) id: string, @Body() dto: ReworkTransitionDto, @Req() req: any) {
    const card = await this.quality.reworkCard(id, req.user, dto.status === JobCardStatus.CANCELLED);
    return this.assembly.transitionJobCard(card.job_card_id, {
      status: dto.status, reason: dto.reason, completionComments: dto.status === JobCardStatus.COMPLETED ? dto.reason : undefined,
    }, req.user.userId);
  }

  @Post('rework/:id/labour') @RequirePermissions('QUALITY_REWORK', 'QUALITY_REWORK_EXECUTE')
  async labour(@Param('id', PositiveBigIntIdPipe) id: string, @Body() dto: ReworkLabourDto, @Req() req: any) {
    const card = await this.quality.reworkCard(id, req.user);
    return this.assembly.recordLabourEntry(card.job_card_id, { ...dto, userId: req.user.userId, activityType: 'REWORK' }, req.user.userId);
  }

  @Post('rework/:id/consumption') @RequirePermissions('QUALITY_REWORK', 'QUALITY_REWORK_EXECUTE')
  async consume(@Param('id', PositiveBigIntIdPipe) id: string, @Body() dto: ReworkConsumptionDto, @Req() req: any) {
    const input = await this.quality.reworkIssue(id, dto.issueLineId, req.user);
    return this.materials.recordConsumption({ ...input, consumedQuantity: Number(dto.quantity),
      idempotencyKey: `quality:${input.jobCardId}:${dto.requestKey}` }, req.user.userId);
  }

  @Get('rework/:id/issue-lines') @RequirePermissions('QUALITY_REWORK', 'QUALITY_REWORK_EXECUTE')
  issueLines(@Param('id', PositiveBigIntIdPipe) id: string, @Req() req: any) {
    return this.quality.reworkIssueLines(id, req.user);
  }

  @Post('defects/:id/disposition') @RequirePermissions('QUALITY_DISPOSITION')
  disposition(@Param('id', PositiveBigIntIdPipe) id: string, @Body() dto: QualityReasonDto, @Req() req: any) {
    return this.quality.disposition(id, dto, req.user.userId);
  }

  @Post('defects/:id/reopen') @RequirePermissions('QUALITY_DISPOSITION')
  reopen(@Param('id', PositiveBigIntIdPipe) id: string, @Body() dto: QualityReasonDto, @Req() req: any) {
    return this.quality.reopen(id, dto, req.user.userId);
  }
}
