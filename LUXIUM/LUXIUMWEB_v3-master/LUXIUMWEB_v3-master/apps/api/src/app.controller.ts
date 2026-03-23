import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get('health')
  health() {
    return {
      service: 'luxium-api',
      status: 'ok',
      timestamp: new Date().toISOString()
    };
  }

  @Get()
  home() {
    return {
      name: 'LUXIUM API',
      description: 'Backend base para marketplace on-demand de belleza y barberia',
      next: ['auth', 'profiles', 'catalog', 'booking', 'matching', 'payments']
    };
  }
}