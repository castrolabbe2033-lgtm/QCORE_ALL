# Google Sheets — Leads Consolidados

## Resumen

Todos los leads del sitio (formulario de demo, whitepaper y calculadora) se registran automáticamente en un **único Google Sheet**, proporcionando un CRM centralizado con todos los contactos interesados en el producto.

## Arquitectura

```
┌─────────────────────┐
│  Formulario Demo     │──→ js/main.js ──→ /api/save-lead ──→ Google Sheet (Leads)
│  (index.html)        │              └──→ Web3Forms (email)
├─────────────────────┤
│  Formulario White-   │──→ whitepaper/index.html ──→ /api/save-lead ──→ Google Sheet
│  paper (whitepaper/) │              └──→ /api/send-whitepaper ──→ Mailrelay (email + Sheet backup)
├─────────────────────┤
│  Calculadora (lab/)  │──→ DropoutCalculator.tsx ──→ Google Sheet (Calculadora - existente)
│                      │              └──→ /api/save-calculator (email)
└─────────────────────┘
```

## Datos registrados por lead

| Columna       | Descripción                                    |
|---------------|------------------------------------------------|
| Fecha         | Timestamp de la interacción (hora Chile)       |
| Fuente        | `demo` / `whitepaper` / `calculator`           |
| Nombre        | Nombre del lead (si se proporcionó)            |
| Email         | Correo electrónico del interesado              |
| Institución   | Nombre de la institución (si se proporcionó)   |
| Rol           | Rol seleccionado (si se proporcionó)           |
| Idioma        | `es` / `en`                                    |
| Referrer      | URL de origen del visitante                    |
| User Agent    | Navegador del visitante                        |

## Configuración (5 minutos)

### 1. Crear el Google Sheet

1. Abre [sheets.new](https://sheets.new) para crear una hoja nueva
2. Nómbrala **"Smart Student — Leads Consolidados"**
3. Renombra la pestaña inferior a **`Leads`**
4. En la fila 1, pega estos **encabezados** en A1:I1:

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| Fecha | Fuente | Nombre | Email | Institución | Rol | Idioma | Referrer | User Agent |

### 2. Crear el Apps Script

1. En el Sheet, ve a **Extensiones → Apps Script**
2. Borra el contenido por defecto
3. Copia y pega el contenido de [`docs/google-sheet-leads.js`](google-sheet-leads.js)
4. Guarda (Ctrl+S)

### 3. Publicar como Web App

1. Haz clic en **Implementar → Nueva implementación**
2. Selecciona tipo: **Aplicación web**
3. Configurar:
   - **Ejecutar como:** Yo (tu cuenta)
   - **Quién tiene acceso:** Cualquier persona
4. Haz clic en **Implementar**
5. **Copia la URL** que termina en `/exec`

### 4. Configurar la variable de entorno en Vercel

1. Ve a **Vercel → tu proyecto → Settings → Environment Variables**
2. Agrega:
   - **Key:** `LEADS_SHEET_URL`
   - **Value:** la URL del Apps Script que copiaste (la que termina en `/exec`)
3. Haz **Redeploy** del proyecto para que tome la variable

## Probar

```bash
# Test directo al endpoint de Vercel
curl -X POST "https://tu-dominio.vercel.app/api/save-lead" \
  -H "Content-Type: application/json" \
  -d '{"source":"demo","email":"test@example.com","lang":"es","referrer":"test"}'

# Test directo al Apps Script
curl -L -X POST "TU_APPS_SCRIPT_URL" \
  -H "Content-Type: application/json" \
  -d '{"timestamp":"16-02-2026 10:00","source":"demo","email":"test@example.com","name":"Test","institution":"","role":"","lang":"es","referrer":"test","userAgent":"curl"}'
```

## Archivos involucrados

| Archivo | Función |
|---------|---------|
| `docs/google-sheet-leads.js` | Código para Google Apps Script (copiar al Sheet) |
| `api/save-lead.js` | Serverless endpoint que recibe leads y los envía al Sheet |
| `api/send-whitepaper.js` | También envía al Sheet como backup del lado servidor |
| `js/main.js` | Formulario de demo: envía lead al Sheet |
| `whitepaper/index.html` | Formulario whitepaper: envía lead al Sheet |

## Notas

- Los leads se guardan de forma **non-blocking**: si el Sheet falla, la experiencia del usuario no se ve afectada.
- El formulario de **whitepaper** tiene doble registro: desde el frontend y como backup desde el servidor (`send-whitepaper.js`). El script de Apps Script tiene protección anti-duplicados (mismo email + fuente dentro de 5 minutos).
- Los datos de la **calculadora** siguen guardándose en su Sheet separado (con datos de simulación detallados). El Sheet de leads consolidados es para tener todos los **contactos** en un solo lugar.
- **IMPORTANTE:** Cada vez que actualices el código en Apps Script, debes crear una **nueva implementación** (no editar la existente) para que los cambios se reflejen.
