import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ProductionUnit } from '../../production/entities/production-unit.entity';
import { VehicleUnit } from '../../vehicles/entities/vehicle-unit.entity';
import { ProductItem } from '../../products/entities/product-item.entity';
import { CkdSkdSerial } from '../../ckd-skd/entities/ckd-skd-serial.entity';
import { CkdSkdBatch } from '../../ckd-skd/entities/ckd-skd-batch.entity';
import { ProductionOrder } from '../../production/entities/production-order.entity';
import { JobCard } from '../../production/entities/job-card.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

export enum ComponentAssignmentStatus {
  ACTIVE = 'ACTIVE',
  REMOVED = 'REMOVED',
  REPLACED = 'REPLACED',
  REVERSED = 'REVERSED',
}

export enum ComponentRemovalCondition {
  SERVICEABLE = 'SERVICEABLE',
  DEFECTIVE = 'DEFECTIVE',
  DAMAGED = 'DAMAGED',
  QUARANTINED = 'QUARANTINED',
  RETURNED_TO_SUPPLIER = 'RETURNED_TO_SUPPLIER',
  SCRAPPED = 'SCRAPPED',
}

@Entity('vehicle_component_assignment')
export class VehicleComponentAssignment {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'assignment_id' })
  assignmentId: string;

  @Column({ name: 'production_unit_id', type: 'bigint', nullable: true })
  productionUnitId?: string;

  @ManyToOne(() => ProductionUnit, { nullable: true })
  @JoinColumn({ name: 'production_unit_id' })
  productionUnit?: ProductionUnit;

  @Column({ name: 'vehicle_unit_id', type: 'bigint', nullable: true })
  vehicleUnitId?: string;

  @ManyToOne(() => VehicleUnit, { nullable: true })
  @JoinColumn({ name: 'vehicle_unit_id' })
  vehicleUnit?: VehicleUnit;

  @Column({ name: 'vin_number', length: 100 })
  vinNumber: string;

  @Column({ name: 'component_item_id', type: 'bigint' })
  componentItemId: string;

  @ManyToOne(() => ProductItem)
  @JoinColumn({ name: 'component_item_id' })
  componentItem: ProductItem;

  @Column({ name: 'component_category', length: 40 })
  componentCategory: string;

  @Column({ name: 'serial_id', type: 'bigint' })
  serialId: string;

  @ManyToOne(() => CkdSkdSerial)
  @JoinColumn({ name: 'serial_id' })
  serial: CkdSkdSerial;

  @Column({ name: 'serial_number', length: 150 })
  serialNumber: string;

  @Column({ name: 'batch_id', type: 'bigint', nullable: true })
  batchId?: string;

  @ManyToOne(() => CkdSkdBatch, { nullable: true })
  @JoinColumn({ name: 'batch_id' })
  batch?: CkdSkdBatch;

  @Column({ name: 'order_id', type: 'bigint', nullable: true })
  orderId?: string;

  @ManyToOne(() => ProductionOrder, { nullable: true })
  @JoinColumn({ name: 'order_id' })
  order?: ProductionOrder;

  @Column({ name: 'job_card_id', type: 'bigint', nullable: true })
  jobCardId?: string;

  @ManyToOne(() => JobCard, { nullable: true })
  @JoinColumn({ name: 'job_card_id' })
  jobCard?: JobCard;

  @Column({ name: 'consumption_id', type: 'bigint', nullable: true })
  consumptionId?: string;

  @Column({ length: 25, default: ComponentAssignmentStatus.ACTIVE })
  status: ComponentAssignmentStatus;

  @Column({ name: 'installed_by', type: 'int' })
  installedBy: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'installed_by' })
  installer: AppUser;

  @Column({ name: 'installed_at', type: 'timestamptz', default: () => 'NOW()' })
  installedAt: Date;

  @Column({ name: 'removed_by', type: 'int', nullable: true })
  removedBy?: number;

  @ManyToOne(() => AppUser, { nullable: true })
  @JoinColumn({ name: 'removed_by' })
  remover?: AppUser;

  @Column({ name: 'removed_at', type: 'timestamptz', nullable: true })
  removedAt?: Date;

  @Column({ name: 'removal_reason', type: 'text', nullable: true })
  removalReason?: string;

  @Column({ name: 'removal_condition', length: 40, nullable: true })
  removalCondition?: ComponentRemovalCondition;

  @Column({ name: 'replacement_assignment_id', type: 'bigint', nullable: true })
  replacementAssignmentId?: string;

  @Column({ name: 'approved_by', type: 'int', nullable: true })
  approvedBy?: number;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt?: Date;

  @Column({ type: 'text', nullable: true })
  remarks?: string;
}
