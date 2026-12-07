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
import { ProductionPlan, ProductionPriority } from './production-plan.entity';
import { ProductionPlanLine } from './production-plan-line.entity';
import { ProductItem } from '../../products/entities/product-item.entity';
import { Bom } from '../../ckd-skd/entities/bom.entity';
import { Warehouse } from '../../lookups/entities/warehouse.entity';
import { AppUser } from '../../auth/entities/app-user.entity';
import { ProductionOrderMaterial } from './production-order-material.entity';
import { ProductionOrderStatusHistory } from './production-order-status-history.entity';
import { ProductionOrderException } from './production-order-exception.entity';
import { MaterialReservation } from './material-reservation.entity';
import { ProductionUnit } from './production-unit.entity';
import { JobCard } from './job-card.entity';

export enum ProductionOrderStatus {
  DRAFT = 'DRAFT',
  PLANNED = 'PLANNED',
  SUBMITTED_FOR_APPROVAL = 'SUBMITTED_FOR_APPROVAL',
  APPROVED = 'APPROVED',
  MATERIALS_RESERVED = 'MATERIALS_RESERVED',
  RELEASED = 'RELEASED',
  IN_PRODUCTION = 'IN_PRODUCTION',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

@Entity('production_order')
export class ProductionOrder {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'order_id' })
  orderId: string;

  @Column({ name: 'order_number', length: 60, unique: true })
  orderNumber: string;

  @Column({ name: 'plan_id', type: 'bigint', nullable: true })
  planId?: string;

  @ManyToOne(() => ProductionPlan, { nullable: true })
  @JoinColumn({ name: 'plan_id' })
  plan?: ProductionPlan;

  @Column({ name: 'plan_line_id', type: 'bigint', nullable: true })
  planLineId?: string;

  @ManyToOne(() => ProductionPlanLine, { nullable: true })
  @JoinColumn({ name: 'plan_line_id' })
  planLine?: ProductionPlanLine;

  @Column({ name: 'item_id', type: 'bigint' })
  itemId: string;

  @ManyToOne(() => ProductItem)
  @JoinColumn({ name: 'item_id' })
  item: ProductItem;

  @Column({ name: 'bom_id', type: 'bigint' })
  bomId: string;

  @ManyToOne(() => Bom)
  @JoinColumn({ name: 'bom_id' })
  bom: Bom;

  @Column({ name: 'bom_version', length: 20 })
  bomVersion: string;

  @Column({ name: 'planned_quantity', type: 'int' })
  plannedQuantity: number;

  @Column({ name: 'released_quantity', type: 'int', default: 0 })
  releasedQuantity: number;

  @Column({ name: 'completed_quantity', type: 'int', default: 0 })
  completedQuantity: number;

  @Column({ name: 'cancelled_quantity', type: 'int', default: 0 })
  cancelledQuantity: number;

  @Column({ name: 'planned_start_date', type: 'date' })
  plannedStartDate: string;

  @Column({ name: 'planned_completion_date', type: 'date' })
  plannedCompletionDate: string;

  @Column({ name: 'actual_start_date', type: 'date', nullable: true })
  actualStartDate?: string;

  @Column({ name: 'actual_completion_date', type: 'date', nullable: true })
  actualCompletionDate?: string;

  @Column({ name: 'warehouse_id', type: 'int' })
  warehouseId: number;

  @ManyToOne(() => Warehouse)
  @JoinColumn({ name: 'warehouse_id' })
  warehouse: Warehouse;

  @Column({ name: 'production_line', length: 100, nullable: true })
  productionLine?: string;

  @Column({ length: 20, default: ProductionPriority.NORMAL })
  priority: ProductionPriority;

  @Column({ name: 'manager_user_id', type: 'int', nullable: true })
  managerUserId?: number;

  @ManyToOne(() => AppUser, { nullable: true })
  @JoinColumn({ name: 'manager_user_id' })
  manager?: AppUser;

  @Column({ length: 30, default: ProductionOrderStatus.DRAFT })
  status: ProductionOrderStatus;

  @Column({ name: 'is_plan_exception', type: 'boolean', default: false })
  isPlanException: boolean;

  @Column({ name: 'plan_exception_reason', type: 'text', nullable: true })
  planExceptionReason?: string;

  @Column({ type: 'text', nullable: true })
  remarks?: string;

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

  @Column({ name: 'rejected_by', type: 'int', nullable: true })
  rejectedBy?: number;

  @Column({ name: 'rejected_at', type: 'timestamptz', nullable: true })
  rejectedAt?: Date;

  @Column({ name: 'rejection_reason', type: 'text', nullable: true })
  rejectionReason?: string;

  @Column({ name: 'approval_comments', type: 'text', nullable: true })
  approvalComments?: string;

  @Column({ name: 'released_by', type: 'int', nullable: true })
  releasedBy?: number;

  @Column({ name: 'released_at', type: 'timestamptz', nullable: true })
  releasedAt?: Date;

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

  @OneToMany(() => ProductionOrderMaterial, (m) => m.order)
  materials: ProductionOrderMaterial[];

  @OneToMany(() => ProductionOrderStatusHistory, (h) => h.order)
  statusHistory: ProductionOrderStatusHistory[];

  @OneToMany(() => ProductionOrderException, (e) => e.order)
  exceptions: ProductionOrderException[];

  @OneToMany(() => MaterialReservation, (r) => r.order)
  reservations: MaterialReservation[];

  @OneToMany(() => ProductionUnit, (u) => u.order)
  units: ProductionUnit[];

  @OneToMany(() => JobCard, (jc) => jc.order)
  jobCards: JobCard[];
}
