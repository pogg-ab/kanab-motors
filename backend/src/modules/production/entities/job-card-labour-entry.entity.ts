import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { JobCard } from './job-card.entity';
import { ProductionOrder } from './production-order.entity';
import { ProductionUnit } from './production-unit.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

export enum LabourApprovalStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

@Entity('job_card_labour_entry')
export class JobCardLabourEntry {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'labour_entry_id' })
  labourEntryId: string;

  @Column({ name: 'job_card_id', type: 'bigint' })
  jobCardId: string;

  @ManyToOne(() => JobCard, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'job_card_id' })
  jobCard: JobCard;

  @Column({ name: 'order_id', type: 'bigint' })
  orderId: string;

  @ManyToOne(() => ProductionOrder, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: ProductionOrder;

  @Column({ name: 'production_unit_id', type: 'bigint', nullable: true })
  productionUnitId?: string;

  @ManyToOne(() => ProductionUnit, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'production_unit_id' })
  productionUnit?: ProductionUnit;

  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'user_id' })
  user: AppUser;

  @Column({ name: 'start_time', type: 'timestamptz' })
  startTime: Date;

  @Column({ name: 'end_time', type: 'timestamptz' })
  endTime: Date;

  @Column({ name: 'break_minutes', type: 'int', default: 0 })
  breakMinutes: number;

  @Column({ name: 'active_hours', type: 'numeric', precision: 8, scale: 2 })
  activeHours: number;

  @Column({ name: 'activity_type', length: 100, default: 'ASSEMBLY' })
  activityType: string;

  @Column({ name: 'hourly_rate_snapshot', type: 'numeric', precision: 12, scale: 2, default: 0 })
  hourlyRateSnapshot: number;

  @Column({ name: 'labour_cost', type: 'numeric', precision: 14, scale: 2, default: 0 })
  labourCost: number;

  @Column({ name: 'approval_status', length: 20, default: LabourApprovalStatus.PENDING })
  approvalStatus: LabourApprovalStatus;

  @Column({ name: 'approved_by', type: 'int', nullable: true })
  approvedBy?: number;

  @ManyToOne(() => AppUser, { nullable: true })
  @JoinColumn({ name: 'approved_by' })
  approver?: AppUser;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt?: Date;

  @Column({ type: 'text', nullable: true })
  remarks?: string;

  @Column({ name: 'created_by', type: 'int' })
  createdBy: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
