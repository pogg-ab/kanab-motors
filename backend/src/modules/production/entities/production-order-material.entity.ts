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
import { UnitOfMeasure } from '../../products/entities/unit-of-measure.entity';

@Entity('production_order_material')
export class ProductionOrderMaterial {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'material_id' })
  materialId: string;

  @Column({ name: 'order_id', type: 'bigint' })
  orderId: string;

  @ManyToOne(() => ProductionOrder, (o) => o.materials, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: ProductionOrder;

  @Column({ name: 'revision_no', type: 'int', default: 1 })
  revisionNo: number;

  @Column({ name: 'is_current', type: 'boolean', default: true })
  isCurrent: boolean;

  @Column({ name: 'component_item_id', type: 'bigint' })
  componentItemId: string;

  @ManyToOne(() => ProductItem)
  @JoinColumn({ name: 'component_item_id' })
  componentItem: ProductItem;

  @Column({ length: 250, nullable: true })
  specification?: string;

  @Column({ name: 'uom_id', type: 'smallint' })
  uomId: number;

  @ManyToOne(() => UnitOfMeasure)
  @JoinColumn({ name: 'uom_id' })
  uom: UnitOfMeasure;

  @Column({ name: 'qty_per_vehicle', type: 'numeric', precision: 18, scale: 4 })
  qtyPerVehicle: number;

  @Column({ name: 'planned_order_qty', type: 'numeric', precision: 12, scale: 2 })
  plannedOrderQty: number;

  @Column({ name: 'gross_requirement', type: 'numeric', precision: 18, scale: 4 })
  grossRequirement: number;

  @Column({ name: 'wastage_percent', type: 'numeric', precision: 6, scale: 2, default: 0 })
  wastagePercent: number;

  @Column({ name: 'wastage_quantity', type: 'numeric', precision: 18, scale: 4, default: 0 })
  wastageQuantity: number;

  @Column({ name: 'total_requirement', type: 'numeric', precision: 18, scale: 4 })
  totalRequirement: number;

  @Column({ name: 'is_optional', type: 'boolean', default: false })
  isOptional: boolean;

  @Column({ name: 'is_critical', type: 'boolean', default: false })
  isCritical: boolean;

  @Column({ name: 'is_serialized', type: 'boolean', default: false })
  isSerialized: boolean;

  @Column({ name: 'serial_type', length: 20, nullable: true })
  serialType?: string;

  @Column({ name: 'is_supplementary', type: 'boolean', default: false })
  isSupplementary: boolean;

  @Column({ name: 'supplementary_reason', type: 'text', nullable: true })
  supplementaryReason?: string;

  @Column({ name: 'approved_by', type: 'int', nullable: true })
  approvedBy?: number;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt?: Date;

  @Column({ name: 'calculated_by', type: 'int' })
  calculatedBy: number;

  @CreateDateColumn({ name: 'calculated_at', type: 'timestamptz' })
  calculatedAt: Date;
}
