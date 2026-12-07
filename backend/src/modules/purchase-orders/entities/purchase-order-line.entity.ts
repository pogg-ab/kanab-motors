import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { ProductItem } from '../../products/entities/product-item.entity';
import { PurchaseOrder } from './purchase-order.entity';

@Entity('purchase_order_line')
@Index('idx_po_line_po', ['poId'])
@Index('idx_po_line_item', ['itemId'])
export class PurchaseOrderLine {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'po_line_id' })
  poLineId: string;

  @Column({ name: 'po_id', type: 'bigint' })
  poId: string;

  @ManyToOne(() => PurchaseOrder, (po) => po.lines, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'po_id' })
  purchaseOrder: PurchaseOrder;

  @Column({ name: 'item_id', type: 'bigint' })
  itemId: string;

  @ManyToOne(() => ProductItem)
  @JoinColumn({ name: 'item_id' })
  item: ProductItem;

  @Column({ name: 'quantity_ordered', type: 'numeric', precision: 12, scale: 2 })
  quantityOrdered: number;

  @Column({ name: 'unit_price', type: 'numeric', precision: 18, scale: 4 })
  unitPrice: number;

  @Column({ type: 'varchar', length: 10 })
  currency: string;

  @Column({
    name: 'line_total',
    type: 'numeric',
    precision: 18,
    scale: 2,
    insert: false,
    update: false,
    asExpression: 'quantity_ordered * unit_price',
    generatedType: 'STORED',
  })
  lineTotal: number;

  @Column({ name: 'hsn_sac_code', length: 50, default: '8711.20' })
  hsnSacCode: string;

  @Column({ length: 20, default: 'PCS' })
  uom: string;

  @Column({ name: 'item_description', type: 'text', nullable: true })
  itemDescription?: string;

  @Column({ name: 'procurement_purpose', type: 'varchar', length: 30, default: 'GENERAL_PURCHASE' })
  procurementPurpose: string; // CKD_ASSEMBLY, SKD_ASSEMBLY, SPARE_PARTS, GENERAL_PURCHASE, OTHER
}
