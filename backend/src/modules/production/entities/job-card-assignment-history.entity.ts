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
import { AssemblyTeam } from './assembly-team.entity';
import { AssemblyWorkstation } from './assembly-workstation.entity';

@Entity('job_card_assignment_history')
export class JobCardAssignmentHistory {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'assignment_id' })
  assignmentId: string;

  @Column({ name: 'job_card_id', type: 'bigint' })
  jobCardId: string;

  @ManyToOne(() => JobCard, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'job_card_id' })
  jobCard: JobCard;

  @Column({ name: 'assigned_user_id', type: 'int', nullable: true })
  assignedUserId?: number;

  @ManyToOne(() => AppUser, { nullable: true })
  @JoinColumn({ name: 'assigned_user_id' })
  assignedUser?: AppUser;

  @Column({ name: 'assigned_team_id', type: 'bigint', nullable: true })
  assignedTeamId?: string;

  @ManyToOne(() => AssemblyTeam, { nullable: true })
  @JoinColumn({ name: 'assigned_team_id' })
  assignedTeam?: AssemblyTeam;

  @Column({ name: 'workstation_id', type: 'bigint', nullable: true })
  workstationId?: string;

  @ManyToOne(() => AssemblyWorkstation, { nullable: true })
  @JoinColumn({ name: 'workstation_id' })
  workstation?: AssemblyWorkstation;

  @Column({ name: 'workstation_name', length: 100, nullable: true })
  workstationName?: string;

  @Column({ type: 'text', nullable: true })
  reason?: string;

  @Column({ name: 'assigned_by', type: 'int' })
  assignedBy: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'assigned_by' })
  assigner: AppUser;

  @CreateDateColumn({ name: 'assigned_at', type: 'timestamptz' })
  assignedAt: Date;
}
