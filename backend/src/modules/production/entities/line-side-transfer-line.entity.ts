import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { LineSideTransfer } from './line-side-transfer.entity';
import { ProductItem } from '../../products/entities/product-item.entity';
import { CkdSkdBatch } from '../../ckd-skd/entities/ckd-skd-batch.entity';
import { CkdSkdSerial } from '../../ckd-skd/entities/ckd-skd-serial.entity';

@Entity('line_side_transfer_line')
export class LineSideTransferLine {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'transfer_line_id' })
  transferLineId: string;

  @Column({ name: 'transfer_id', type: 'bigint' })
  transferId: string;

  @ManyToOne(() => LineSideTransfer, (t) => t.lines, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'transfer_id' })
  transfer: LineSideTransfer;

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

  @Column({ name: 'requested_quantity', type: 'numeric', precision: 18, scale: 4 })
  requestedQuantity: number;

  @Column({ name: 'dispatched_quantity', type: 'numeric', precision: 18, scale: 4, default: 0 })
  dispatchedQuantity: number;

  @Column({ name: 'received_quantity', type: 'numeric', precision: 18, scale: 4, default: 0 })
  receivedQuantity: number;

  @Column({ name: 'discrepancy_quantity', type: 'numeric', precision: 18, scale: 4, default: 0 })
  discrepancyQuantity: number;

  @Column({ name: 'discrepancy_reason', type: 'text', nullable: true })
  discrepancyReason?: string;
}
