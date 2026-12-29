import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('vehicle_warranty_service_ref')
export class VehicleWarrantyServiceRef {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'record_id' })
  recordId: string;

  @Column({ name: 'vin_number', length: 100 })
  vinNumber: string;

  @Column({ name: 'vehicle_unit_id', type: 'bigint', nullable: true })
  vehicleUnitId?: string;

  @Column({ name: 'record_type', length: 40 })
  recordType: string; // WARRANTY_POLICY | WARRANTY_CLAIM | SERVICE_ORDER

  @Column({ name: 'reference_number', length: 100 })
  referenceNumber: string;

  @Column({ name: 'start_date', type: 'date', nullable: true })
  startDate?: string;

  @Column({ name: 'end_date', type: 'date', nullable: true })
  endDate?: string;

  @Column({ name: 'policy_name', length: 150, nullable: true })
  policyName?: string;

  @Column({ name: 'dealer_or_service_center', length: 150, nullable: true })
  dealerOrServiceCenter?: string;

  @Column({ name: 'fault_description', type: 'text', nullable: true })
  faultDescription?: string;

  @Column({ name: 'replaced_serial_number', length: 150, nullable: true })
  replacedSerialNumber?: string;

  @Column({ name: 'parts_consumed', type: 'text', nullable: true })
  partsConsumed?: string;

  @Column({ name: 'repair_details', type: 'text', nullable: true })
  repairDetails?: string;

  @Column({ name: 'technician_name', length: 120, nullable: true })
  technicianName?: string;

  @Column({ length: 60, nullable: true })
  disposition?: string;

  @Column({ name: 'event_date', type: 'timestamptz', default: () => 'NOW()' })
  eventDate: Date;

  @Column({ name: 'created_by', type: 'int', nullable: true })
  createdBy?: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
