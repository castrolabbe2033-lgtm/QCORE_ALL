import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { User, UserRole, ProfessionalProfile } from '../entities';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(ProfessionalProfile)
    private readonly profileRepo: Repository<ProfessionalProfile>,
  ) {}

  async findProfessionals(filters?: {
    commune?: string;
    specialty?: string;
    onlineOnly?: boolean;
    lat?: number;
    lng?: number;
    radiusKm?: number;
  }) {
    const qb = this.profileRepo
      .createQueryBuilder('p')
      .innerJoinAndSelect('p.user', 'u')
      .where('u.role = :role', { role: UserRole.PROFESSIONAL })
      .andWhere('u.isActive = true');

    if (filters?.onlineOnly) {
      qb.andWhere('p.isOnline = true');
    }
    if (filters?.commune) {
      qb.andWhere('p.commune = :commune', { commune: filters.commune });
    }
    if (filters?.specialty) {
      qb.andWhere('p.specialties LIKE :spec', { spec: `%${filters.specialty}%` });
    }

    // If lat/lng provided, add distance calculation
    const hasGeo = filters?.lat != null && filters?.lng != null;
    if (hasGeo) {
      qb.addSelect(
        `(6371 * acos(cos(radians(:lat)) * cos(radians(p.latitude)) * cos(radians(p.longitude) - radians(:lng)) + sin(radians(:lat)) * sin(radians(p.latitude))))`,
        'distance_km',
      );
      qb.setParameter('lat', filters!.lat);
      qb.setParameter('lng', filters!.lng);
      if (filters?.radiusKm) {
        qb.andWhere(
          `(6371 * acos(cos(radians(:lat)) * cos(radians(p.latitude)) * cos(radians(p.longitude) - radians(:lng)) + sin(radians(:lat)) * sin(radians(p.latitude)))) <= :radius`,
        );
        qb.setParameter('radius', filters.radiusKm);
      }
      qb.orderBy('distance_km', 'ASC');
    } else {
      qb.orderBy('p.rating', 'DESC');
    }

    const raw = await qb.getRawAndEntities();
    return raw.entities.map((p, i) => ({
      id: p.id,
      userId: p.userId,
      firstName: p.user.firstName,
      lastName: p.user.lastName,
      avatarUrl: p.user.avatarUrl,
      bio: p.bio,
      specialties: p.specialties,
      rating: Number(p.rating),
      totalReviews: p.totalReviews,
      isVerified: p.isVerified,
      offersDelivery: p.offersDelivery,
      latitude: p.latitude ? Number(p.latitude) : null,
      longitude: p.longitude ? Number(p.longitude) : null,
      address: p.address,
      commune: p.commune,
      isOnline: p.isOnline,
      distanceKm: hasGeo ? parseFloat(raw.raw[i]?.distance_km ?? '0') : null,
    }));
  }

  async getProfessional(profileId: string) {
    const p = await this.profileRepo.findOne({
      where: { id: profileId },
      relations: ['user'],
    });
    if (!p) throw new NotFoundException('Profesional no encontrado');
    return {
      id: p.id,
      userId: p.userId,
      firstName: p.user.firstName,
      lastName: p.user.lastName,
      avatarUrl: p.user.avatarUrl,
      phone: p.user.phone,
      bio: p.bio,
      specialties: p.specialties,
      rating: Number(p.rating),
      totalReviews: p.totalReviews,
      isVerified: p.isVerified,
      offersDelivery: p.offersDelivery,
      address: p.address,
      commune: p.commune,
      isOnline: p.isOnline,
    };
  }

  async updateProfile(userId: string, data: Partial<ProfessionalProfile>) {
    let profile = await this.profileRepo.findOne({ where: { userId } });
    if (!profile) {
      profile = this.profileRepo.create({ userId, ...data });
    } else {
      Object.assign(profile, data);
    }
    return this.profileRepo.save(profile);
  }

  async toggleOnline(userId: string) {
    const profile = await this.profileRepo.findOne({ where: { userId } });
    if (!profile) throw new NotFoundException('Perfil no encontrado');
    profile.isOnline = !profile.isOnline;
    return this.profileRepo.save(profile);
  }
}
