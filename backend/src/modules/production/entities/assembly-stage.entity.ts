import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ProductItem } from '../../products/entities/product-item.entity';

@Entity('assembly_stage')
export class AssemblyStage {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'stage_id' })
  stageId: string;

  @Column({ name: 'stage_code', length: 50, unique: true })
  stageCode: string;

  @Column({ name: 'stage_name', length: 150 })
  stageName: string;

  @Column({ name: 'sequence_no', type: 'int' })
  sequenceNo: number;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'item_id', type: 'bigint', nullable: true })
  itemId?: string;

  @ManyToOne(() => ProductItem, { nullable: true })
  @JoinColumn({ name: 'item_id' })
  item?: ProductItem;

  @Column({ name: 'responsible_department', length: 100, nullable: true })
  responsibleDepartment?: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'created_by', type: 'int' })
  createdBy: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', nullable: true })
  updatedAt?: Date;
}
