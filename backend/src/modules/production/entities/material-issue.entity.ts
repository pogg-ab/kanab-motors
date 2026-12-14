import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { ProductionOrder } from './production-order.entity';
import { MaterialPickingList } from './material-picking-list.entity';
import { Warehouse } from '../../lookups/entities/warehouse.entity';
import { AppUser } from '../../auth/entities/app-user.entity';
import { MaterialIssueLine } from './material-issue-line.entity';

export enum MaterialIssueStatus {
  POSTED = 'POSTED',
  REVERSED = 'REVERSED',
}

@Entity('material_issue')
export class MaterialIssue {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'issue_id' })
  issueId: string;

  @Column({ name: 'issue_number', length: 60, unique: true })
  issueNumber: string;

  @Column({ name: 'order_id', type: 'bigint' })
  orderId: string;

  @ManyToOne(() => ProductionOrder, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: ProductionOrder;

  @Column({ name: 'picking_list_id', type: 'bigint', nullable: true })
  pickingListId?: string;

  @ManyToOne(() => MaterialPickingList, { nullable: true })
  @JoinColumn({ name: 'picking_list_id' })
  pickingList?: MaterialPickingList;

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

  @Column({ length: 20, default: MaterialIssueStatus.POSTED })
  status: MaterialIssueStatus;

  @Column({ name: 'idempotency_key', length: 120, nullable: true })
  idempotencyKey?: string;

  @Column({ type: 'text', nullable: true })
  remarks?: string;

  @Column({ name: 'issued_by', type: 'int' })
  issuedBy: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'issued_by' })
  issuer: AppUser;

  @Column({ name: 'received_by', type: 'int', nullable: true })
  receivedBy?: number;

  @ManyToOne(() => AppUser, { nullable: true })
  @JoinColumn({ name: 'received_by' })
  receiver?: AppUser;

  @CreateDateColumn({ name: 'issued_at', type: 'timestamptz' })
  issuedAt: Date;

  @Column({ name: 'reversed_by', type: 'int', nullable: true })
  reversedBy?: number;

  @Column({ name: 'reversed_at', type: 'timestamptz', nullable: true })
  reversedAt?: Date;

  @Column({ name: 'reversal_reason', type: 'text', nullable: true })
  reversalReason?: string;

  @OneToMany(() => MaterialIssueLine, (l) => l.issue, { cascade: true })
  lines: MaterialIssueLine[];
}
