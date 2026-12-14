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
import { ProductionOrder } from './production-order.entity';
import { Warehouse } from '../../lookups/entities/warehouse.entity';
import { AppUser } from '../../auth/entities/app-user.entity';
import { MaterialPickingListLine } from './material-picking-list-line.entity';

export enum PickingListStatus {
  DRAFT = 'DRAFT',
  RELEASED_FOR_PICKING = 'RELEASED_FOR_PICKING',
  PICKING_IN_PROGRESS = 'PICKING_IN_PROGRESS',
  PARTIALLY_PICKED = 'PARTIALLY_PICKED',
  FULLY_PICKED = 'FULLY_PICKED',
  CANCELLED = 'CANCELLED',
}

@Entity('material_picking_list')
export class MaterialPickingList {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'picking_list_id' })
  pickingListId: string;

  @Column({ name: 'picking_number', length: 60, unique: true })
  pickingNumber: string;

  @Column({ name: 'order_id', type: 'bigint' })
  orderId: string;

  @ManyToOne(() => ProductionOrder, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: ProductionOrder;

  @Column({ name: 'scope_type', length: 20, default: 'ORDER' })
  scopeType: string; // ORDER | BATCH | UNIT | WAREHOUSE

  @Column({ name: 'batch_ref', length: 80, nullable: true })
  batchRef?: string;

  @Column({ name: 'unit_id', type: 'bigint', nullable: true })
  unitId?: string;

  @Column({ name: 'source_warehouse_id', type: 'int' })
  sourceWarehouseId: number;

  @ManyToOne(() => Warehouse)
  @JoinColumn({ name: 'source_warehouse_id' })
  sourceWarehouse: Warehouse;

  @Column({ name: 'destination_warehouse_id', type: 'int', nullable: true })
  destinationWarehouseId?: number;

  @ManyToOne(() => Warehouse, { nullable: true })
  @JoinColumn({ name: 'destination_warehouse_id' })
  destinationWarehouse?: Warehouse;

  @Column({ name: 'destination_line', length: 100, nullable: true })
  destinationLine?: string;

  @Column({ length: 20, default: 'NORMAL' })
  priority: string; // LOW | NORMAL | HIGH | URGENT

  @Column({ length: 30, default: PickingListStatus.DRAFT })
  status: PickingListStatus;

  @Column({ type: 'text', nullable: true })
  remarks?: string;

  @Column({ name: 'cancel_reason', type: 'text', nullable: true })
  cancelReason?: string;

  @Column({ name: 'created_by', type: 'int' })
  createdBy: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'created_by' })
  creator: AppUser;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => MaterialPickingListLine, (l) => l.pickingList, { cascade: true })
  lines: MaterialPickingListLine[];
}
