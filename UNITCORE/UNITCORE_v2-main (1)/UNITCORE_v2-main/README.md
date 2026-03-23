# UNITCORE — Clinical Research Management

Dashboard HTML (una sola página) para visualizar prestaciones por estudio clínico y su estado (Cobrado / Pendiente / X Castigar). Incluye importación manual desde Excel para integrar costos SAP + SICI + Pacientes.

## Requisitos
- Navegador moderno.
- Para servir localmente (recomendado): Python 3.

## Ejecutar localmente
En la carpeta del proyecto:

### Opción recomendada (permite guardar uploads en la carpeta del proyecto)

```bash
python server.py
```

Abrir:
- http://127.0.0.1:8000/dashboard.html

> Importante: no uses `python -m http.server` si necesitas guardar archivos, porque ese servidor no soporta `POST /api/upload`.

## Importar datos (SAP / SICI / Pacientes)
En la barra lateral (abajo) encontrarás el bloque **Importar** con:
- **SAP** → botón **Elegir** (archivo `.xlsx/.xls`)
- **SICI** → botón **Elegir**
- **Pacientes** → botón **Elegir**
- Botón **Procesar**

Cada archivo muestra un **círculo de progreso** con porcentaje durante la **subida**. Al seleccionar un archivo, el dashboard lo sube al servidor local y se guarda en `data/` dentro del proyecto.

Nota: el botón **Procesar** usa los archivos seleccionados en el navegador (los mismos que se suben). El guardado en `data/` sirve como respaldo y para tenerlos dentro de la carpeta del proyecto.

Al procesar:
- Se muestra un resumen (cantidad de filas/columnas detectadas).
- Se pedirá confirmación para **Aplicar** (esto reemplaza los datos actuales guardados en el navegador).

## Esquema esperado (mínimo)
La importación usa **SICI como base** para construir prestaciones. En SICI debe existir algo equivalente a:
- `Folio` (llave)
- `Descripción/Prestación`
- `Monto/Importe`

Opcionales:
- `Fecha`
- `Estudio/Protocolo` (para agrupar en “estudios”)

> Si falla la detección de columnas, el cuadro de estado mostrará los encabezados detectados para ajustar el mapeo.

## Persistencia
- El dashboard guarda los datos en `localStorage` del navegador.
- Para resetear a valores por defecto: **Shift + click** en el logo del sidebar.

## Archivos principales
- `dashboard.html` — UI + lógica (datos, gráficos, importación).
- `server.py` — servidor local para servir la página y guardar uploads en `data/`.
- `CONTEXTO.md` — decisiones y contexto del trabajo.

## Carpeta de datos
- `data/` — aquí quedan guardados los archivos subidos (por ejemplo `data/sap.xlsx`, `data/sici.xlsx`, `data/pacientes.xlsx`).

> Nota: por privacidad, `data/` y los archivos Excel no se versionan en git por defecto (ver `.gitignore`).

## Troubleshooting
- **“No se pudo conectar al servidor local…”**: asegúrate de estar ejecutando `python server.py` y recarga con `Ctrl+F5`.
- **HTTP 501 en `/api/upload`**: estás usando `python -m http.server` (cámbialo por `python server.py`).
- **Puerto 8000 ocupado**: cierra el proceso que esté usando el puerto o cambia `PORT` (ej: `set PORT=8001` y luego `python server.py`, y abre `http://127.0.0.1:8001/dashboard.html`).
