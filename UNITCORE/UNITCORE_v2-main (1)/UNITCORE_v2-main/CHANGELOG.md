# Changelog — UNITCORE

## v1.0.137 — 2026-03-05
- Espacio visual (8px) entre Borrar Data y Tipo de Cambio en sidebar footer
- Títulos Importar y Tablas igualados al estilo de secciones de navegación (10px, letter-spacing 1.5px)

## v1.0.136 — 2026-03-05
- Sidebar: overflow-x hidden, flexbox column layout para que el footer quede pegado al fondo
- Nav items: fuente reducida (11.5px), padding reducido, text-overflow ellipsis
- TC y versión más pequeños (8px), pegados al borde inferior sin espacio extra
- Borrar Data más compacto (10px)

## v1.0.135 — 2026-03-05
- TC (Tipo de Cambio) movido al fondo inferior de la barra de navegación, tamaño reducido
- Versión visible en sidebar inferior (v1.0.135)
- Borrar Data reubicado encima de TC y versión
- Última actualización convertida en indicador luminoso (verde=hoy, amarillo=desactualizado) junto al botón de tema, con tooltip de fecha y hora
- Fecha eliminada del top bar
- Sección Contrato reorganizada con tarjetas por estudio (mismo formato que Budget)
- Botón Procesar (Importar) reducido a 26×26px, solo ícono
- Upload de auth directo por card de estudio (sin modal)
- Scroll al tope al navegar entre secciones

## v1.0.134 — Versión base
- Dashboard funcional con secciones: Resumen General, Pendientes, Pacientes, CT SCAN, Contrato, Budget, Pago vs Contrato
- Importación de archivos Excel (SICI, SAP, Pacientes, SAE, Facturación)
- Procesamiento server-side con Python
- Budget por estudio con tarjetas interactivas
- Tablas exportables (Protocolos, Pacientes, SAE, Regulatorio)
