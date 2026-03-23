import {
  Controller,
  Inject,
  Get,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { UsersService } from './users.service';

@Controller('professionals')
export class UsersController {
  constructor(@Inject(UsersService) private readonly users: UsersService) {}

  @Get()
  findAll(
    @Query('commune') commune?: string,
    @Query('specialty') specialty?: string,
    @Query('online') online?: string,
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
    @Query('radius') radius?: string,
  ) {
    return this.users.findProfessionals({
      commune,
      specialty,
      onlineOnly: online === 'true',
      lat: lat ? parseFloat(lat) : undefined,
      lng: lng ? parseFloat(lng) : undefined,
      radiusKm: radius ? parseFloat(radius) : undefined,
    });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.users.getProfessional(id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('profile')
  updateProfile(@Req() req: any, @Body() body: any) {
    return this.users.updateProfile(req.user.id, body);
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('toggle-online')
  toggleOnline(@Req() req: any) {
    return this.users.toggleOnline(req.user.id);
  }
}
