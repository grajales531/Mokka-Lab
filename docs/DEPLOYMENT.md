# Guía de Despliegue en Producción (Render + Supabase PostgreSQL) — Moka-Lab

Esta guía documenta la configuración requerida para desplegar Moka-Lab en una URL pública HTTPS a través de **Render**, utilizando **Supabase PostgreSQL** como base de datos de producción y manteniendo intacta la base de datos MySQL histórica (`mokka-lab-mysql`).

---

## 1. Configuración del Servicio Web en Render

- **Service Type**: Web Service
- **Repository**: `grajales531/Mokka-Lab`
- **Branch**: `codex/supabase-postgres-migration`
- **Environment / Runtime**: `Node`
- **Build Command**: `npm ci && npx prisma generate`
- **Start Command**: `npm start`
- **Health Check Path**: `/health` (o `/health/live` / `/api/salud/vivo`)
- **Auto-Deploy**: Habilitado (opcional)

---

## 2. Variables de Entorno Requeridas en Render (Environment Secrets)

Configurar las siguientes variables en la sección **Environment** del servicio web en Render (sin incluir valores sensibles en control de versiones):

| Nombre de Variable | Descripción / Requisito |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | Asignado automáticamente por Render (o defecto `10000`) |
| `APP_BASE_URL` | URL HTTPS pública final del servicio (ej: `https://moka-lab.onrender.com`) |
| `DATABASE_URL` | String de conexión PostgreSQL a Supabase usando el **Session Pooler** (puerto 5432) |
| `DIRECT_DATABASE_URL` | String de conexión PostgreSQL directa a Supabase (puerto 5432 para migraciones) |
| `SESSION_SECRET` | Cadena aleatoria segura (mínimo 32 caracteres) |
| `MONITORING_TOKEN` | Cadena aleatoria segura (mínimo 32 caracteres) para `/api/metricas` |
| `MERCADO_PAGO_MODE` | `sandbox` o `production` |
| `MERCADO_PAGO_ACCESS_TOKEN` | Access Token de Mercado Pago |
| `MERCADO_PAGO_WEBHOOK_SECRET` | Secreto de firma de Webhook de Mercado Pago |
| `MERCADO_PAGO_NOTIFICATION_URL` | (Opcional) `https://TU_DOMINIO/api/webhooks/mercado-pago` |
| `GOOGLE_CLIENT_ID` | Client ID de Google OAuth 2.0 |
| `GOOGLE_CLIENT_SECRET` | (Opcional) Client Secret de Google OAuth 2.0 |
| `SMTP_HOST`, `SMTP_PORT`, etc. | Credenciales de correo SMTP configuradas en la plataforma |

---

## 3. Configuración de Proveedores Externos (OAuth & Pasarela)

### 3.1. Google Cloud Console (Credenciales OAuth 2.0)
1. Acceder a **Google Cloud Console > APIs & Services > Credentials**.
2. Seleccionar el Cliente OAuth 2.0 configurado.
3. En **Authorized JavaScript origins**, registrar:
   - `https://TU_DOMINIO_RENDER.onrender.com`
4. En **Authorized redirect URIs**, registrar:
   - `https://TU_DOMINIO_RENDER.onrender.com`
   - `https://TU_DOMINIO_RENDER.onrender.com/api/auth/google`

### 3.2. Mercado Pago Developers
1. Acceder a **Mercado Pago Developers > Tus integraciones**.
2. En **Webhooks / Notificaciones**, registrar:
   - URL de notificación: `https://TU_DOMINIO_RENDER.onrender.com/api/webhooks/mercado-pago`
   - Eventos: `Pagos` (`payment`)
3. Las URLs de retorno de la tienda (*Back URLs*) son construidas dinámicamente por la aplicación:
   - Éxito: `https://TU_DOMINIO_RENDER.onrender.com/pago/mercado-pago?resultado=success`
   - Pendiente: `https://TU_DOMINIO_RENDER.onrender.com/pago/mercado-pago?resultado=pending`
   - Fallo: `https://TU_DOMINIO_RENDER.onrender.com/pago/mercado-pago?resultado=failure`

---

## 4. Ejecución Controlada de Migraciones

Las migraciones estructurales de base de datos **NO** se ejecutan automáticamente al iniciar el servidor web para prevenir bloqueos de inicio en producción.

Para aplicar migraciones a Supabase PostgreSQL:
```bash
# Desde la máquina local o entorno de despliegue seguro usando DIRECT_DATABASE_URL
npx prisma migrate deploy
```

---

## 5. Estrategia de Rollback

En caso de cualquier eventualidad durante un despliegue:
1. **Rollback de Aplicación**: En el panel de Render, seleccionar la pestaña **Events / Deploys** y restaurar el despliegue anterior previamente exitoso (*Rollback to this deploy*).
2. **Resguardo de Datos**: La base de datos de producción reside en Supabase PostgreSQL. La base de datos MySQL histórica (`mokka-lab-mysql`) se mantiene en un contenedor aislado e inalterado como respaldo histórico definitivo.
