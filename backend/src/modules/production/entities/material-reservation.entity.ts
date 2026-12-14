import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ProductionOrder } from './production-order.entity';
import { ProductionOrderMaterial } from './production-order-material.entity';
import { ProductItem } from '../../products/entities/product-item.entity';
import { Warehouse } from '../../lookups/entities/warehouse.entity';
import { CkdSkdBatch } from '../../ckd-skd/entities/ckd-skd-batch.entity';
import { CkdSkdSerial } from '../../ckd-skd/entities/ckd-skd-serial.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

export enum MaterialReservationStatus {
  ACTIVE = 'ACTIVE',
  CONSUMED = 'CONSUMED',
  RELEASED = 'RELEASED',
  CANCELLED = 'CANCELLED',
}

@Entity('material_reservation')
export class MaterialReservation {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'reservation_id' })
  reservationId: string;

  @Column({ name: 'order_id', type: 'bigint' })
  orderId: string;

  @ManyToOne(() => ProductionOrder, (o) => o.reservations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: ProductionOrder;

  @Column({ name: 'material_id', type: 'bigint', nullable: true })
  materialId?: string;

  @ManyToOne(() => ProductionOrderMaterial, { nullable: true })
  @JoinColumn({ name: 'material_id' })
  material?: ProductionOrderMaterial;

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

  @Column({ name: 'reserved_quantity', type: 'numeric', precision: 18, scale: 4 })
  reservedQuantity: number;

  @Column({ name: 'picked_quantity', type: 'numeric', precision: 18, scale: 4, default: 0 })
  pickedQuantity: number;

  @Column({ name: 'issued_quantity', type: 'numeric', precision: 18, scale: 4, default: 0 })
  issuedQuantity: number;

  @Column({ name: 'reservation_strategy', length: 20, default: 'FIFO' })
  reservationStrategy: string;

  @Column({ length: 20, default: MaterialReservationStatus.ACTIVE })
  status: MaterialReservationStatus;

  @Column({ name: 'idempotency_key', length: 120, nullable: true })
  idempotencyKey?: string;

  @Column({ name: 'reserved_by', type: 'int' })
  reservedBy: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'reserved_by' })
  reserver: AppUser;

  @CreateDateColumn({ name: 'reserved_at', type: 'timestamptz' })
  reservedAt: Date;

  @Column({ name: 'released_by', type: 'int', nullable: true })
  releasedBy?: number;

  @Column({ name: 'released_at', type: 'timestamptz', nullable: true })
  releasedAt?: Date;

  @Column({ name: 'release_reason', type: 'text', nullable: true })
  releaseReason?: string;
}
