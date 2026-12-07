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

@Entity('assembly_operation_template')
export class AssemblyOperationTemplate {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'template_id' })
  templateId: string;

  @Column({ name: 'item_id', type: 'bigint', nullable: true })
  itemId?: string;

  @ManyToOne(() => ProductItem, { nullable: true })
  @JoinColumn({ name: 'item_id' })
  item?: ProductItem;

  @Column({ name: 'operation_code', length: 50 })
  operationCode: string;

  @Column({ name: 'operation_name', length: 150 })
  operationName: string;

  @Column({ name: 'sequence_no', type: 'int' })
  sequenceNo: number;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'expected_duration_minutes', type: 'int', default: 30 })
  expectedDurationMinutes: number;

  @Column({ name: 'responsible_department', length: 100, nullable: true })
  responsibleDepartment?: string;

  @Column({ length: 100, nullable: true })
  workstation?: string;

  @Column({ name: 'production_line', length: 100, nullable: true })
  productionLine?: string;

  @Column({ name: 'required_tools', type: 'text', nullable: true })
  requiredTools?: string;

  @Column({ name: 'is_mandatory', type: 'boolean', default: true })
  isMandatory: boolean;

  @Column({ name: 'is_quality_checkpoint', type: 'boolean', default: false })
  isQualityCheckpoint: boolean;

  @Column({ name: 'tracking_mode', length: 10, default: 'UNIT' })
  trackingMode: 'UNIT' | 'ORDER';

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'created_by', type: 'int' })
  createdBy: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', nullable: true })
  updatedAt?: Date;
}
