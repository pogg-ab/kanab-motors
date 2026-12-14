import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { MaterialIssue } from './material-issue.entity';
import { ProductionOrderMaterial } from './production-order-material.entity';
import { MaterialReservation } from './material-reservation.entity';
import { MaterialPickingListLine } from './material-picking-list-line.entity';
import { ProductItem } from '../../products/entities/product-item.entity';
import { CkdSkdBatch } from '../../ckd-skd/entities/ckd-skd-batch.entity';
import { CkdSkdSerial } from '../../ckd-skd/entities/ckd-skd-serial.entity';

@Entity('material_issue_line')
export class MaterialIssueLine {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'issue_line_id' })
  issueLineId: string;

  @Column({ name: 'issue_id', type: 'bigint' })
  issueId: string;

  @ManyToOne(() => MaterialIssue, (i) => i.lines, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'issue_id' })
  issue: MaterialIssue;

  @Column({ name: 'material_id', type: 'bigint', nullable: true })
  materialId?: string;

  @ManyToOne(() => ProductionOrderMaterial, { nullable: true })
  @JoinColumn({ name: 'material_id' })
  material?: ProductionOrderMaterial;

  @Column({ name: 'reservation_id', type: 'bigint', nullable: true })
  reservationId?: string;

  @ManyToOne(() => MaterialReservation, { nullable: true })
  @JoinColumn({ name: 'reservation_id' })
  reservation?: MaterialReservation;

  @Column({ name: 'picking_line_id', type: 'bigint', nullable: true })
  pickingLineId?: string;

  @ManyToOne(() => MaterialPickingListLine, { nullable: true })
  @JoinColumn({ name: 'picking_line_id' })
  pickingLine?: MaterialPickingListLine;

  @Column({ name: 'component_item_id', type: 'bigint' })
  componentItemId: string;

  @ManyToOne(() => ProductItem)
  @JoinColumn({ name: 'component_item_id' })
  componentItem: ProductItem;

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

  @Column({ name: 'issued_quantity', type: 'numeric', precision: 18, scale: 4 })
  issuedQuantity: number;

  @Column({ name: 'returned_quantity', type: 'numeric', precision: 18, scale: 4, default: 0 })
  returnedQuantity: number;

  @Column({ name: 'consumed_quantity', type: 'numeric', precision: 18, scale: 4, default: 0 })
  consumedQuantity: number;

  @Column({ name: 'damaged_quantity', type: 'numeric', precision: 18, scale: 4, default: 0 })
  damagedQuantity: number;
}
