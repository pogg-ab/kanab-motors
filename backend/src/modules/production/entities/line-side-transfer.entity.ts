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
import { ProductionOrder } from './production-order.entity';
import { AppUser } from '../../auth/entities/app-user.entity';
import { LineSideTransferLine } from './line-side-transfer-line.entity';

export enum LineTransferStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  APPROVED = 'APPROVED',
  IN_TRANSIT = 'IN_TRANSIT',
  RECEIVED = 'RECEIVED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

@Entity('line_side_transfer')
export class LineSideTransfer {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'transfer_id' })
  transferId: string;

  @Column({ name: 'transfer_number', length: 60, unique: true })
  transferNumber: string;

  @Column({ name: 'order_id', type: 'bigint', nullable: true })
  orderId?: string;

  @ManyToOne(() => ProductionOrder, { nullable: true })
  @JoinColumn({ name: 'order_id' })
  order?: ProductionOrder;

  @Column({ name: 'source_warehouse_id', type: 'int' })
  sourceWarehouseId: number;

  @ManyToOne(() => Warehouse)
  @JoinColumn({ name: 'source_warehouse_id' })
  sourceWarehouse: Warehouse;

  @Column({ name: 'destination_warehouse_id', type: 'int' })
  destinationWarehouseId: number;

  @ManyToOne(() => Warehouse)
  @JoinColumn({ name: 'destination_warehouse_id' })
  destinationWarehouse: Warehouse;

  @Column({ name: 'production_line', length: 100, nullable: true })
  productionLine?: string;

  @Column({ name: 'is_replenishment_request', type: 'boolean', default: false })
  isReplenishmentRequest: boolean;

  @Column({ length: 30, default: LineTransferStatus.DRAFT })
  status: LineTransferStatus;

  @Column({ type: 'text', nullable: true })
  remarks?: string;

  @Column({ name: 'requested_by', type: 'int' })
  requestedBy: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'requested_by' })
  requester: AppUser;

  @Column({ name: 'approved_by', type: 'int', nullable: true })
  approvedBy?: number;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt?: Date;

  @Column({ name: 'received_by', type: 'int', nullable: true })
  receivedBy?: number;

  @Column({ name: 'received_at', type: 'timestamptz', nullable: true })
  receivedAt?: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => LineSideTransferLine, (l) => l.transfer, { cascade: true })
  lines: LineSideTransferLine[];
}
