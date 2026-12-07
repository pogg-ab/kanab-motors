import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ProductionPlan } from './production-plan.entity';
import { ProductItem } from '../../products/entities/product-item.entity';
import { Bom } from '../../ckd-skd/entities/bom.entity';

@Entity('production_plan_line')
export class ProductionPlanLine {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'plan_line_id' })
  planLineId: string;

  @Column({ name: 'plan_id', type: 'bigint' })
  planId: string;

  @ManyToOne(() => ProductionPlan, (p) => p.lines, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'plan_id' })
  plan: ProductionPlan;

  @Column({ name: 'item_id', type: 'bigint' })
  itemId: string;

  @ManyToOne(() => ProductItem)
  @JoinColumn({ name: 'item_id' })
  item: ProductItem;

  @Column({ name: 'bom_id', type: 'bigint' })
  bomId: string;

  @ManyToOne(() => Bom)
  @JoinColumn({ name: 'bom_id' })
  bom: Bom;

  @Column({ name: 'planned_quantity', type: 'numeric', precision: 12, scale: 2 })
  plannedQuantity: number;

  @Column({ name: 'ordered_quantity', type: 'numeric', precision: 12, scale: 2, default: 0 })
  orderedQuantity: number;

  @Column({ name: 'planned_start_date', type: 'date' })
  plannedStartDate: string;

  @Column({ name: 'planned_completion_date', type: 'date' })
  plannedCompletionDate: string;

  @Column({ name: 'production_line', length: 100, nullable: true })
  productionLine?: string;

  @Column({ type: 'text', nullable: true })
  remarks?: string;
}
