import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ProductionPlan } from './production-plan.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

@Entity('production_plan_revision')
export class ProductionPlanRevision {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'revision_id' })
  revisionId: string;

  @Column({ name: 'plan_id', type: 'bigint' })
  planId: string;

  @ManyToOne(() => ProductionPlan, (p) => p.revisions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'plan_id' })
  plan: ProductionPlan;

  @Column({ name: 'revision_number', type: 'int' })
  revisionNumber: number;

  @Column({ name: 'change_summary', type: 'text' })
  changeSummary: string;

  @Column({ name: 'previous_snapshot', type: 'jsonb', nullable: true })
  previousSnapshot?: Record<string, any>;

  @Column({ name: 'new_snapshot', type: 'jsonb', nullable: true })
  newSnapshot?: Record<string, any>;

  @Column({ name: 'changed_by', type: 'int' })
  changedBy: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'changed_by' })
  changer: AppUser;

  @CreateDateColumn({ name: 'changed_at', type: 'timestamptz' })
  changedAt: Date;
}
