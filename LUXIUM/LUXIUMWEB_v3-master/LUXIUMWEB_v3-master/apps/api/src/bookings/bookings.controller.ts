import {
  Controller,
  Inject,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { BookingsService, CreateBookingDto } from './bookings.service';
import { BookingStatus } from '../entities';

@Controller('bookings')
@UseGuards(AuthGuard('jwt'))
export class BookingsController {
  constructor(@Inject(BookingsService) private readonly bookings: BookingsService) {}

  @Post()
  create(@Req() req: any, @Body() dto: CreateBookingDto) {
    return this.bookings.create(req.user.id, dto);
  }

  @Get('client')
  findByClient(@Req() req: any) {
    return this.bookings.findByClient(req.user.id);
  }

  @Get('professional')
  findByProfessional(@Req() req: any) {
    return this.bookings.findByProfessional(req.user.id);
  }

  @Patch(':id/status')
  updateStatus(
    @Req() req: any,
    @Param('id') id: string,
    @Body('status') status: BookingStatus,
  ) {
    return this.bookings.updateStatus(id, req.user.id, status);
  }

  @Patch(':id/review')
  addReview(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { rating: number; review: string },
  ) {
    return this.bookings.addReview(id, req.user.id, body.rating, body.review);
  }
}
