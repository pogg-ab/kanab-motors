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

export enum WorkSessionStatus {
  ACTIVE = 'ACTIVE',
  PAUSED = 'PAUSED',
  COMPLETED = 'COMPLETED',
}

@Entity('job_card_work_session')
export class JobCardWorkSession {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'session_id' })
  sessionId: string;

  @Column({ name: 'job_card_id', type: 'bigint' })
  jobCardId: string;

  @ManyToOne(() => JobCard, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'job_card_id' })
  jobCard: JobCard;

  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'user_id' })
  user: AppUser;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt: Date;

  @Column({ name: 'paused_at', type: 'timestamptz', nullable: true })
  pausedAt?: Date;

  @Column({ name: 'resumed_at', type: 'timestamptz', nullable: true })
  resumedAt?: Date;

  @Column({ name: 'ended_at', type: 'timestamptz', nullable: true })
  endedAt?: Date;

  @Column({ name: 'active_minutes', type: 'int', default: 0 })
  activeMinutes: number;

  @Column({ name: 'hold_minutes', type: 'int', default: 0 })
  holdMinutes: number;

  @Column({ length: 20, default: WorkSessionStatus.ACTIVE })
  status: WorkSessionStatus;

  @Column({ name: 'is_manual_correction', type: 'boolean', default: false })
  isManualCorrection: boolean;

  @Column({ name: 'correction_reason', type: 'text', nullable: true })
  correctionReason?: string;

  @Column({ name: 'corrected_by', type: 'int', nullable: true })
  correctedBy?: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
