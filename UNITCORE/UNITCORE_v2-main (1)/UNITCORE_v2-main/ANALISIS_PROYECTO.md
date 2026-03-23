# Análisis Completo — UNITCORE

**Fecha:** 2026-02-26

---

## Resumen Ejecutivo

Dashboard de gestión financiera para estudios clínicos, implementado como una **aplicación web de una sola página** (SPA) que corre localmente. Integra datos de 6 fuentes Excel (SICI, SAP, Pacientes, SAE, Facturación, Regulatorio) para visualizar prestaciones médicas, estado de cobro y seguimiento de pacientes por protocolo.

---

## Arquitectura

| Componente | Archivo | Líneas | Rol |
|---|---|---|---|
| **Frontend** | `dashboard.html` | 4,438 | UI completa: HTML + CSS + JS en un solo archivo |
| **Backend API** | `server.py` | 381 | Servidor HTTP local (Python) con API REST |
| **Procesamiento** | `process_data.py` | 1,136 | ETL pesado: lectura, cruce y transformación de Excel |
| **Datos** | `data/` | 6 archivos | Archivos Excel subidos (~140 MB total) |

### Stack Tecnológico

- **Frontend:** Vanilla JS, CSS custom properties (dark/light theme), Highcharts (gráficos 3D), SheetJS/XLSX (lectura/escritura Excel en browser)
- **Backend:** Python 3.13 + `http.server` + `openpyxl` (lectura Excel server-side)
- **Persistencia:** `localStorage` del navegador + archivos en `data/`

---

## Flujo de Datos

```
                    ┌──────────────────────────┐
                    │   6 Archivos Excel (.xlsx)│
                    │   PAC · SICI · SAP · SAE  │
                    │   FAC · REG               │
                    └──────────┬───────────────┘
                               │ POST /api/upload
                    ┌──────────▼───────────────┐
                    │      server.py            │
                    │  (guarda en data/)        │
                    └──────────┬───────────────┘
                               │ POST /api/process-all
                    ┌──────────▼───────────────┐
                    │    process_data.py        │
                    │  1. Lee 6 xlsx con openpyxl│
                    │  2. Filtra SICI por RUT    │
                    │     de pacientes activos   │
                    │  3. Cruza con SAP (estado) │
                    │  4. Cruza con FAC (factura)│
                    │  5. Cruza con SAE (eventos)│
                    │  6. Genera tablas export   │
                    └──────────┬───────────────┘
                               │ JSON response
                    ┌──────────▼───────────────┐
                    │    dashboard.html         │
                    │  - Guarda en localStorage  │
                    │  - Renderiza gráficos      │
                    │  - Tablas descargables     │
                    └───────────────────────────┘
```

---

## Endpoints API (server.py)

| Método | Ruta | Función |
|---|---|---|
| `GET` | `/api/files` | Lista archivos disponibles en `data/` con tamaño y fecha |
| `GET` | `/api/read-xlsx?kind=X` | Lee un Excel y devuelve filas como JSON |
| `POST` | `/api/upload?kind=X` | Sube archivo Excel (multipart) a `data/` |
| `POST` | `/api/process-all` | Procesa los 6 archivos y devuelve dashboard + tablas |
| `POST` | `/api/process-pacientes` | Procesa solo pacientes (más rápido) |
| `POST` | `/api/delete-files` | Elimina todos los archivos de `data/` |

**Tipos de archivo aceptados (`kind`):** `sap`, `sici`, `pacientes`, `sae`, `facturacion`, `regulatorio`

---

## Funcionalidades del Dashboard

1. **Resumen General** — 5 tarjetas KPI (estudios, cobrado, pendiente, X castigar, SAE)
2. **Gráficos** — Barras/líneas por estudio (Highcharts 3D) + donut por estado o sponsor
3. **Detalle por Estudio** — Panel lateral con prestaciones, barras de progreso, info del protocolo (regulatorio), pacientes
4. **Vista Pacientes** — Tabla filtrable/buscable con datos de Consolidado
5. **Importación** — 6 slots de upload con progreso visual + botón "Procesar"
6. **Tablas Descargables** — Pacientes, SICI Filtrado, SAE, Regulatorio (.xlsx)
7. **Gestión** — Crear/eliminar estudios, agregar prestaciones, cambiar estado (cobrado↔pendiente)
8. **15 Protocolos Activos** — Lista fija protegida + catálogo de ~130 protocolos para agregar
9. **Tema claro/oscuro** — Toggle con persistencia en localStorage
10. **Modal SAE** — Detalle de eventos SAE por estudio con porcentajes

---

## 15 Protocolos Activos (fijos)

```
CA209-8TT, CA224-104, CA224-1093, GCT1046-06, MK2400-001,
MK3475-587, MK3475-716, MK5684-004, MK6070-002, MK6482-015,
MK7240-008, TCD16843 THOR-707-101, TCD17620, V940-011, XL092-305
```

Estos protocolos no pueden eliminarse desde la UI. Se pueden agregar protocolos adicionales desde un catálogo maestro de ~130 protocolos.

---

## Lógica de Negocio Clave (process_data.py)

### Filtrado Principal
- Solo se procesan filas SICI cuyo **RUT** pertenece a pacientes de protocolos activos.
- Pacientes se cargan desde la hoja **"Consolidado"** del archivo de pacientes.

### Llaves de Cruce
- **Folio** — Llave principal (SICI ↔ SAP ↔ Pacientes)
- **Pedido SAP** — Construido según campo ORIGEN:
  - Si `ORIGEN = FOLIO` → `Folio + "A"`
  - Si `ORIGEN = CAJA` → `Transaccion + "A"`

### Determinación de Estado
- Se infiere desde SAP por texto (cobrado/pendiente/facturado)
- **"X Castigar"** se calcula en el frontend: prestaciones no cobradas con fecha > 2 años de antigüedad

### Cruces de Datos
- **SAP:** Pedido de cliente → Estado global (cobrado/pendiente)
- **Facturación:** Pedido SAP → Folio DTE (N° de factura)
- **SAE:** Folios SICI presentes en archivo SAE → estadísticas por estudio
- **Regulatorio:** Enriquece cada estudio con fase, patología, PI, sponsor, etc.

### Filtros
- **Filas con financieros en cero:** Se eliminan filas donde EXENTO, AFECTO, IVA, NETO y TOTAL son todos cero
- **Filtro de años:** Opcional, por fecha SICI (configurable en UI: rango 2021–actual, default 2023–actual)
- **Deduplicación pacientes:** Por RUT + Protocolo (se conserva el último registro)

---

## Detección de Columnas

El sistema usa detección automática de columnas por nombre normalizado (sin tildes, minúsculas, coincidencia parcial). Las columnas que busca en cada archivo:

### SICI (columnas mínimas requeridas)
- `Folio` — Llave de cruce
- `Descripción/Prestación` — Nombre de la prestación
- `Monto/Importe` — Valor monetario

### SICI (opcionales)
- `Fecha`, `Estudio/Protocolo`, `RUT Paciente`, `Origen`, `Transacción`, `Ficha`

### SAP
- `Pedido de cliente` — Para cruce con SICI
- `Estado global` — Para inferir cobrado/pendiente

### Facturación
- `Pedido` — Para cruce con Pedido SAP
- `Folio DTE` — Número de factura

### Pacientes (hoja Consolidado)
- `Protocolo/Convenio`, `Nombre`, `RUT`, `Médico`, `Coordinador`, `Estado`, `Screening`, `Randomización`, `Fecha CI`, `Vía Admin`

### Regulatorio
- `Estudio`, `Fase`, `Patología`, `Tipificación`, `PI`, `Coordinador`, `Sponsor`, `Status`

---

## Archivos de Datos

| Archivo | Tamaño | Descripción |
|---|---|---|
| `data/sici.xlsx` | 113 MB | Prestaciones clínicas (~700K+ filas) |
| `data/sae.xlsx` | 16.8 MB | Eventos adversos serios |
| `data/sap.xlsx` | 5.9 MB | Estado de cobro / pedidos SAP |
| `data/facturacion.xlsx` | 2.1 MB | Folios DTE de facturación |
| `data/pacientes.xlsx` | 559 KB | Base de pacientes (hoja Consolidado) |
| `data/regulatorio.xlsx` | 524 KB | Base regulatoria de protocolos |

---

## Estructura de Datos del Dashboard

```js
// Modelo principal (localStorage)
{
  studies: [
    {
      id: 1,
      name: "CA209-8TT",
      type: "Oncología",
      sponsor: "Bristol-Myers Squibb",
      color: "#3b82f6",
      prestaciones: [
        {
          id: 1,
          desc: "TAC tórax-abdomen",
          amount: 320000,    // CLP
          status: "cobrado",  // "cobrado" | "pendiente"
          date: "2025-11-15"  // ISO
        }
      ]
    }
  ]
}

// Pacientes (localStorage separado)
[
  {
    coordinador, protocolo, nombre, rut, medico,
    fechaCI, screening, fechaRandomizacion,
    randomizacion, estado, viaAdmin
  }
]
```

---

## Cómo Ejecutar

```bash
# 1. Instalar dependencia
pip install openpyxl

# 2. Levantar servidor
python server.py

# 3. Abrir en navegador
# http://127.0.0.1:8000/dashboard.html
```

> **Nota:** No usar `python -m http.server` — no soporta POST y los uploads fallarán con HTTP 501.

---

## Persistencia

| Dato | Ubicación | Clave |
|---|---|---|
| Estudios + prestaciones | localStorage | `clinical_studies_dashboard_v2` |
| Pacientes | localStorage | `clinical_patients_v1` |
| Tablas generadas | localStorage | `clinical_generated_tables` |
| Tema (dark/light) | localStorage | `clinical_studies_theme_v1` |
| Archivos Excel | `data/` en disco | `{kind}.xlsx` |

**Reset:** Shift + click en el logo del sidebar restaura datos por defecto.

---

## Problemas Conocidos y Oportunidades de Mejora

### Seguridad / Robustez
1. **`cgi.FieldStorage` deprecado** — Módulo `cgi` fue deprecado en Python 3.11 y será eliminado en versiones futuras. El upload de archivos debería migrar a una alternativa.
2. **Sin autenticación** — Servidor 100% abierto. Aceptable para uso local, riesgoso en red.
3. **`importlib.reload(process_data)` en cada request** — Conveniente para dev pero ineficiente; puede causar problemas con estado global.
4. **Sin sanitización HTML** — El frontend construye HTML con `innerHTML` usando datos del servidor sin sanitizar (nombres de estudios, pacientes).

### Rendimiento
5. **SICI ~113 MB** (~700K+ filas) — Se carga todo en memoria. Para escalar, considerar procesamiento por chunks o base de datos.
6. **`_json_stream` no es verdadero streaming** — Construye todo el JSON en memoria antes de enviar en chunks.
7. **Duplicación de lógica de lectura xlsx** — `read_xlsx_file` en `server.py` y `read_xlsx` en `process_data.py` hacen lo mismo.

### Código / Mantenibilidad
8. **Monolito HTML de 4,438 líneas** — CSS + HTML + JS en un solo archivo. Considerar separación.
9. **Constantes duplicadas** — `ACTIVE_PROTOCOLS`, `STUDY_COLORS`, `COLUMN_CANDIDATES` están en `process_data.py` Y en `dashboard.html`.
10. **Datos demo hardcodeados** — `getDefaultData()` incluye prestaciones ficticias para los 15 estudios.
11. **Archivos auxiliares de debug** — ~10 archivos (`_inspect_sici*.py`, `_test_*.py`, `_debug_result.txt`) deberían limpiarse.
12. **Archivos Excel fuente en raíz** — Los archivos originales están mezclados con el código.

### Funcionalidad
13. **Sin filtro de año para SAP/FAC** — El filtro de años solo aplica a SICI.
14. **Sin manejo de errores granular en frontend** — Si `process-all` falla, el error es texto plano sin indicar qué archivo/columna falló.
15. **Sin tests automatizados** — Los archivos `_test_*.py` son tests manuales ad-hoc, no un suite formal.

---

## Archivos del Proyecto

### Código Principal
```
dashboard.html      → Frontend completo (HTML + CSS + JS)
server.py           → Servidor HTTP local con API REST
process_data.py     → ETL: lectura, cruce y transformación de Excel
requirements.txt    → Dependencia: openpyxl
```

### Documentación
```
README.md           → Instrucciones de uso
CONTEXTO.md         → Decisiones de diseño y reglas de negocio
ANALISIS_PROYECTO.md → Este archivo
```

### Datos
```
data/sici.xlsx        → Prestaciones clínicas (113 MB)
data/sap.xlsx         → Estado de cobro SAP (5.9 MB)
data/sae.xlsx         → Eventos adversos serios (16.8 MB)
data/facturacion.xlsx → Facturación DTE (2.1 MB)
data/pacientes.xlsx   → Base de pacientes (559 KB)
data/regulatorio.xlsx → Base regulatoria (524 KB)
```

### Archivos Auxiliares (debug/test — no esenciales)
```
inspect_data.py, _inspect_sici2.py ... _inspect_sici5.py
_check_reg.py, _test_api.py, _test_full.py, _test_rapido.py
_debug_result.txt, _sici_result.txt, _sici_result2.txt, _sici_fast_result.txt
```

### Archivos Excel Fuente (originales, en raíz)
```
Base de Datos Pacientes UIDO-VIGENTE 2025 (35).xlsx
Data Base Regulatorio 2025 (22).xlsx
EXPORT (26).xlsx
Pedidos de cliente (86).xlsx
Protocolos a Enero 2026.xlsx
Resumen SAEs.xlsx
dummy.xlsx
```
