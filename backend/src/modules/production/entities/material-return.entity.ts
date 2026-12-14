import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ProductionOrder } from './production-order.entity';
import { MaterialIssueLine } from './material-issue-line.entity';
import { ProductItem } from '../../products/entities/product-item.entity';
import { Warehouse } from '../../lookups/entities/warehouse.entity';
import { CkdSkdBatch } from '../../ckd-skd/entities/ckd-skd-batch.entity';
import { CkdSkdSerial } from '../../ckd-skd/entities/ckd-skd-serial.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

export enum ReturnCondition {
  GOOD = 'GOOD',
  DAMAGED = 'DAMAGED',
  DEFECTIVE = 'DEFECTIVE',
  REQUIRES_INSPECTION = 'REQUIRES_INSPECTION',
}

@Entity('material_return')
export class MaterialReturn {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'return_id' })
  returnId: string;

  @Column({ name: 'return_number', length: 60, unique: true })
  returnNumber: string;

  @Column({ name: 'order_id', type: 'bigint' })
  orderId: string;

  @ManyToOne(() => ProductionOrder, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: ProductionOrder;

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

  @Column({ name: 'source_warehouse_id', type: 'int', nullable: true })
  sourceWarehouseId?: number;

  @ManyToOne(() => Warehouse, { nullable: true })
  @JoinColumn({ name: 'source_warehouse_id' })
  sourceWarehouse?: Warehouse;

  @Column({ name: 'destination_warehouse_id', type: 'int' })
  destinationWarehouseId: number;

  @ManyToOne(() => Warehouse)
  @JoinColumn({ name: 'destination_warehouse_id' })
  destinationWarehouse: Warehouse;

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

  @Column({ name: 'returned_quantity', type: 'numeric', precision: 18, scale: 4 })
  returnedQuantity: number;

  @Column({ length: 30, default: ReturnCondition.GOOD })
  condition: ReturnCondition;

  @Column({ type: 'text' })
  reason: string;

  @Column({ length: 20, default: 'COMPLETED' })
  status: string; // PENDING | APPROVED | COMPLETED

  @Column({ name: 'returned_by', type: 'int' })
  returnedBy: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'returned_by' })
  returner: AppUser;

  @Column({ name: 'approved_by', type: 'int', nullable: true })
  approvedBy?: number;

  @CreateDateColumn({ name: 'returned_at', type: 'timestamptz' })
  returnedAt: Date;
}
