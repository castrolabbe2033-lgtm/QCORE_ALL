import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { ServiceCategory, Service, ProfessionalProfile } from '../entities';

@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(ServiceCategory)
    private readonly categoryRepo: Repository<ServiceCategory>,
    @InjectRepository(Service)
    private readonly serviceRepo: Repository<Service>,
    @InjectRepository(ProfessionalProfile)
    private readonly profileRepo: Repository<ProfessionalProfile>,
  ) {}

  // --- Categorías ---

  findCategories() {
    return this.categoryRepo.find({ order: { sortOrder: 'ASC' } });
  }

  async createCategory(name: string, icon?: string) {
    const cat = this.categoryRepo.create({ name, icon });
    return this.categoryRepo.save(cat);
  }

  // --- Servicios ---

  findServices(filters?: { categoryId?: string; professionalId?: string }) {
    const where: any = { isActive: true };
    if (filters?.categoryId) where.categoryId = filters.categoryId;
    if (filters?.professionalId) where.professionalId = filters.professionalId;

    return this.serviceRepo.find({
      where,
      relations: ['category', 'professional', 'professional.user'],
      order: { priceClp: 'ASC' },
    });
  }

  async getService(id: string) {
    const svc = await this.serviceRepo.findOne({
      where: { id },
      relations: ['category', 'professional', 'professional.user'],
    });
    if (!svc) throw new NotFoundException('Servicio no encontrado');
    return svc;
  }

  async createService(data: {
    name: string;
    description?: string;
    priceClp: number;
    durationMinutes: number;
    categoryId?: string;
    professionalId: string;
  }) {
    const svc = this.serviceRepo.create(data);
    return this.serviceRepo.save(svc);
  }

  async updateService(id: string, data: Partial<Service>) {
    const svc = await this.getService(id);
    Object.assign(svc, data);
    return this.serviceRepo.save(svc);
  }

  /**
   * Busca servicios cercanos a una ubicación, agrupados por profesional.
   * Retorna profesionales con sus servicios ordenados por distancia.
   */
  async findNearbyServices(filters: {
    lat: number;
    lng: number;
    radiusKm?: number;
    categoryId?: string;
  }) {
    const radius = filters.radiusKm ?? 20;

    const qb = this.serviceRepo
      .createQueryBuilder('s')
      .innerJoinAndSelect('s.professional', 'p')
      .innerJoinAndSelect('p.user', 'u')
      .leftJoinAndSelect('s.category', 'c')
      .where('s.isActive = true')
      .andWhere('u.isActive = true')
      .andWhere('p.latitude IS NOT NULL')
      .andWhere('p.longitude IS NOT NULL');

    if (filters.categoryId) {
      qb.andWhere('s.categoryId = :categoryId', { categoryId: filters.categoryId });
    }

    qb.addSelect(
      `(6371 * acos(cos(radians(:lat)) * cos(radians(p.latitude)) * cos(radians(p.longitude) - radians(:lng)) + sin(radians(:lat)) * sin(radians(p.latitude))))`,
      'distance_km',
    );
    qb.setParameter('lat', filters.lat);
    qb.setParameter('lng', filters.lng);

    qb.andWhere(
      `(6371 * acos(cos(radians(:lat)) * cos(radians(p.latitude)) * cos(radians(p.longitude) - radians(:lng)) + sin(radians(:lat)) * sin(radians(p.latitude)))) <= :radius`,
    );
    qb.setParameter('radius', radius);
    qb.orderBy('distance_km', 'ASC');

    const raw = await qb.getRawAndEntities();

    // Group services by professional
    const proMap = new Map<string, any>();
    raw.entities.forEach((svc, i) => {
      const pro = svc.professional;
      const distanceKm = parseFloat(raw.raw[i]?.distance_km ?? '0');
      if (!proMap.has(pro.id)) {
        proMap.set(pro.id, {
          professional: {
            id: pro.id,
            userId: pro.userId,
            firstName: pro.user.firstName,
            lastName: pro.user.lastName,
            avatarUrl: pro.user.avatarUrl,
            bio: pro.bio,
            specialties: pro.specialties,
            rating: Number(pro.rating),
            totalReviews: pro.totalReviews,
            isVerified: pro.isVerified,
            offersDelivery: pro.offersDelivery,
            latitude: Number(pro.latitude),
            longitude: Number(pro.longitude),
            address: pro.address,
            commune: pro.commune,
            isOnline: pro.isOnline,
            distanceKm,
          },
          services: [],
        });
      }
      proMap.get(pro.id).services.push({
        id: svc.id,
        name: svc.name,
        description: svc.description,
        priceClp: svc.priceClp,
        durationMinutes: svc.durationMinutes,
        categoryId: svc.categoryId,
        categoryName: svc.category?.name ?? null,
      });
    });

    return Array.from(proMap.values());
  }
}
