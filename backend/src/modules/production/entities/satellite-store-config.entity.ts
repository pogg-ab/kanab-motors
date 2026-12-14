import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Warehouse } from '../../lookups/entities/warehouse.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

@Entity('satellite_store_config')
export class SatelliteStoreConfig {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'config_id' })
  configId: string;

  @Column({ name: 'warehouse_id', type: 'int', unique: true })
  warehouseId: number;

  @ManyToOne(() => Warehouse)
  @JoinColumn({ name: 'warehouse_id' })
  warehouse: Warehouse;

  @Column({ name: 'store_role', length: 40, default: 'SATELLITE_STORE' })
  storeRole: string; // PRODUCTION_WAREHOUSE | ASSEMBLY_LINE | SATELLITE_STORE | LINE_SIDE | QUARANTINE | RETURN_WAREHOUSE

  @Column({ name: 'production_line', length: 100, nullable: true })
  productionLine?: string;

  @Column({ length: 100, nullable: true })
  workstation?: string;

  @Column({ name: 'storekeeper_user_id', type: 'int', nullable: true })
  storekeeperUserId?: number;

  @ManyToOne(() => AppUser, { nullable: true })
  @JoinColumn({ name: 'storekeeper_user_id' })
  storekeeper?: AppUser;

  @Column({ name: 'allowed_categories', type: 'text', nullable: true })
  allowedCategories?: string;

  @Column({ name: 'min_quantity', type: 'numeric', precision: 18, scale: 4, default: 0 })
  minQuantity: number;

  @Column({ name: 'max_quantity', type: 'numeric', precision: 18, scale: 4, default: 0 })
  maxQuantity: number;

  @Column({ name: 'reorder_quantity', type: 'numeric', precision: 18, scale: 4, default: 0 })
  reorderQuantity: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
