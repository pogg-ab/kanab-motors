import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ProductionUnit } from './production-unit.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

@Entity('production_unit_vin_history')
export class ProductionUnitVinHistory {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'vin_history_id' })
  vinHistoryId: string;

  @Column({ name: 'production_unit_id', type: 'bigint' })
  productionUnitId: string;

  @ManyToOne(() => ProductionUnit, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'production_unit_id' })
  productionUnit: ProductionUnit;

  @Column({ name: 'order_id', type: 'bigint' })
  orderId: string;

  @Column({ length: 20 })
  action: string; // ASSIGNED | REASSIGNED | CLEARED

  @Column({ name: 'previous_vin', length: 100, nullable: true })
  previousVin?: string;

  @Column({ name: 'new_vin', length: 100, nullable: true })
  newVin?: string;

  @Column({ name: 'serial_id', type: 'bigint', nullable: true })
  serialId?: string;

  @Column({ type: 'text', nullable: true })
  reason?: string;

  @Column({ name: 'changed_by', type: 'int' })
  changedBy: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'changed_by' })
  changer: AppUser;

  @CreateDateColumn({ name: 'changed_at', type: 'timestamptz' })
  changedAt: Date;
}
