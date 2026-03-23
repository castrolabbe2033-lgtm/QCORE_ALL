import {
  Controller,
  Inject,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CatalogService } from './catalog.service';

@Controller('catalog')
export class CatalogController {
  constructor(@Inject(CatalogService) private readonly catalog: CatalogService) {}

  // --- Categorías (público) ---

  @Get('categories')
  getCategories() {
    return this.catalog.findCategories();
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('categories')
  createCategory(@Body() body: { name: string; icon?: string }) {
    return this.catalog.createCategory(body.name, body.icon);
  }

  // --- Servicios ---

  @Get('nearby-services')
  getNearbyServices(
    @Query('lat') lat: string,
    @Query('lng') lng: string,
    @Query('radius') radius?: string,
    @Query('categoryId') catId?: string,
  ) {
    return this.catalog.findNearbyServices({
      lat: parseFloat(lat),
      lng: parseFloat(lng),
      radiusKm: radius ? parseFloat(radius) : undefined,
      categoryId: catId,
    });
  }

  @Get('services')
  getServices(
    @Query('categoryId') categoryId?: string,
    @Query('professionalId') professionalId?: string,
  ) {
    return this.catalog.findServices({ categoryId, professionalId });
  }

  @Get('services/:id')
  getService(@Param('id') id: string) {
    return this.catalog.getService(id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('services')
  createService(
    @Req() req: any,
    @Body()
    body: {
      name: string;
      description?: string;
      priceClp: number;
      durationMinutes: number;
      categoryId?: string;
    },
  ) {
    return this.catalog.createService({
      ...body,
      professionalId: req.user.id,
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('services/:id')
  updateService(@Param('id') id: string, @Body() body: any) {
    return this.catalog.updateService(id, body);
  }
}
