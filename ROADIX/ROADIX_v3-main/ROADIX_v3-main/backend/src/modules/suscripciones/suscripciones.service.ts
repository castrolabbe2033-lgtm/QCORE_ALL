import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThanOrEqual, LessThan, Between } from 'typeorm';
import { Suscripcion } from '../../database/entities/suscripcion.entity.js';
import { Plan } from '../../database/entities/plan.entity.js';
import { HistorialPagoSuscripcion } from '../../database/entities/historial-pago-suscripcion.entity.js';
import { Usuario } from '../../database/entities/usuario.entity.js';
import { Vehiculo } from '../../database/entities/vehiculo.entity.js';
import { OrdenTrabajo } from '../../database/entities/orden-trabajo.entity.js';
import {
  SuscripcionEstado,
  SuscripcionPeriodo,
  PagoSuscripcionEstado,
} from '../../common/enums.js';
import { CambiarPlanDto } from './dto/cambiar-plan.dto.js';

@Injectable()
export class SuscripcionesService {
  private readonly logger = new Logger(SuscripcionesService.name);

  constructor(
    @InjectRepository(Suscripcion)
    private readonly suscripcionRepo: Repository<Suscripcion>,
    @InjectRepository(Plan)
    private readonly planRepo: Repository<Plan>,
    @InjectRepository(HistorialPagoSuscripcion)
    private readonly historialPagoRepo: Repository<HistorialPagoSuscripcion>,
    @InjectRepository(Usuario)
    private readonly usuarioRepo: Repository<Usuario>,
    @InjectRepository(Vehiculo)
    private readonly vehiculoRepo: Repository<Vehiculo>,
    @InjectRepository(OrdenTrabajo)
    private readonly otRepo: Repository<OrdenTrabajo>,
  ) {}

  async findByTaller(tallerId: number) {
    return this.suscripcionRepo.findOne({
      where: { taller_id: tallerId },
      relations: ['plan'],
      order: { created_at: 'DESC' },
    });
  }

  async getActivePlan(tallerId: number) {
    const suscripcion = await this.suscripcionRepo.findOne({
      where: { taller_id: tallerId },
      relations: ['plan'],
      order: { created_at: 'DESC' },
    });
    if (!suscripcion) throw new NotFoundException('Sin suscripción activa');
    return suscripcion;
  }

  /** Returns current resource usage vs plan limits */
  async getUsage(tallerId: number) {
    const suscripcion = await this.getActivePlan(tallerId);
    const plan = suscripcion.plan;

    const inicioMes = new Date();
    inicioMes.setDate(1);
    inicioMes.setHours(0, 0, 0, 0);

    const [usuarios, vehiculos, otsMes] = await Promise.all([
      this.usuarioRepo.count({ where: { taller_id: tallerId, activo: true } }),
      this.vehiculoRepo.count({ where: { taller_id: tallerId } }),
      this.otRepo
        .createQueryBuilder('ot')
        .where('ot.taller_id = :tallerId', { tallerId })
        .andWhere('ot.created_at >= :desde', { desde: inicioMes })
        .getCount(),
    ]);

    return {
      usuarios: { usado: usuarios, limite: plan.max_usuarios },
      vehiculos: { usado: vehiculos, limite: plan.max_vehiculos },
      ots_mes: { usado: otsMes, limite: plan.max_ots_mes },
      storage_mb: { usado: 0, limite: plan.max_storage_mb }, // TODO: calcular storage real
    };
  }

  /** Returns payment history for the workshop */
  async getHistorialPagos(tallerId: number) {
    const suscripcion = await this.findByTaller(tallerId);
    if (!suscripcion) return [];
    return this.historialPagoRepo.find({
      where: { suscripcion_id: suscripcion.id },
      order: { created_at: 'DESC' },
      take: 50,
    });
  }

  /** Upgrade/downgrade to a different plan */
  async cambiarPlan(tallerId: number, dto: CambiarPlanDto) {
    const suscripcion = await this.getActivePlan(tallerId);
    const nuevoPlan = await this.planRepo.findOneBy({ id: dto.plan_id, activo: true });
    if (!nuevoPlan) throw new NotFoundException('Plan no encontrado');

    if (suscripcion.plan_id === dto.plan_id && suscripcion.periodo === dto.periodo) {
      throw new BadRequestException('Ya estás en este plan y período');
    }

    const monto =
      dto.periodo === SuscripcionPeriodo.ANUAL
        ? nuevoPlan.precio_anual
        : nuevoPlan.precio_mensual;

    const ahora = new Date();
    const proximoCobro = new Date(ahora);
    if (dto.periodo === SuscripcionPeriodo.ANUAL) {
      proximoCobro.setFullYear(proximoCobro.getFullYear() + 1);
    } else {
      proximoCobro.setMonth(proximoCobro.getMonth() + 1);
    }

    // If the plan costs 0 (free), activate directly
    if (monto === 0) {
      suscripcion.plan_id = dto.plan_id;
      suscripcion.periodo = dto.periodo;
      suscripcion.estado = SuscripcionEstado.ACTIVA;
      suscripcion.proximo_cobro = null as unknown as Date;
      suscripcion.monto_pagado = 0;
      return this.suscripcionRepo.save(suscripcion);
    }

    // Record payment (simulated — replace with real gateway call)
    const pagoExitoso = await this.procesarPagoGateway(monto, suscripcion);

    if (!pagoExitoso.success) {
      await this.registrarPago(suscripcion, monto, PagoSuscripcionEstado.FALLIDO, pagoExitoso.referencia);
      throw new BadRequestException('El pago no pudo ser procesado. Intenta con otro método de pago.');
    }

    suscripcion.plan_id = dto.plan_id;
    suscripcion.periodo = dto.periodo;
    suscripcion.estado = SuscripcionEstado.ACTIVA;
    suscripcion.fecha_fin = proximoCobro;
    suscripcion.proximo_cobro = proximoCobro;
    suscripcion.monto_pagado = monto;
    suscripcion.metodo_pago = pagoExitoso.metodo ?? 'tarjeta';

    const saved = await this.suscripcionRepo.save(suscripcion);

    await this.registrarPago(
      suscripcion,
      monto,
      PagoSuscripcionEstado.EXITOSO,
      pagoExitoso.referencia,
      ahora,
      proximoCobro,
    );

    return saved;
  }

  /** Cancel subscription — remains active until fecha_fin */
  async cancelar(tallerId: number) {
    const suscripcion = await this.getActivePlan(tallerId);

    if (suscripcion.estado === SuscripcionEstado.CANCELADA) {
      throw new BadRequestException('La suscripción ya está cancelada');
    }

    suscripcion.auto_renovar = false;
    suscripcion.cancelado_at = new Date();

    // If trial or free, cancel immediately
    if (
      suscripcion.estado === SuscripcionEstado.TRIAL ||
      suscripcion.plan.precio_mensual === 0
    ) {
      suscripcion.estado = SuscripcionEstado.CANCELADA;
    }
    // Otherwise it stays active until fecha_fin

    return this.suscripcionRepo.save(suscripcion);
  }

  /** Reactivate a cancelled/expired subscription */
  async reactivar(tallerId: number) {
    const suscripcion = await this.getActivePlan(tallerId);

    if (suscripcion.estado === SuscripcionEstado.ACTIVA) {
      throw new BadRequestException('La suscripción ya está activa');
    }

    suscripcion.auto_renovar = true;
    suscripcion.cancelado_at = null as unknown as Date;
    suscripcion.estado = SuscripcionEstado.ACTIVA;
    suscripcion.proximo_cobro = new Date();

    return this.suscripcionRepo.save(suscripcion);
  }

  // ── Cron helpers ──

  /** Process subscription renewals — called by cron */
  async procesarCobrosRecurrentes() {
    const hoy = new Date();

    const suscripciones = await this.suscripcionRepo.find({
      where: {
        proximo_cobro: LessThanOrEqual(hoy),
        estado: SuscripcionEstado.ACTIVA,
        auto_renovar: true,
      },
      relations: ['plan', 'taller'],
    });

    for (const s of suscripciones) {
      const monto =
        s.periodo === SuscripcionPeriodo.ANUAL
          ? s.plan.precio_anual
          : s.plan.precio_mensual;

      if (monto === 0) {
        // Free plan — just extend
        s.proximo_cobro = this.calcularProximoCobro(s.periodo);
        s.fecha_fin = s.proximo_cobro;
        await this.suscripcionRepo.save(s);
        continue;
      }

      const resultado = await this.procesarPagoGateway(monto, s);

      if (resultado.success) {
        s.proximo_cobro = this.calcularProximoCobro(s.periodo);
        s.fecha_fin = s.proximo_cobro;
        s.monto_pagado = monto;
        await this.suscripcionRepo.save(s);
        await this.registrarPago(s, monto, PagoSuscripcionEstado.EXITOSO, resultado.referencia, hoy, s.proximo_cobro);
        this.logger.log(`Cobro exitoso taller=${s.taller_id} monto=${monto}`);
      } else {
        await this.registrarPago(s, monto, PagoSuscripcionEstado.FALLIDO, resultado.referencia);
        this.logger.warn(`Cobro fallido taller=${s.taller_id}`);

        // Grace period: 3 days after proximo_cobro
        const diasSinPago = Math.floor(
          (hoy.getTime() - new Date(s.proximo_cobro).getTime()) / (1000 * 60 * 60 * 24),
        );
        if (diasSinPago > 3) {
          s.estado = SuscripcionEstado.SUSPENDIDA;
          await this.suscripcionRepo.save(s);
          this.logger.warn(`Suscripción suspendida taller=${s.taller_id}`);
        }
      }
    }
  }

  /** Expire trial subscriptions */
  async procesarTrialsVencidos() {
    const hoy = new Date();

    const trialsVencidos = await this.suscripcionRepo.find({
      where: {
        estado: SuscripcionEstado.TRIAL,
        trial_hasta: LessThan(hoy),
      },
    });

    for (const s of trialsVencidos) {
      s.estado = SuscripcionEstado.VENCIDA;
      await this.suscripcionRepo.save(s);
      this.logger.log(`Trial vencido taller=${s.taller_id}`);
    }
  }

  // ── Private helpers ──

  private calcularProximoCobro(periodo: SuscripcionPeriodo): Date {
    const fecha = new Date();
    if (periodo === SuscripcionPeriodo.ANUAL) {
      fecha.setFullYear(fecha.getFullYear() + 1);
    } else {
      fecha.setMonth(fecha.getMonth() + 1);
    }
    return fecha;
  }

  private async registrarPago(
    suscripcion: Suscripcion,
    monto: number,
    estado: PagoSuscripcionEstado,
    referencia?: string,
    periodoDesde?: Date,
    periodoHasta?: Date,
  ) {
    const pago = this.historialPagoRepo.create({
      suscripcion_id: suscripcion.id,
      monto,
      metodo_pago: suscripcion.metodo_pago ?? 'pendiente',
      referencia: referencia ?? undefined,
      estado,
      fecha_pago: new Date(),
      periodo_desde: periodoDesde ?? undefined,
      periodo_hasta: periodoHasta ?? undefined,
    } as Partial<HistorialPagoSuscripcion>);
    return this.historialPagoRepo.save(pago);
  }

  /**
   * Simulated payment gateway call.
   * Replace this with real Stripe/MercadoPago/Transbank integration.
   */
  private async procesarPagoGateway(
    _monto: number,
    _suscripcion: Suscripcion,
  ): Promise<{ success: boolean; referencia?: string; metodo?: string }> {
    // TODO: integrate with real payment gateway
    // For development: simulate successful payment
    const referencia = `SIM-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    return { success: true, referencia, metodo: 'simulado' };
  }
}
