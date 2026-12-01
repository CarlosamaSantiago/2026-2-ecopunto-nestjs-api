# EcoPunto API · NestJS + TypeORM

API REST de **EcoPunto** (Equipo Pandas): te dice en segundos dónde desechar bien tus pilas, electrónicos y aceite usado en Cali, permite agendar recolecciones a domicilio y acumular EcoPuntos.

Taller Backend NestJS · Computación en Internet III · 2026-2

**Integrantes:** Santiago Carlosama · Joshua · María José

> 📐 Cómo está armado todo (módulos, entidades, auth, convenciones, contrato del API): **[ARCHITECTURE.md](./ARCHITECTURE.md)**

---

## 🚀 Arrancar en local (5 minutos)

### Requisitos (una sola vez)

| | Mac | Windows |
|---|---|---|
| Node 22 LTS | `brew install node@22` o [nodejs.org](https://nodejs.org) | Instalador de [nodejs.org](https://nodejs.org) |
| pnpm | `corepack enable` | `corepack enable` (PowerShell **como administrador**) |
| Docker | [Docker Desktop](https://www.docker.com/products/docker-desktop/) | [Docker Desktop](https://www.docker.com/products/docker-desktop/) (con WSL 2) |
| Editor | VS Code (acepten las extensiones recomendadas) | VS Code (acepten las extensiones recomendadas) |

> ¿No quieren Docker? Sirve cualquier Postgres 16: creen las BDs `ecopunto` y `ecopunto_test` y ajusten `DB_*` en `.env`.

### Pasos

```bash
# 1. Dependencias
pnpm install

# 2. Variables de entorno
cp .env.example .env              # Mac / Git Bash
Copy-Item .env.example .env       # Windows PowerShell

# 3. Base de datos (Postgres en localhost:5433)
pnpm db:up

# 4. API en modo desarrollo (se recarga sola)
pnpm start:dev

# 5. En otra terminal: datos iniciales
pnpm seed
```

Listo:

- API: http://localhost:4000/api
- **Swagger:** http://localhost:4000/api/docs
- Health: http://localhost:4000/api/health

### Usuarios del seed

| Rol | Correo | Contraseña |
|---|---|---|
| admin | `admin@ecopunto.co` | `Ecopunto123` |
| operator | `operador@ecopunto.co` | `Ecopunto123` |
| citizen | `camila@ecopunto.co` | `Ecopunto123` |
| citizen con **2FA activo** | `dosfa@ecopunto.co` | `Ecopunto123` + código TOTP |
| citizen **desactivado** (login → 401) | `inactivo@ecopunto.co` | `Ecopunto123` |

> **2FA en la demo:** en Google Authenticator / Authy → *Agregar código* → *Ingresar clave de configuración* → `JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP` (tipo: basado en tiempo). Con eso tienen los códigos de `dosfa@ecopunto.co`.
> El seed también crea 10 ciudadanos y un segundo operador para probar la paginación y los filtros de usuarios.

---

## 🧪 Pruebas

```bash
pnpm test          # unitarias (Vitest)
pnpm test:cov      # unitarias + cobertura (abre coverage/index.html)
pnpm test:e2e      # integración con supertest (necesita pnpm db:up)
```

Los e2e usan la BD `ecopunto_test` (ver `.env.test`), así que no borran sus datos de desarrollo.

## 📮 Postman

Importen `postman/ecopunto-api.postman_collection.json`. Orden: **Seed → Login** (el token se guarda solo) → lo demás.

## 📜 Scripts

| Script | Qué hace |
|---|---|
| `pnpm start:dev` | API con recarga automática |
| `pnpm start:debug` | igual, con debugger (F5 en VS Code) |
| `pnpm build` / `pnpm start:prod` | compilar / correr compilado |
| `pnpm lint` · `pnpm format` · `pnpm typecheck` | calidad de código |
| `pnpm db:up` · `pnpm db:down` · `pnpm db:reset` | Postgres en Docker (`reset` borra los datos) |
| `pnpm seed` | llama `POST /api/seed` |

## 🛟 Problemas comunes

| Síntoma | Solución |
|---|---|
| `❌ Variables de entorno inválidas` | Les falta el `.env` o una variable. Copien `.env.example` otra vez. |
| `ECONNREFUSED 127.0.0.1:5433` | Docker no está corriendo → abran Docker Desktop y `pnpm db:up`. |
| `port is already allocated` (5433) | Otro contenedor usa el puerto: `docker ps` y párenlo, o cambien el puerto en `docker-compose.yml` y `.env`. |
| `corepack` no deja instalar en Windows | Abrir PowerShell como administrador: `corepack enable`. Si no: `npm i -g pnpm@10`. |
| `pnpm` dice "Ignored build scripts" | Normal, no hay que aprobar nada. |
| Git marca TODOS los archivos como cambiados (Windows) | `git config --global core.autocrlf input` y vuelvan a clonar. |
| Tablas viejas / datos raros | `pnpm db:reset`, `pnpm start:dev`, `pnpm seed`. |

---

## ☁️ Despliegue

Railway (API + Postgres) + GitHub Actions (pruebas → `railway up` → verificación de salud). Paso a paso: **[docs/DEPLOY.md](./docs/DEPLOY.md)**.

## 📋 Entrega (para completar al final)

- **URL del API desplegado:** _pendiente_
- **URL de Swagger en la nube:** _pendiente_
- **Funcionalidades no alcanzadas / dificultades:** _pendiente_
