import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ProductionOrder } from './production-order.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

@Entity('production_order_status_history')
export class ProductionOrderStatusHistory {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'history_id' })
  historyId: string;

  @Column({ name: 'order_id', type: 'bigint' })
  orderId: string;

  @ManyToOne(() => ProductionOrder, (o) => o.statusHistory, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: ProductionOrder;

  @Column({ name: 'from_status', length: 30, nullable: true })
  fromStatus?: string;

  @Column({ name: 'to_status', length: 30 })
  toStatus: string;

  @Column({ type: 'text', nullable: true })
  reason?: string;

  @Column({ name: 'changed_by', type: 'int' })
  changedBy: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'changed_by' })
  changer: AppUser;

  @CreateDateColumn({ name: 'changed_at', type: 'timestamptz' })
  changedAt: Date;
}
