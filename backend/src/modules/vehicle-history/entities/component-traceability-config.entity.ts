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

@Entity('component_traceability_config')
export class ComponentTraceabilityConfig {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'config_id' })
  configId: string;

  @Column({ name: 'item_id', type: 'bigint', unique: true })
  itemId: string;

  @ManyToOne(() => ProductItem, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'item_id' })
  item: ProductItem;

  @Column({ name: 'component_category', length: 40 })
  componentCategory: string;

  @Column({ name: 'serial_tracking_required', type: 'boolean', default: true })
  serialTrackingRequired: boolean;

  @Column({ name: 'mandatory_for_vehicle', type: 'boolean', default: true })
  mandatoryForVehicle: boolean;

  @Column({ name: 'unique_serial_required', type: 'boolean', default: true })
  uniqueSerialRequired: boolean;

  @Column({ name: 'installation_checkpoint', length: 100, nullable: true })
  installationCheckpoint?: string;

  @Column({ name: 'replacement_allowed', type: 'boolean', default: true })
  replacementAllowed: boolean;

  @Column({ name: 'removal_approval_required', type: 'boolean', default: false })
  removalApprovalRequired: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'created_by', type: 'int', nullable: true })
  createdBy?: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
