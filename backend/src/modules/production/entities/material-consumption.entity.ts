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
import { ProductionOrderMaterial } from './production-order-material.entity';
import { MaterialIssueLine } from './material-issue-line.entity';
import { ProductItem } from '../../products/entities/product-item.entity';
import { Warehouse } from '../../lookups/entities/warehouse.entity';
import { CkdSkdBatch } from '../../ckd-skd/entities/ckd-skd-batch.entity';
import { CkdSkdSerial } from '../../ckd-skd/entities/ckd-skd-serial.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

@Entity('material_consumption')
export class MaterialConsumption {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'consumption_id' })
  consumptionId: string;

  @Column({ name: 'consumption_number', length: 60, unique: true })
  consumptionNumber: string;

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

  @Column({ name: 'job_card_id', type: 'bigint', nullable: true })
  jobCardId?: string;

  @Column({ name: 'material_id', type: 'bigint', nullable: true })
  materialId?: string;

  @ManyToOne(() => ProductionOrderMaterial, { nullable: true })
  @JoinColumn({ name: 'material_id' })
  material?: ProductionOrderMaterial;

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

  @Column({ name: 'consumed_quantity', type: 'numeric', precision: 18, scale: 4 })
  consumedQuantity: number;

  @Column({ length: 20, default: 'POSTED' })
  status: string; // POSTED | REVERSED

  @Column({ name: 'consumed_by', type: 'int' })
  consumedBy: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'consumed_by' })
  consumer: AppUser;

  @CreateDateColumn({ name: 'consumed_at', type: 'timestamptz' })
  consumedAt: Date;

  @Column({ name: 'reversed_by', type: 'int', nullable: true })
  reversedBy?: number;

  @Column({ name: 'reversed_at', type: 'timestamptz', nullable: true })
  reversedAt?: Date;

  @Column({ name: 'reversal_reason', type: 'text', nullable: true })
  reversalReason?: string;

  @Column({ name: 'idempotency_key', length: 120, nullable: true })
  idempotencyKey?: string;
}
