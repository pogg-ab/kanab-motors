import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { JobCard } from './job-card.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

@Entity('job_card_status_history')
export class JobCardStatusHistory {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'history_id' })
  historyId: string;

  @Column({ name: 'job_card_id', type: 'bigint' })
  jobCardId: string;

  @ManyToOne(() => JobCard, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'job_card_id' })
  jobCard: JobCard;

  @Column({ name: 'from_status', length: 30, nullable: true })
  fromStatus?: string;

  @Column({ name: 'to_status', length: 30 })
  toStatus: string;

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
