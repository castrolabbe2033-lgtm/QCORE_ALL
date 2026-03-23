# Contexto de trabajo — UNITCORE

Fecha: 2026-02-23

## Objetivo
Construir/probar un dashboard HTML local para gestión financiera de estudios clínicos y permitir la **importación de costos** desde:
- **SAP** (costos / estado de cobro)
- **ERP clínico SICI** (casi el 100% de las prestaciones que luego están en SAP)
- **Archivo de Pacientes** (enriquecimiento)

El mundo de datos se divide en **Caja** y **Folio**. En esta iteración se definió el cruce principal por **Folio**.

## Estado actual del proyecto
- Proyecto simple de una sola página: `dashboard.html`.
- Se levanta y prueba localmente con `server.py` (sirve archivos + permite subir y **guardar** SAP/SICI/Pacientes en `data/`).

## Cambios implementados
### 1) Prueba local
Se levantó un servidor local en `127.0.0.1:8000` para probar `dashboard.html`.

### 2) Carga manual de archivos (importación)
Se implementó importación **manual** desde la UI para 4 archivos Excel:
- SAP (.xlsx / .xls)
- SICI (.xlsx / .xls)
- Pacientes (.xlsx / .xls)
- SAE (.xlsx / .xls)

La importación quedó ubicada **en la barra lateral (abajo)** con:
- Botones “Elegir” por archivo
- Botón “Procesar” para ejecutar la importación
- Círculo de progreso por archivo con **porcentaje (%) dentro**, basado en el avance de **subida** del archivo

Además, se incorporó un **servidor local** para que los archivos queden guardados en la carpeta del proyecto:
- `server.py` sirve `dashboard.html` y expone `POST /api/upload?kind=sap|sici|pacientes|sae`
- Los archivos quedan guardados en `data/` (ej: `data/sap.xlsx`)

Hallazgo durante pruebas:
- Si se ejecuta `python -m http.server`, el upload falla (no soporta POST y responde `501`).
- Se corrigió un bug en `server.py` al procesar multipart (no evaluar `cgi.FieldStorage` como booleano) para evitar que se caiga la conexión.

### 3) Parsing de Excel en navegador
- Se incorporó `SheetJS (XLSX)` vía CDN.
- Se lee el archivo con `FileReader` para poder mostrar progreso (`onprogress`).

### 4) Transformación a modelo del dashboard
El dashboard usa un `DATA` con estructura:

```js
{
  studies: [
    {
      id, name, type, sponsor, color,
      prestaciones: [ { id, desc, amount, status, date } ]
    }
  ]
}
```

Durante importación:
- Se toma **SICI** como base para generar prestaciones.
- Se agrupa por una columna de “Estudio/Protocolo” si existe; si no, se usa `Sin Estudio`.
- Se intenta inferir estado desde SAP (best-effort) cuando hay columna equivalente a “estado”.
- Se enriquece la descripción con nombre de paciente si el archivo de pacientes trae folio + nombre.

## Reglas/heurísticas actuales
### Llave de cruce
- Principal: **Folio**.

### Filtrado de SICI
1. **No considerar consultas médicas.** Solo se consideran registros que tengan asociada alguna **especialidad**. Las filas que sean puramente "consulta médica" (sin especialidad) se descartan.
2. **Columna ORIGEN → Pedido SAP:**
   - Si `ORIGEN` = **FOLIO** → el pedido SAP se construye como: `FOLIO & "A"` (columna `Folio` concatenada con la letra "A").
   - Si `ORIGEN` = **CAJA** → el pedido SAP se construye como: `TRANSACCION & "A"` (columna `Transaccion` concatenada con la letra "A").

### Columnas mínimas (SICI)
Se requiere detectar en SICI columnas equivalentes a:
- `Folio`
- `Descripción/Prestación`
- `Monto/Importe`
- `Origen` (FOLIO o CAJA)
- `Transaccion`

Opcionales:
- `Fecha`
- `Estudio/Protocolo`
- `Especialidad` (usada para filtrar consultas médicas)

### Detección de columnas
Se usa detección por encabezados con normalización (minúsculas, sin tildes, etc.).

## Próximos pasos sugeridos
- Confirmar nombres reales de columnas en los 3 Excel (SAP/SICI/Pacientes) para robustecer el mapeo.
- Incorporar “Caja” como llave alternativa o secundaria, si aplica.
- Definir reglas exactas para “cobrado/pendiente” (por ejemplo, si SAP trae documento contable, fecha de factura, etc.).
- Mejorar el progreso para incluir también el tiempo de procesamiento (no solo lectura).

## Notas
- Los datos del dashboard se persisten en `localStorage` del navegador.
- Importar y “Aplicar” reemplaza los datos actuales guardados localmente.
