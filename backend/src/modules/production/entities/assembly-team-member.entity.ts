import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { AssemblyTeam } from './assembly-team.entity';
import { AppUser } from '../../auth/entities/app-user.entity';

@Entity('assembly_team_member')
export class AssemblyTeamMember {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'member_id' })
  memberId: string;

  @Column({ name: 'team_id', type: 'bigint' })
  teamId: string;

  @ManyToOne(() => AssemblyTeam, (t) => t.members, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'team_id' })
  team: AssemblyTeam;

  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  @ManyToOne(() => AppUser)
  @JoinColumn({ name: 'user_id' })
  user: AppUser;

  @Column({ name: 'role_in_team', length: 80, default: 'TECHNICIAN' })
  roleInTeam: string;

  @Column({ type: 'jsonb', default: [] })
  skills: string[];

  @Column({ name: 'hourly_rate', type: 'numeric', precision: 12, scale: 2, default: 0 })
  hourlyRate: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'joined_at', type: 'timestamptz' })
  joinedAt: Date;
}
