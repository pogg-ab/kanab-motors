import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { AssemblyStage } from './assembly-stage.entity';
import { Warehouse } from '../../lookups/entities/warehouse.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

export enum WorkstationStatus {
  AVAILABLE = 'AVAILABLE',
  OCCUPIED = 'OCCUPIED',
  MAINTENANCE = 'MAINTENANCE',
  INACTIVE = 'INACTIVE',
}

@Entity('assembly_workstation')
export class AssemblyWorkstation {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'workstation_id' })
  workstationId: string;

  @Column({ name: 'workstation_code', length: 50, unique: true })
  workstationCode: string;

  @Column({ name: 'workstation_name', length: 150 })
  workstationName: string;

  @Column({ name: 'production_line', length: 100, nullable: true })
  productionLine?: string;

  @Column({ name: 'stage_id', type: 'bigint', nullable: true })
  stageId?: string;

  @ManyToOne(() => AssemblyStage, { nullable: true })
  @JoinColumn({ name: 'stage_id' })
  stage?: AssemblyStage;

  @Column({ name: 'workstation_type', length: 60, nullable: true })
  workstationType?: string;

  @Column({ name: 'physical_location', length: 200, nullable: true })
  physicalLocation?: string;

  @Column({ name: 'warehouse_id', type: 'int', nullable: true })
  warehouseId?: number;

  @ManyToOne(() => Warehouse, { nullable: true })
  @JoinColumn({ name: 'warehouse_id' })
  warehouse?: Warehouse;

  @Column({ name: 'supervisor_user_id', type: 'int', nullable: true })
  supervisorUserId?: number;

  @ManyToOne(() => AppUser, { nullable: true })
  @JoinColumn({ name: 'supervisor_user_id' })
  supervisor?: AppUser;

  @Column({ type: 'int', default: 1 })
  capacity: number;

  @Column({ length: 25, default: WorkstationStatus.AVAILABLE })
  status: WorkstationStatus;

  @Column({ name: 'applicable_item_ids', type: 'jsonb', default: [] })
  applicableItemIds: string[];

  @Column({ name: 'operation_codes', type: 'jsonb', default: [] })
  operationCodes: string[];

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @Column({ name: 'created_by', type: 'int' })
  createdBy: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', nullable: true })
  updatedAt?: Date;
}
