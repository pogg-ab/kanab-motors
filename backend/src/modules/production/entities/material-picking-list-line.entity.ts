import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { MaterialPickingList } from './material-picking-list.entity';
import { MaterialReservation } from './material-reservation.entity';
import { ProductionOrderMaterial } from './production-order-material.entity';
import { ProductItem } from '../../products/entities/product-item.entity';
import { Warehouse } from '../../lookups/entities/warehouse.entity';
import { CkdSkdBatch } from '../../ckd-skd/entities/ckd-skd-batch.entity';
import { CkdSkdSerial } from '../../ckd-skd/entities/ckd-skd-serial.entity';

@Entity('material_picking_list_line')
export class MaterialPickingListLine {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'picking_line_id' })
  pickingLineId: string;

  @Column({ name: 'picking_list_id', type: 'bigint' })
  pickingListId: string;

  @ManyToOne(() => MaterialPickingList, (p) => p.lines, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'picking_list_id' })
  pickingList: MaterialPickingList;

  @Column({ name: 'reservation_id', type: 'bigint', nullable: true })
  reservationId?: string;

  @ManyToOne(() => MaterialReservation, { nullable: true })
  @JoinColumn({ name: 'reservation_id' })
  reservation?: MaterialReservation;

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

  @Column({ name: 'source_warehouse_id', type: 'int' })
  sourceWarehouseId: number;

  @ManyToOne(() => Warehouse)
  @JoinColumn({ name: 'source_warehouse_id' })
  sourceWarehouse: Warehouse;

  @Column({ name: 'source_location_code', length: 60, nullable: true })
  sourceLocationCode?: string;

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

  @Column({ name: 'required_quantity', type: 'numeric', precision: 18, scale: 4 })
  requiredQuantity: number;

  @Column({ name: 'reserved_quantity', type: 'numeric', precision: 18, scale: 4 })
  reservedQuantity: number;

  @Column({ name: 'picked_quantity', type: 'numeric', precision: 18, scale: 4, default: 0 })
  pickedQuantity: number;

  @Column({ name: 'issued_quantity', type: 'numeric', precision: 18, scale: 4, default: 0 })
  issuedQuantity: number;

  @Column({ name: 'barcode_ref', length: 120, nullable: true })
  barcodeRef?: string;
}
