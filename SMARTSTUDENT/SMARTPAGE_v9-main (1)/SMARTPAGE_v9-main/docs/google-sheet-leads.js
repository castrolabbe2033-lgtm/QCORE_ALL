/**
 * Google Apps Script — Smart Student: Leads Consolidados
 * =======================================================
 * Este script recibe TODOS los leads del sitio web (demo, whitepaper, calculadora)
 * y los almacena en una sola hoja de Google Sheets para tener un CRM unificado.
 *
 * INSTRUCCIONES DE INSTALACIÓN:
 * 1. Crea un Google Sheet nuevo: https://sheets.new
 * 2. Renombra la primera hoja (pestaña inferior) a "Leads"
 * 3. En la fila 1, pega estos encabezados en A1:I1:
 *
 *    | A      | B      | C           | D    | E        | F       | G         | H      | I         |
 *    |--------|--------|-------------|------|----------|---------|-----------|--------|-----------|
 *    | Fecha  | Fuente | Nombre      | Email| Institución | Rol  | Idioma    | Referrer| User Agent|
 *
 * 4. Ve a Extensiones → Apps Script
 * 5. Borra el contenido por defecto y pega TODO este archivo
 * 6. Guarda (Ctrl+S)
 * 7. Haz clic en Implementar → Nueva implementación
 *    - Tipo: Aplicación web
 *    - Ejecutar como: Yo (tu cuenta)
 *    - Quién tiene acceso: Cualquier persona
 * 8. Copia la URL que termina en /exec
 * 9. Pega esa URL como variable de entorno LEADS_SHEET_URL en Vercel
 *    (Project Settings → Environment Variables)
 *
 * COLUMNAS:
 *   Fecha        — Timestamp de la interacción
 *   Fuente       — "demo" | "whitepaper" | "calculator" | etc.
 *   Nombre       — Nombre del lead (si se proporcionó)
 *   Email        — Correo electrónico
 *   Institución  — Nombre de la institución (si se proporcionó)
 *   Rol          — Rol seleccionado (si se proporcionó)
 *   Idioma       — es / en
 *   Referrer     — Página/URL desde donde se originó
 *   User Agent   — Navegador del visitante
 */

function writeLeadRow(data) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Leads");
  if (!sheet) {
    sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  }

  // Check for duplicate: same email + same source within the last 5 minutes
  var now = new Date();
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    // Check last 10 rows for near-duplicate
    var startCheck = Math.max(2, lastRow - 9);
    var range = sheet.getRange(startCheck, 1, lastRow - startCheck + 1, 4); // Fecha, Fuente, Nombre, Email
    var values = range.getValues();
    for (var i = values.length - 1; i >= 0; i--) {
      var rowDate = values[i][0];
      var rowSource = values[i][1];
      var rowEmail = values[i][3];
      if (rowEmail === data.email && rowSource === data.source) {
        // If same email+source within 5 min, skip
        if (rowDate && (now - new Date(rowDate)) < 5 * 60 * 1000) {
          return; // duplicate, skip
        }
      }
    }
  }

  var row = [
    data.timestamp || new Date().toLocaleString("es-CL", { timeZone: "America/Santiago" }),
    data.source || "unknown",
    data.name || "",
    data.email || "",
    data.institution || "",
    data.role || "",
    data.lang || "es",
    data.referrer || "",
    data.userAgent || "",
  ];

  sheet.appendRow(row);
}

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    writeLeadRow(data);

    return ContentService
      .createTextOutput(JSON.stringify({ success: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ success: false, error: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  try {
    if (e.parameter && e.parameter.data) {
      var data = JSON.parse(e.parameter.data);
      writeLeadRow(data);
      return ContentService
        .createTextOutput(JSON.stringify({ success: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // Fallback: read parameters individually
    writeLeadRow(e.parameter || {});
    return ContentService
      .createTextOutput(JSON.stringify({ success: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ success: false, error: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
