import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ProductionOrder } from './production-order.entity';
import { ProductionUnit } from './production-unit.entity';
import { MaterialIssueLine } from './material-issue-line.entity';
import { ProductItem } from '../../products/entities/product-item.entity';
import { Warehouse } from '../../lookups/entities/warehouse.entity';
import { CkdSkdBatch } from '../../ckd-skd/entities/ckd-skd-batch.entity';
import { CkdSkdSerial } from '../../ckd-skd/entities/ckd-skd-serial.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

export enum MaterialLossCategory {
  DAMAGED_HANDLING = 'DAMAGED_HANDLING',
  DEFECTIVE_RECEIPT = 'DEFECTIVE_RECEIPT',
  REJECTED_ASSEMBLY = 'REJECTED_ASSEMBLY',
  DAMAGED_ASSEMBLY = 'DAMAGED_ASSEMBLY',
  PRODUCTION_WASTAGE = 'PRODUCTION_WASTAGE',
  MISSING_SHORTAGE = 'MISSING_SHORTAGE',
}

@Entity('material_loss')
export class MaterialLoss {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'loss_id' })
  lossId: string;

  @Column({ name: 'loss_number', length: 60, unique: true })
  lossNumber: string;

  @Column({ name: 'order_id', type: 'bigint' })
  orderId: string;

  @ManyToOne(() => ProductionOrder, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: ProductionOrder;

  @Column({ name: 'unit_id', type: 'bigint', nullable: true })
  unitId?: string;

  @ManyToOne(() => ProductionUnit, { nullable: true })
  @JoinColumn({ name: 'unit_id' })
  unit?: ProductionUnit;

  @Column({ name: 'issue_line_id', type: 'bigint', nullable: true })
  issueLineId?: string;

  @ManyToOne(() => MaterialIssueLine, { nullable: true })
  @JoinColumn({ name: 'issue_line_id' })
  issueLine?: MaterialIssueLine;

  @Column({ name: 'component_item_id', type: 'bigint' })
  componentItemId: string;

  @ManyToOne(() => ProductItem)
  @JoinColumn({ name: 'component_item_id' })
  componentItem: ProductItem;

  @Column({ name: 'warehouse_id', type: 'int' })
  warehouseId: number;

  @ManyToOne(() => Warehouse)
  @JoinColumn({ name: 'warehouse_id' })
  warehouse: Warehouse;

  @Column({ name: 'batch_id', type: 'bigint', nullable: true })
  batchId?: string;

  @ManyToOne(() => CkdSkdBatch, { nullable: true })
  @JoinColumn({ name: 'batch_id' })
  batch?: CkdSkdBatch;

  @Column({ name: 'serial_id', type: 'bigint', nullable: true })
  serialId?: string;

  @ManyToOne(() => CkdSkdSerial, { nullable: true })
  @JoinColumn({ name: 'serial_id' })
  serial?: CkdSkdSerial;

  @Column({ type: 'numeric', precision: 18, scale: 4 })
  quantity: number;

  @Column({ name: 'loss_category', length: 40 })
  lossCategory: MaterialLossCategory;

  @Column({ type: 'text' })
  reason: string;

  @Column({ name: 'replacement_requested', type: 'boolean', default: false })
  replacementRequested: boolean;

  @Column({ length: 30, default: 'QUARANTINED' })
  status: string; // REPORTED | QUARANTINED | WRITE_OFF_APPROVED | DISPOSED

  @Column({ name: 'reported_by', type: 'int' })
  reportedBy: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'reported_by' })
  reporter: AppUser;

  @Column({ name: 'reviewed_by', type: 'int', nullable: true })
  reviewedBy?: number;

  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt?: Date;

  @CreateDateColumn({ name: 'reported_at', type: 'timestamptz' })
  reportedAt: Date;
}
