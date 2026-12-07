import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ProductionOrder } from './production-order.entity';
import { ProductItem } from '../../products/entities/product-item.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

export enum ProductionOrderExceptionType {
  PARTIAL_RELEASE = 'PARTIAL_RELEASE',
  MATERIAL_SUBSTITUTION = 'MATERIAL_SUBSTITUTION',
  PLAN_QUANTITY_OVERRIDE = 'PLAN_QUANTITY_OVERRIDE',
  AMENDMENT = 'AMENDMENT',
  OTHER = 'OTHER',
}

@Entity('production_order_exception')
export class ProductionOrderException {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'exception_id' })
  exceptionId: string;

  @Column({ name: 'order_id', type: 'bigint' })
  orderId: string;

  @ManyToOne(() => ProductionOrder, (o) => o.exceptions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: ProductionOrder;

  @Column({ name: 'exception_type', length: 40 })
  exceptionType: ProductionOrderExceptionType;

  @Column({ name: 'component_item_id', type: 'bigint', nullable: true })
  componentItemId?: string;

  @ManyToOne(() => ProductItem, { nullable: true })
  @JoinColumn({ name: 'component_item_id' })
  componentItem?: ProductItem;

  @Column({ name: 'substitute_item_id', type: 'bigint', nullable: true })
  substituteItemId?: string;

  @ManyToOne(() => ProductItem, { nullable: true })
  @JoinColumn({ name: 'substitute_item_id' })
  substituteItem?: ProductItem;

  @Column({ type: 'text' })
  reason: string;

  @Column({ name: 'approved_by', type: 'int', nullable: true })
  approvedBy?: number;

  @ManyToOne(() => AppUser, { nullable: true })
  @JoinColumn({ name: 'approved_by' })
  approver?: AppUser;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt?: Date;

  @Column({ name: 'created_by', type: 'int' })
  createdBy: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
