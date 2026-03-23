# LUXIUM

LUXIUM es una plataforma SaaS y marketplace on-demand para servicios de belleza y barbería en Santiago de Chile. El producto conecta clientes con profesionales y salones para dos modalidades operativas:

- In-Salon: reserva de atención presencial en salón o barbería.
- Delivery: solicitud a domicilio con asignación en tiempo real y seguimiento GPS.

## Qué hace

- Permite descubrir profesionales y salones por ubicación.
- Gestiona reservas programadas y servicios on-demand.
- Procesa pagos, retenciones, liberación de fondos y penalizaciones.
- Habilita tracking en tiempo real del profesional.
- Soporta operación administrativa, disputas, analítica y configuración comercial.
- Integra una futura capacidad Scan-to-Sale para diagnóstico capilar y recomendación de servicios/productos.

## Qué se debe hacer

### Fase actual

En este repositorio se inicia la base técnica del proyecto con una arquitectura monorepo:

- apps/mobile: app híbrida para clientes y profesionales con Expo + React Native.
- apps/api: backend base con NestJS para APIs, autenticación, reservas, matching y pagos.
- docs: documentación funcional y técnica del producto.

### Próximos pasos inmediatos

1. Completar autenticación y perfiles de cliente/profesional.
2. Diseñar el modelo de datos con PostgreSQL + PostGIS.
3. Implementar catálogo de servicios, agenda y reservas.
4. Integrar mapas, tracking y notificaciones.
5. Integrar pagos y facturación local para Chile.

## Estructura inicial

```text
.
├── apps
│   ├── api
│   └── mobile
├── docs
├── package.json
└── tsconfig.base.json
```

## Comandos base

Desde la raíz del repositorio:

```bash
npm install
npm run dev:web
npm run dev:api
npm run dev:mobile
```

Para probar primero en navegador, usar npm run dev:web y abrir la URL local que Expo expone, por ejemplo http://localhost:8083.

## Documentación

- Ver docs/project-overview.md para el contexto, alcance, arquitectura inicial y roadmap de ejecución.