# Project Overview

## Resumen

LUXIUM es un marketplace on-demand de belleza y barbería pensado para Santiago de Chile. Su objetivo es operar como una plataforma de dos caras:

- Demanda: clientes que reservan servicios en salón o solicitan atención a domicilio.
- Oferta: profesionales independientes y salones que gestionan disponibilidad, rutas, inventario y cobros.

## Problema que resuelve

- Fragmentación de la oferta y baja visibilidad de profesionales confiables.
- Dificultad para agendar servicios rápidos o a domicilio con seguimiento confiable.
- Escasa digitalización operativa para profesionales y salones.
- Falta de control centralizado sobre pagos, disputas y métricas operativas.

## Alcance funcional inicial

### Cliente

- Registro, login y gestión de perfil.
- Exploración de servicios, profesionales y salones.
- Reserva programada In-Salon.
- Solicitud Delivery en tiempo real.
- Pago digital y seguimiento del servicio.
- Calificaciones y reseñas.

### Profesional

- Onboarding con validación documental.
- Gestión de disponibilidad y zona operativa.
- Recepción/aceptación de servicios.
- Navegación y validación de inicio/fin.
- Visualización de ganancias e inventario móvil.

### Administración

- Dashboard operativo y financiero.
- Gestión de usuarios, KYC y disputas.
- Control de tarifas, promociones y penalizaciones.
- Soporte a facturación y conciliación.

## Arquitectura inicial

- Mobile: Expo + React Native + TypeScript.
- Backend: NestJS + TypeScript.
- Base de datos objetivo: PostgreSQL + PostGIS.
- Cache y real-time objetivo: Redis + WebSockets.
- Infraestructura objetivo: AWS con despliegue por entornos.

## Roadmap inmediato

1. Base monorepo y convenciones de desarrollo.
2. Módulo de identidad y perfiles.
3. Catálogo, agenda y bookings.
4. Geolocalización, matching y tracking.
5. Pagos, escrow y penalizaciones.
6. Panel de administración.

## Estado del repositorio

Este repositorio ya queda preparado para arrancar desarrollo de las dos aplicaciones principales:

- apps/mobile: aplicación móvil híbrida base.
- apps/api: API base del sistema.

El siguiente hito técnico es instalar dependencias, levantar ambos servicios y comenzar el modelado del dominio.