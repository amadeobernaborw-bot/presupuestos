# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview: Taller Mecánico App

Estamos desarrollando una aplicación web premium para la gestión de talleres mecánicos. La aplicación permitirá:
- **Configuración del perfil del taller:** Carga de logo, nombre, CUIT, dirección, teléfono y redes sociales.
- **Gestión (CRUD):** Clientes, vehículos, servicios y precios.
- **Generador de presupuestos:** Con previsualización en tiempo real que incluye los datos/logo del taller configurados previamente.
- **Exportación e integraciones:** Exportación a PDF/Imagen, envío directo por WhatsApp y agendamiento de turnos mediante Google Calendar.

## Tech Stack
- **Frontend:** HTML, JS, Vanilla CSS o React (Vite/Next.js). Priorizar CSS puro para máximo control sobre el diseño y evitar TailwindCSS a menos que se especifique lo contrario.
- **Backend & Auth:** Supabase (PostgreSQL, autenticación con Google/Gmail).
- **Integraciones:** Google Calendar API, WhatsApp (wa.me), y librerías para exportación (html2pdf.js o html-to-image).

## UI/UX & Design Guidelines (CRITICAL)
- **Diseño Premium y Moderno:** La aplicación debe tener un diseño visualmente impactante. Utiliza técnicas modernas como glassmorphism, paletas de colores oscuras o cuidadosamente seleccionadas (evitar colores primarios genéricos), y tipografías modernas (ej. Inter, Roboto, Outfit).
- **Interactividad y Dinamismo:** Implementa micro-animaciones, efectos hover y transiciones fluidas para que la aplicación se sienta viva.
- **UX Inmersivo:** Evita diseños que parezcan un "MVP básico". Las vistas previas y los flujos de carga de datos deben ser intuitivos y requerir la menor fricción posible.
- **Imágenes de Demostración:** Evita usar placeholders vacíos; utiliza herramientas de generación de imágenes o recursos visuales para mantener el aspecto premium durante el desarrollo.

## Database Architecture (Supabase)
1. **Workshop_Profile:** Perfil del taller (logo, info de contacto).
2. **Clients:** Datos de los clientes.
3. **Vehicles:** Vehículos asociados a cada cliente.
4. **Services:** Catálogo de servicios y precios base.
5. **Budgets & Budget_Items:** Presupuestos generados y sus ítems.

## Next Steps
- [ ] Inicializar el proyecto base (ej. Vite con React) y vincular Supabase.
- [ ] Ejecutar los scripts SQL para crear las tablas de la base de datos.
- [ ] Configurar el inicio de sesión con Google (Supabase Auth).
- [ ] Desarrollar la pantalla de "Configuración del Taller" siguiendo las guías de diseño premium.

## Setup / Pasos para Activar la App
1. Crear proyecto en supabase.com
2. SQL Editor → ejecutar todo el contenido de `supabase/schema.sql`
3. Storage → New Bucket: nombre `workshop-assets`, activar "Public"
4. Authentication → Providers → Google: activar y agregar credenciales de Google Cloud Console
5. Crear archivo `.env` (copiar desde `.env.example`):
```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGci...
```
