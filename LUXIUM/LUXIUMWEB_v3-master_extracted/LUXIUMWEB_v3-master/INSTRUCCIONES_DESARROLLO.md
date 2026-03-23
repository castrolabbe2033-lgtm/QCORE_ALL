# 🚀 Instrucciones de Desarrollo - Proyecto Luxium

## ¿Cómo ejecutar el proyecto?

### 1. **Instalación inicial**
```bash
cd /workspaces/pelitos1
npm install
```

### 2. **Ejecutar la aplicación web**

**Terminal 1 - Servidor web (Frontend):**
```bash
npm run dev:web
```

Esperà a que veas:
```
Web Bundled XXXms apps/mobile/index.js (201 modules)
› Web is waiting on http://localhost:8081
```

Luego abre en tu navegador:
```
http://localhost:8081
```

---

### 3. **Ejecutar el servidor API (en otra terminal)**

**Terminal 2 - Backend API:**
```bash
npm run dev:api
```

⚠️ **Nota**: El API necesita una base de datos PostgreSQL. Por ahora, verás errores de conexión, pero el API se iniciará correctamente en los logs.

---

## 📱 Acceso a la aplicación

- **URL Web**: http://localhost:8081
- **API Backend**: http://localhost:3000 (con BD configurada)
- **QR Code**: Puedes escanear el código QR mostrado en la terminal para Expo Go

---

## 🛠️ Troubleshooting

### ❌ Error: "Puerto 8081 ya está en uso"
```bash
# Liberar el puerto:
fuser -k 8081/tcp
```

### ❌ Error: "Module not found"
```bash
# Reinstalar dependencias:
npm install
npm run dev:web
```

### ❌ La página no carga / pantalla en blanco
1. Abre la **consola del navegador** (F12)
2. Revisa si hay errores en la pestaña **Console**
3. Comunica el error exacto

---

## 📁 Estructura del Proyecto

```
luxium/
├── apps/
│   ├── api/              # Backend NestJS
│   │   └── src/
│   │       ├── auth/     # Autenticación
│   │       ├── bookings/ # Reservas
│   │       └── catalog/  # Catálogo de servicios
│   └── mobile/           # Frontend React Native + Expo
│       ├── screens/      # Pantallas de la app
│       ├── components/   # Componentes reutilizables
│       ├── services/     # Servicios (API calls)
│       └── assets/       # Imágenes, fuentes, etc
├── docs/                 # Documentación
└── package.json          # Scripts de desarrollo
```

---

## 🎯 Pantallas principales

### Landing Screen (inicial)
- Mostrada por defecto
- Navegación e información del producto
- Botones: "Iniciar sesión", "Registrate"

### Login Screen
- Autenticación usando email/contraseña
- Opción de Google Sign-In (después de configurar)
- Seleccionar rol: Cliente o Profesional

### Client Dashboard
- Panel de cliente con búsqueda de profesionales
- Mapa interactivo con Leaflet
- Historial de reservas

### Pro Dashboard
- Panel de profesional
- Gestión de servicios y disponibilidad

---

## 💡 Tips de desarrollo

- **Hot reload**: Los cambios se aplican automáticamente
- **Consola**: Revisa `npm run dev:web` para ver logs en tiempo real
- **TypeScript**: Toda la app está en TS para mejor type safety
- **Estilos**: Usa `StyleSheet` de React Native (compatible con web)

---

## 🔗 Recursos útiles

- [Expo Documentation](https://docs.expo.io)
- [React Native Web](https://necolas.github.io/react-native-web/)
- [NestJS Documentation](https://docs.nestjs.com)
- [Project Overview](./docs/project-overview.md)

---

**¿Preguntas?** Revisa los logs del servidor o comunica el error específico que ves en la consola del navegador.
