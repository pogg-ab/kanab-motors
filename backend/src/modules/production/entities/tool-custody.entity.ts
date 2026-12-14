import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ProductItem } from '../../products/entities/product-item.entity';
import { Warehouse } from '../../lookups/entities/warehouse.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

export enum ToolCustodyStatus {
  ISSUED = 'ISSUED',
  RETURNED = 'RETURNED',
  DAMAGED = 'DAMAGED',
}

@Entity('tool_custody')
export class ToolCustody {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'custody_id' })
  custodyId: string;

  @Column({ name: 'custody_number', length: 60, unique: true })
  custodyNumber: string;

  @Column({ name: 'tool_item_id', type: 'bigint' })
  toolItemId: string;

  @ManyToOne(() => ProductItem)
  @JoinColumn({ name: 'tool_item_id' })
  toolItem: ProductItem;

  @Column({ name: 'tool_serial_code', length: 100, nullable: true })
  toolSerialCode?: string;

  @Column({ name: 'warehouse_id', type: 'int' })
  warehouseId: number;

  @ManyToOne(() => Warehouse)
  @JoinColumn({ name: 'warehouse_id' })
  warehouse: Warehouse;

  @Column({ name: 'employee_user_id', type: 'int' })
  employeeUserId: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'employee_user_id' })
  employee: AppUser;

  @Column({ length: 100, nullable: true })
  workstation?: string;

  @Column({ type: 'numeric', precision: 18, scale: 4, default: 1 })
  quantity: number;

  @Column({ length: 20, default: ToolCustodyStatus.ISSUED })
  status: ToolCustodyStatus;

  @Column({ name: 'issued_condition', length: 60, default: 'GOOD' })
  issuedCondition: string;

  @Column({ name: 'return_condition', length: 60, nullable: true })
  returnCondition?: string;

  @Column({ type: 'text', nullable: true })
  remarks?: string;

  @Column({ name: 'issued_by', type: 'int' })
  issuedBy: number;

  @CreateDateColumn({ name: 'issued_at', type: 'timestamptz' })
  issuedAt: Date;

  @Column({ name: 'returned_by', type: 'int', nullable: true })
  returnedBy?: number;

  @Column({ name: 'returned_at', type: 'timestamptz', nullable: true })
  returnedAt?: Date;
}
