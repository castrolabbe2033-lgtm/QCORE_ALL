import { Injectable, Inject, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Booking, BookingStatus, BookingMode } from '../entities';

export interface CreateBookingDto {
  professionalId: string;
  serviceId?: string;
  serviceName: string;
  priceClp: number;
  mode: 'in_salon' | 'delivery';
  scheduledAt: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
}

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking)
    private readonly bookingRepo: Repository<Booking>,
  ) {}

  async create(clientId: string, dto: CreateBookingDto) {
    const booking = this.bookingRepo.create({
      clientId,
      professionalId: dto.professionalId,
      serviceId: dto.serviceId,
      serviceName: dto.serviceName,
      priceClp: dto.priceClp,
      mode: dto.mode as BookingMode,
      scheduledAt: new Date(dto.scheduledAt),
      address: dto.address,
      latitude: dto.latitude,
      longitude: dto.longitude,
      notes: dto.notes,
      status: BookingStatus.PENDING,
    });
    return this.bookingRepo.save(booking);
  }

  async findByClient(clientId: string) {
    return this.bookingRepo.find({
      where: { clientId },
      relations: ['professional', 'professional.user'],
      order: { scheduledAt: 'DESC' },
    });
  }

  async findByProfessional(professionalId: string) {
    return this.bookingRepo.find({
      where: { professionalId },
      relations: ['client'],
      order: { scheduledAt: 'DESC' },
    });
  }

  async updateStatus(
    bookingId: string,
    userId: string,
    status: BookingStatus,
  ) {
    const booking = await this.bookingRepo.findOne({
      where: { id: bookingId },
    });
    if (!booking) throw new NotFoundException('Reserva no encontrada');
    if (booking.clientId !== userId && booking.professionalId !== userId) {
      throw new ForbiddenException();
    }
    booking.status = status;
    return this.bookingRepo.save(booking);
  }

  async addReview(
    bookingId: string,
    clientId: string,
    rating: number,
    review: string,
  ) {
    const booking = await this.bookingRepo.findOne({
      where: { id: bookingId, clientId },
    });
    if (!booking) throw new NotFoundException('Reserva no encontrada');
    booking.rating = rating;
    booking.review = review;
    return this.bookingRepo.save(booking);
  }
}
