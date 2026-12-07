import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { Warehouse } from '../../lookups/entities/warehouse.entity';
import { AppUser } from '../../auth/entities/app-user.entity';
import { ProductionPlanLine } from './production-plan-line.entity';
import { ProductionPlanRevision } from './production-plan-revision.entity';

export enum ProductionPlanStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  APPROVED = 'APPROVED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum ProductionPriority {
  NORMAL = 'NORMAL',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

@Entity('production_plan')
export class ProductionPlan {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'plan_id' })
  planId: string;

  @Column({ name: 'plan_number', length: 60, unique: true })
  planNumber: string;

  @Column({ name: 'plan_name', length: 200 })
  planName: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'planning_period', length: 60 })
  planningPeriod: string;

  @Column({ name: 'planned_start_date', type: 'date' })
  plannedStartDate: string;

  @Column({ name: 'planned_completion_date', type: 'date' })
  plannedCompletionDate: string;

  @Column({ name: 'warehouse_id', type: 'int' })
  warehouseId: number;

  @ManyToOne(() => Warehouse)
  @JoinColumn({ name: 'warehouse_id' })
  warehouse: Warehouse;

  @Column({ name: 'manager_user_id', type: 'int', nullable: true })
  managerUserId?: number;

  @ManyToOne(() => AppUser, { nullable: true })
  @JoinColumn({ name: 'manager_user_id' })
  manager?: AppUser;

  @Column({ length: 20, default: ProductionPriority.NORMAL })
  priority: ProductionPriority;

  @Column({ length: 25, default: ProductionPlanStatus.DRAFT })
  status: ProductionPlanStatus;

  @Column({ type: 'text', nullable: true })
  remarks?: string;

  @Column({ name: 'revision_number', type: 'int', default: 1 })
  revisionNumber: number;

  @Column({ name: 'submitted_by', type: 'int', nullable: true })
  submittedBy?: number;

  @ManyToOne(() => AppUser, { nullable: true })
  @JoinColumn({ name: 'submitted_by' })
  submitter?: AppUser;

  @Column({ name: 'submitted_at', type: 'timestamptz', nullable: true })
  submittedAt?: Date;

  @Column({ name: 'approved_by', type: 'int', nullable: true })
  approvedBy?: number;

  @ManyToOne(() => AppUser, { nullable: true })
  @JoinColumn({ name: 'approved_by' })
  approver?: AppUser;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt?: Date;

  @Column({ name: 'cancelled_by', type: 'int', nullable: true })
  cancelledBy?: number;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt?: Date;

  @Column({ name: 'cancellation_reason', type: 'text', nullable: true })
  cancellationReason?: string;

  @Column({ name: 'created_by', type: 'int' })
  createdBy: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'created_by' })
  creator: AppUser;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'updated_by', type: 'int', nullable: true })
  updatedBy?: number;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', nullable: true })
  updatedAt?: Date;

  @OneToMany(() => ProductionPlanLine, (line) => line.plan, { cascade: true })
  lines: ProductionPlanLine[];

  @OneToMany(() => ProductionPlanRevision, (rev) => rev.plan)
  revisions: ProductionPlanRevision[];
}
