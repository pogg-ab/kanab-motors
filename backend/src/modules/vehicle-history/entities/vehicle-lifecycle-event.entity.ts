import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { AppUser } from '../../auth/entities/app-user.entity';

@Entity('vehicle_lifecycle_event')
export class VehicleLifecycleEvent {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'event_id' })
  eventId: string;

  @Column({ name: 'production_unit_id', type: 'bigint', nullable: true })
  productionUnitId?: string;

  @Column({ name: 'vehicle_unit_id', type: 'bigint', nullable: true })
  vehicleUnitId?: string;

  @Column({ name: 'vin_number', length: 100 })
  vinNumber: string;

  @Column({ name: 'event_type', length: 60 })
  eventType: string;

  @Column({ name: 'source_module', length: 40 })
  sourceModule: string;

  @Column({ name: 'source_entity_type', length: 60, nullable: true })
  sourceEntityType?: string;

  @Column({ name: 'source_entity_id', length: 80, nullable: true })
  sourceEntityId?: string;

  @Column({ name: 'event_at', type: 'timestamptz', default: () => 'NOW()' })
  eventAt: Date;

  @Column({ name: 'performed_by', type: 'int', nullable: true })
  performedBy?: number;

  @ManyToOne(() => AppUser, { nullable: true })
  @JoinColumn({ name: 'performed_by' })
  actor?: AppUser;

  @Column({ name: 'stage_or_location', length: 150, nullable: true })
  stageOrLocation?: string;

  @Column({ name: 'outcome_status', length: 60, nullable: true })
  outcomeStatus?: string;

  @Column({ type: 'text', nullable: true })
  remarks?: string;

  @Column({ name: 'metadata_json', type: 'jsonb', default: {} })
  metadataJson: Record<string, any>;
}
