import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ProductionOrder } from './production-order.entity';
import { ProductionUnit } from './production-unit.entity';
import { AssemblyOperationTemplate } from './assembly-operation-template.entity';
import { AssemblyStage } from './assembly-stage.entity';
import { AssemblyWorkstation } from './assembly-workstation.entity';
import { AssemblyTeam } from './assembly-team.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

export enum JobCardStatus {
  PENDING = 'PENDING',
  ASSIGNED = 'ASSIGNED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  ON_HOLD = 'ON_HOLD',
  RETURNED_FOR_CORRECTION = 'RETURNED_FOR_CORRECTION',
  CANCELLED = 'CANCELLED',
}

@Entity('job_card')
export class JobCard {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'job_card_id' })
  jobCardId: string;

  @Column({ name: 'job_card_number', length: 60, unique: true })
  jobCardNumber: string;

  @Column({ name: 'order_id', type: 'bigint' })
  orderId: string;

  @ManyToOne(() => ProductionOrder, (o) => o.jobCards, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: ProductionOrder;

  @Column({ name: 'production_unit_id', type: 'bigint', nullable: true })
  productionUnitId?: string;

  @ManyToOne(() => ProductionUnit, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'production_unit_id' })
  productionUnit?: ProductionUnit;

  @Column({ name: 'template_id', type: 'bigint' })
  templateId: string;

  @ManyToOne(() => AssemblyOperationTemplate)
  @JoinColumn({ name: 'template_id' })
  template: AssemblyOperationTemplate;

  @Column({ name: 'operation_code', length: 50 })
  operationCode: string;

  @Column({ name: 'operation_name', length: 150 })
  operationName: string;

  @Column({ name: 'sequence_no', type: 'int' })
  sequenceNo: number;

  @Column({ length: 100, nullable: true })
  workstation?: string;

  @Column({ name: 'assigned_user_id', type: 'int', nullable: true })
  assignedUserId?: number;

  @ManyToOne(() => AppUser, { nullable: true })
  @JoinColumn({ name: 'assigned_user_id' })
  assignee?: AppUser;

  @Column({ name: 'planned_start_date', type: 'date', nullable: true })
  plannedStartDate?: string;

  @Column({ name: 'planned_end_date', type: 'date', nullable: true })
  plannedEndDate?: string;

  @Column({ name: 'actual_start_at', type: 'timestamptz', nullable: true })
  actualStartAt?: Date;

  @Column({ name: 'actual_end_at', type: 'timestamptz', nullable: true })
  actualEndAt?: Date;

  @Column({ name: 'actual_duration_minutes', type: 'int', nullable: true })
  actualDurationMinutes?: number;

  @Column({ length: 20, default: JobCardStatus.PENDING })
  status: JobCardStatus;

  @Column({ name: 'is_quality_checkpoint', type: 'boolean', default: false })
  isQualityCheckpoint: boolean;

  @Column({ name: 'is_mandatory', type: 'boolean', default: true })
  isMandatory: boolean;

  @Column({ name: 'is_rework', type: 'boolean', default: false })
  isRework: boolean;

  @Column({ name: 'completion_comments', type: 'text', nullable: true })
  completionComments?: string;

  @Column({ name: 'completed_by', type: 'int', nullable: true })
  completedBy?: number;

  @Column({ name: 'stage_id', type: 'bigint', nullable: true })
  stageId?: string;

  @ManyToOne(() => AssemblyStage, { nullable: true })
  @JoinColumn({ name: 'stage_id' })
  stage?: AssemblyStage;

  @Column({ name: 'workstation_id', type: 'bigint', nullable: true })
  workstationId?: string;

  @ManyToOne(() => AssemblyWorkstation, { nullable: true })
  @JoinColumn({ name: 'workstation_id' })
  workstationEntity?: AssemblyWorkstation;

  @Column({ name: 'assigned_team_id', type: 'bigint', nullable: true })
  assignedTeamId?: string;

  @ManyToOne(() => AssemblyTeam, { nullable: true })
  @JoinColumn({ name: 'assigned_team_id' })
  assignedTeam?: AssemblyTeam;

  @Column({ name: 'template_version', length: 20, nullable: true })
  templateVersion?: string;

  @Column({ name: 'prerequisite_job_card_ids', type: 'jsonb', default: [] })
  prerequisiteJobCardIds: string[];

  @Column({ name: 'hold_reason', type: 'text', nullable: true })
  holdReason?: string;

  @Column({ name: 'correction_reason', type: 'text', nullable: true })
  correctionReason?: string;

  @Column({ name: 'issues_encountered', type: 'text', nullable: true })
  issuesEncountered?: string;

  @Column({ name: 'checklist_responses', type: 'jsonb', default: [] })
  checklistResponses: Array<{ code: string; label: string; checked: boolean; notes?: string }>;

  @Column({ name: 'installed_serial_ids', type: 'jsonb', default: [] })
  installedSerialIds: string[];

  @Column({ name: 'total_labour_minutes', type: 'int', default: 0 })
  totalLabourMinutes: number;

  @Column({ name: 'created_by', type: 'int' })
  createdBy: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', nullable: true })
  updatedAt?: Date;
}
