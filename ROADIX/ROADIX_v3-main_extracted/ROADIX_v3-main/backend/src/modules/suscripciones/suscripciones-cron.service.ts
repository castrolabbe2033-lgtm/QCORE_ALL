import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { SuscripcionesService } from './suscripciones.service.js';

@Injectable()
export class SuscripcionesCronService {
  private readonly logger = new Logger(SuscripcionesCronService.name);

  constructor(private readonly suscripcionesService: SuscripcionesService) {}

  /** Runs daily at 3 AM — process recurring billing and trial expiry */
  @Cron('0 3 * * *')
  async procesarBilling() {
    this.logger.log('Iniciando cobros recurrentes de suscripciones...');
    await this.suscripcionesService.procesarCobrosRecurrentes();
    this.logger.log('Cobros recurrentes finalizados');

    this.logger.log('Verificando trials vencidos...');
    await this.suscripcionesService.procesarTrialsVencidos();
    this.logger.log('Verificación de trials finalizada');
  }
}
