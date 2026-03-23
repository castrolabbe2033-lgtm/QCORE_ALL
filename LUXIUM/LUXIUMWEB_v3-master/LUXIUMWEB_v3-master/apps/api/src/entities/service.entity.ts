import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { ServiceCategory } from './service-category.entity';
import { ProfessionalProfile } from './professional-profile.entity';

@Entity('services')
export class Service {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'int' })
  priceClp: number;

  @Column({ type: 'int' })
  durationMinutes: number;

  @ManyToOne(() => ServiceCategory, (cat) => cat.services, { onDelete: 'SET NULL' })
  @JoinColumn()
  category: ServiceCategory;

  @Column({ type: 'uuid', nullable: true })
  categoryId: string;

  @ManyToOne(() => ProfessionalProfile, { onDelete: 'CASCADE' })
  @JoinColumn()
  professional: ProfessionalProfile;

  @Column({ type: 'uuid' })
  professionalId: string;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
