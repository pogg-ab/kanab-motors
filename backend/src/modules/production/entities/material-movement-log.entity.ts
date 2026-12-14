import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { ProductionOrder } from './production-order.entity';
import { ProductionUnit } from './production-unit.entity';
import { ProductItem } from '../../products/entities/product-item.entity';
import { Warehouse } from '../../lookups/entities/warehouse.entity';
import { CkdSkdBatch } from '../../ckd-skd/entities/ckd-skd-batch.entity';
import { CkdSkdSerial } from '../../ckd-skd/entities/ckd-skd-serial.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

@Entity('material_movement_log')
@Index('idx_mat_mov_order', ['orderId'])
@Index('idx_mat_mov_item', ['componentItemId'])
export class MaterialMovementLog {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'movement_id' })
  movementId: string;

  @Column({ name: 'movement_type', length: 40 })
  movementType: string; // RESERVATION | PICKING | ISSUANCE | LINE_TRANSFER | LINE_RECEIPT | CONSUMPTION | RETURN | DAMAGE_QUARANTINE | SCRAP_WRITEOFF | REVERSAL | TOOL_ISSUANCE | TOOL_RETURN

  @Column({ name: 'order_id', type: 'bigint', nullable: true })
  orderId?: string;

  @ManyToOne(() => ProductionOrder, { nullable: true })
  @JoinColumn({ name: 'order_id' })
  order?: ProductionOrder;

  @Column({ name: 'unit_id', type: 'bigint', nullable: true })
  unitId?: string;

  @ManyToOne(() => ProductionUnit, { nullable: true })
  @JoinColumn({ name: 'unit_id' })
  unit?: ProductionUnit;

  @Column({ name: 'component_item_id', type: 'bigint' })
  componentItemId: string;

  @ManyToOne(() => ProductItem)
  @JoinColumn({ name: 'component_item_id' })
  componentItem: ProductItem;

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

  @Column({ name: 'source_warehouse_id', type: 'int', nullable: true })
  sourceWarehouseId?: number;

  @ManyToOne(() => Warehouse, { nullable: true })
  @JoinColumn({ name: 'source_warehouse_id' })
  sourceWarehouse?: Warehouse;

  @Column({ name: 'destination_warehouse_id', type: 'int', nullable: true })
  destinationWarehouseId?: number;

  @ManyToOne(() => Warehouse, { nullable: true })
  @JoinColumn({ name: 'destination_warehouse_id' })
  destinationWarehouse?: Warehouse;

  @Column({ type: 'numeric', precision: 18, scale: 4 })
  quantity: number;

  @Column({ name: 'transaction_ref', length: 80 })
  transactionRef: string;

  @Column({ name: 'inventory_ref', length: 80, nullable: true })
  inventoryRef?: string;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @Column({ name: 'performed_by', type: 'int' })
  performedBy: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'performed_by' })
  performer: AppUser;

  @CreateDateColumn({ name: 'performed_at', type: 'timestamptz' })
  performedAt: Date;
}
