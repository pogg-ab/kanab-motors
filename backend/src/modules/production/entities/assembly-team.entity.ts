import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { AppUser } from '../../auth/entities/app-user.entity';
import { AssemblyTeamMember } from './assembly-team-member.entity';

@Entity('assembly_team')
export class AssemblyTeam {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', name: 'team_id' })
  teamId: string;

  @Column({ name: 'team_code', length: 50, unique: true })
  teamCode: string;

  @Column({ name: 'team_name', length: 150 })
  teamName: string;

  @Column({ name: 'production_line', length: 100, nullable: true })
  productionLine?: string;

  @Column({ name: 'supervisor_user_id', type: 'int', nullable: true })
  supervisorUserId?: number;

  @ManyToOne(() => AppUser, { nullable: true })
  @JoinColumn({ name: 'supervisor_user_id' })
  supervisor?: AppUser;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'created_by', type: 'int' })
  createdBy: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', nullable: true })
  updatedAt?: Date;

  @OneToMany(() => AssemblyTeamMember, (m) => m.team, { cascade: true })
  members: AssemblyTeamMember[];
}
