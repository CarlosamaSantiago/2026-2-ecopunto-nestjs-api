# Arquitectura — EcoPunto API (REST)

> Documento vivo. Si cambian algo de aquí (una regla, un endpoint, una entidad), actualícenlo en el mismo PR.

## 1. Qué es EcoPunto

App que le dice a la gente de Cali **dónde desechar bien pilas, electrónicos y aceite usado**: el punto autorizado más cercano, con un **sello de verificado**, y la opción de **agendar una recolección a domicilio** ($10.000). Cada entrega da **EcoPuntos** que se canjean por cupones.

El proyecto tiene 3 repos:

```mermaid
flowchart LR
  web["2026-2-ecopunto-nextjs-web<br/>Next.js 16 (front)"] -- "REST + JWT" --> api["2026-2-ecopunto-nestjs-api<br/>NestJS + TypeORM (ESTE REPO)"]
  gql["2026-2-ecopunto-graphql-api<br/>NestJS + GraphQL"]
  api --> db[(PostgreSQL)]
  gql --> db2[(PostgreSQL)]
```

- **Este repo** es la fuente de verdad del dominio. El front consume **este** API.
- El repo GraphQL reimplementa el mismo dominio con GraphQL (taller aparte).

## 2. Stack

| Pieza | Elección | Por qué |
|---|---|---|
| Runtime | Node 22 LTS (`.nvmrc`) | Igual en Mac y Windows |
| Paquetes | **pnpm** (`packageManager` en package.json) | Mismo que usamos en clase; npm 10 falla con Vite 8 |
| Framework | NestJS 12 (**ESM**) | Generado con `nest new` oficial |
| ORM / BD | TypeORM 1.x + PostgreSQL 16 (Docker) | Lo pide el taller |
| Auth | JWT (`@nestjs/jwt` + `passport-jwt`) + 2FA TOTP (`otplib` + `qrcode`) | El taller pide JWT **y** 2FA |
| Hash | `bcryptjs` | JS puro: no compila nada nativo (Windows feliz) |
| Validación | `class-validator` + `ValidationPipe` global | `whitelist` + `forbidNonWhitelisted` |
| Docs | Swagger en `/api/docs` | Lo pide el taller |
| Tests | Vitest (unit) + Supertest (e2e) + cobertura v8 | Vitest es el default de Nest 12 |
| Lint/format | oxlint + Prettier | Default de Nest 12 |
| Seguridad | helmet, CORS por env, throttler (100 req/min) | Gratis y suma puntos |

## 3. Estructura

```
src/
├── main.ts                 # arranca la app (puerto 4000)
├── setup-app.ts            # prefijo /api, pipes, CORS, helmet, Swagger (lo reusan los e2e)
├── app.module.ts           # importa todos los módulos
├── config/                 # validación del .env + config de TypeORM
├── common/                 # cosas compartidas SIN dueño de dominio
│   ├── dto/pagination.dto.ts
│   ├── entities/base.entity.ts        # id uuid + createdAt + updatedAt
│   ├── interfaces/paginated.interface.ts
│   └── utils/geo.util.ts              # haversine (JS y SQL)
├── auth/        👤 Santiago   # login, register, JWT, 2FA, logout, guards, decorators
├── users/       👤 Santiago   # entidad User, roles, administración de usuarios
├── seed/        👤 Santiago   # POST /api/seed (cada quien agrega sus datos)
├── waste-categories/  👤 Joshua      # pilas, electrónicos, aceite
├── collection-points/ 👤 Joshua      # puntos, recomendador (nearby), sello, drop-offs
├── addresses/         👤 Joshua      # "Mis direcciones"
├── pickups/      👤 María José       # agendar recolección + seguimiento (máquina de estados)
├── rewards/      👤 María José       # EcoPuntos (libro contable), cupones, canjes, impacto
├── notifications/👤 María José       # campanita
└── health/                           # GET /api/health
test/                                  # e2e con supertest (un archivo por módulo)
postman/                               # colección para probar a mano (la pide el taller)
```

Cada módulo de dominio sigue la misma forma:

```
<modulo>/
├── <modulo>.module.ts
├── <modulo>.controller.ts     # SOLO HTTP: rutas, decorators, Swagger. Cero lógica.
├── <modulo>.service.ts        # TODA la lógica de negocio
├── <modulo>.service.spec.ts   # pruebas unitarias del service
├── dto/                       # entrada validada (class-validator + @ApiProperty)
├── entities/                  # tablas TypeORM
└── enums/
```

## 4. Modelo de datos

```mermaid
erDiagram
  USER ||--o{ ADDRESS : tiene
  USER ||--o{ PICKUP : agenda
  USER ||--o{ NOTIFICATION : recibe
  USER ||--o{ ECO_POINT_TRANSACTION : acumula
  USER ||--o{ REDEMPTION : canjea
  USER |o--o{ COLLECTION_POINT : "opera (operator)"
  COLLECTION_POINT }o--o{ WASTE_CATEGORY : recibe
  COLLECTION_POINT ||--o{ DROP_OFF : registra
  USER ||--o{ DROP_OFF : entrega
  WASTE_CATEGORY ||--o{ DROP_OFF : de
  PICKUP ||--|{ PICKUP_ITEM : contiene
  WASTE_CATEGORY ||--o{ PICKUP_ITEM : de
  PICKUP ||--o{ PICKUP_STATUS_LOG : historial
  ADDRESS |o--o{ PICKUP : en
  REWARD ||--o{ REDEMPTION : canjeado
```

| Entidad | Tabla | Notas |
|---|---|---|
| `User` | `users` | `roles text[]`, `ecoPoints`, `twoFactorEnabled`, `twoFactorSecret` (select:false), `tokenVersion` (select:false) |
| `WasteCategory` | `waste_categories` | `slug` único (`pilas`, `electronicos`, `aceite`), `pointsReward` |
| `CollectionPoint` | `collection_points` | lat/lng, `openingHours jsonb`, `isVerified` (sello), `operator` |
| `DropOff` | `drop_offs` | entrega en punto registrada por el operador |
| `Address` | `addresses` | una sola `isDefault` por usuario |
| `Pickup` | `pickups` | `status` enum, `timeSlot` enum, `fee`, `addressLine` (copia) |
| `PickupItem` | `pickup_items` | categoría + cantidad (`ONE_BAG`, `TWO_THREE_BAGS`, `MORE_THAN_THREE`) |
| `PickupStatusLog` | `pickup_status_logs` | línea de tiempo del seguimiento |
| `Reward` / `Redemption` | `rewards` / `redemptions` | catálogo y canjes (código único) |
| `EcoPointTransaction` | `eco_point_transactions` | libro contable: `user.ecoPoints` = suma de transacciones |
| `Notification` | `notifications` | `isRead`, `data jsonb` |

**Las entidades ya están definidas y son el contrato.** Si necesitan cambiar una columna, avisen en el grupo: puede romper el módulo de otro (y el front).

### Máquina de estados de una recolección

```mermaid
stateDiagram-v2
  [*] --> SCHEDULED: ciudadano agenda
  SCHEDULED --> ON_THE_WAY: operador sale
  SCHEDULED --> CANCELLED
  ON_THE_WAY --> PICKED_UP: recoge
  ON_THE_WAY --> CANCELLED
  PICKED_UP --> DELIVERED: entrega al operador autorizado (+EcoPuntos)
  DELIVERED --> [*]
  CANCELLED --> [*]
```

Definida en `pickups/enums/pickup.enums.ts` (`PICKUP_TRANSITIONS`). No hardcodeen transiciones en otro lado.

## 5. Dependencias entre módulos

```mermaid
flowchart TD
  auth --> users_entity[User entity]
  users --> auth
  waste[waste-categories] --> auth
  points[collection-points] --> waste
  points --> rewards
  points --> users
  addresses --> auth
  pickups --> addresses
  pickups --> waste
  pickups --> users
  pickups --> rewards
  pickups --> notifications
  rewards --> auth
  notifications --> auth
```

Servicios que otros módulos llaman (**sus firmas no se cambian sin avisar**):

| Servicio.método | Dueño | Lo usa |
|---|---|---|
| `UsersService.findOneOrFail(id)` | Santiago | pickups, points |
| `WasteCategoriesService.findByIds(ids)` | Joshua | pickups, points |
| `AddressesService.findOneOwned(id, user)` | Joshua | pickups |
| `EcoPointsService.award(input, manager?)` / `spend(...)` | María José | pickups, points (drop-offs), rewards |
| `NotificationsService.notify(input, manager?)` | María José | pickups, rewards |

Mientras el dueño no lo implemente, el método lanza `501 Not Implemented`. En los tests unitarios se mockean con `vi.fn()`, así nadie se bloquea.

## 6. Ciclo de una request

```
HTTP → helmet/CORS → ThrottlerGuard → AuthGuard('jwt') → JwtStrategy.validate()
     → UserRoleGuard (roles) → ValidationPipe (DTO) → Controller → Service → Repository → Postgres
```

- **Controller**: recibe, delega, responde. Nada de `if` de negocio aquí.
- **Service**: reglas de negocio + lanza excepciones de Nest (`NotFoundException`, `BadRequestException`, `ForbiddenException`...). El filtro por defecto de Nest las convierte en JSON `{ statusCode, message, error }`, que es lo que el front ya sabe leer.

## 7. Autenticación y autorización

### JWT
Payload (`auth/interfaces/jwt-payload.interface.ts`):

```json
{ "id": "uuid", "email": "...", "fullName": "...", "roles": ["citizen"], "tv": 0, "purpose": "access" }
```

- `roles` va en el token para que el front muestre/oculte cosas. **La validación real siempre es del backend** (`UserRoleGuard` lee los roles de la BD vía `JwtStrategy`).
- `tv` = `user.tokenVersion`. **Logout** incrementa `tokenVersion` → todos los tokens viejos dejan de servir (logout real sin lista negra).

### Uso en controllers

```ts
@Auth()                                   // cualquier usuario logueado
@Auth(ValidRoles.admin)                   // solo admin
@Auth(ValidRoles.admin, ValidRoles.operator)
findMine(@GetUser() user: User) {}        // usuario autenticado
findMine(@GetUser('id') userId: string) {}
```

### Roles

| Rol | Puede |
|---|---|
| `citizen` | buscar puntos, agendar/cancelar sus recolecciones, sus direcciones, canjear, notificaciones |
| `operator` | todo lo de citizen + editar SU punto, registrar drop-offs, avanzar estado de recolecciones asignadas |
| `admin` | todo + usuarios/roles, categorías, puntos, sello de verificado, cupones, asignar operador |

Los roles se asignan con `PATCH /api/users/:id/roles` (solo admin): el "mecanismo de administración" que pide el taller.

### 2FA (TOTP)

```mermaid
sequenceDiagram
  participant U as Usuario
  participant API
  U->>API: POST /auth/2fa/setup (con token)
  API-->>U: { otpauthUrl, qrCodeDataUrl }
  U->>API: POST /auth/2fa/enable { code }
  API-->>U: { enabled: true }
  Note over U,API: Próximo login
  U->>API: POST /auth/login { email, password }
  API-->>U: { requiresTwoFactor: true, tempToken (5 min, purpose "2fa") }
  U->>API: POST /auth/2fa/verify { tempToken, code }
  API-->>U: { user, token }
```

El `tempToken` tiene `purpose: "2fa"` y `JwtStrategy` lo rechaza en cualquier ruta normal.

## 8. Convenciones (léanlas, nos ahorran peleas)

### Código
- **ESM**: los imports relativos terminan en `.js` (`import { X } from './x.js'`). VS Code ya está configurado para hacerlo solo.
- **Relaciones TypeORM**: tipar con `Relation<T>` (`user: Relation<User>`). Sin eso, ESM explota con imports circulares entre entidades.
- Entidades extienden `BaseEntity` (id uuid, createdAt, updatedAt).
- Archivos en `kebab-case`, clases en `PascalCase`, rutas en plural (`/collection-points`).
- Todo endpoint lleva `@ApiOperation` (Swagger es 5% del taller y el front lo usa para saber qué mandar).
- Todo body/query pasa por un DTO con `class-validator` + `@ApiProperty`.
- Listas: siempre `PaginationDto` (`?page=&limit=`) y respuesta `Paginated<T>` → `{ data, meta: { total, page, limit, totalPages } }`.
- Borrados de catálogo (categorías, puntos, cupones): **soft delete** con `isActive = false`.
- Plata en COP como `int`. Fechas sin hora (`scheduledDate`) como string `YYYY-MM-DD`.
- Mensajes de error en **español** (los ve el usuario final en el front).
- Operaciones que tocan varias tablas (canjear, entregar recolección) → `dataSource.transaction(...)`.

### Tests (25% del taller, mínimo 80% de cobertura)
- **Unit** (`src/**/*.spec.ts`): service con dependencias mockeadas (`vi.fn()`), ver `pickups/pickups.service.spec.ts` como plantilla.
- **E2E** (`test/*.e2e-spec.ts`): app real + BD `ecopunto_test`, ver `test/app.e2e-spec.ts`. Patrón: seed → login → request.
- Cada quien prueba SUS módulos. `pnpm test:cov` muestra la cobertura; el umbral en `vitest.config.ts` se sube a 80 al final.

### Git
- `main` = lo que está desplegado. `develop` = integración. Nadie hace push directo a `main`.
- Ramas: `feat/<modulo>-<algo>`, `fix/<algo>`, `test/<modulo>`, `docs/<algo>`. Ej.: `feat/pickups-state-machine`.
- Commits (Conventional Commits, en español): `feat(pickups): valida transiciones de estado`.
- PR hacia `develop` con **1 aprobación** de otro integrante y CI en verde. El profe revisa commits: **commits pequeños y frecuentes, cada quien desde su cuenta**.

## 9. Contrato del API (lo consume el front)

Base: `http://localhost:4000/api` · Swagger: `http://localhost:4000/api/docs`

| Método | Ruta | Rol | Dueño |
|---|---|---|---|
| POST | `/auth/register` | público | Santiago |
| POST | `/auth/login` | público | Santiago |
| POST | `/auth/2fa/verify` | público (tempToken) | Santiago |
| GET | `/auth/me` | auth | Santiago |
| POST | `/auth/logout` | auth | Santiago |
| POST | `/auth/2fa/setup` · `/enable` · `/disable` | auth | Santiago |
| GET | `/users` | admin | Santiago |
| GET | `/users/:id` | admin | Santiago |
| PATCH | `/users/me` | auth | Santiago |
| PATCH | `/users/:id/roles` · `/:id/status` | admin | Santiago |
| GET | `/waste-categories` · `/:slugOrId` | público | Joshua |
| POST/PATCH/DELETE | `/waste-categories[/:id]` | admin | Joshua |
| GET | `/collection-points?category&search&verified&page&limit` | público | Joshua |
| GET | `/collection-points/nearby?lat&lng&category&radiusKm&limit` | público | Joshua |
| GET | `/collection-points/:id` | público | Joshua |
| POST | `/collection-points` | admin | Joshua |
| PATCH | `/collection-points/:id` | admin, operator dueño | Joshua |
| PATCH | `/collection-points/:id/verification` | admin | Joshua |
| DELETE | `/collection-points/:id` | admin | Joshua |
| POST | `/collection-points/:id/drop-offs` | operator, admin | Joshua |
| GET/POST | `/addresses` | auth | Joshua |
| PATCH/DELETE | `/addresses/:id` · PATCH `/addresses/:id/default` | auth (dueño) | Joshua |
| POST | `/pickups` | citizen | María José |
| GET | `/pickups?status&page&limit` · `/pickups/:id` | auth | María José |
| PATCH | `/pickups/:id` (reagendar) · `/:id/cancel` | citizen dueño | María José |
| PATCH | `/pickups/:id/status` | operator, admin | María José |
| PATCH | `/pickups/:id/assign` | admin | María José |
| GET | `/rewards` | público | María José |
| GET | `/rewards/me` · `/me/transactions` · `/me/redemptions` | auth | María José |
| POST | `/rewards/:id/redeem` | auth | María José |
| POST/PATCH/DELETE | `/rewards[/:id]` | admin | María José |
| GET | `/notifications` · `/notifications/unread-count` | auth | María José |
| PATCH | `/notifications/:id/read` · `/notifications/read-all` | auth | María José |
| POST | `/seed` | público si `SEED_ENABLED=true` | Santiago |
| GET | `/health` | público | — |

## 10. Despliegue (15% del taller)

- **CI**: `.github/workflows/ci.yml` corre lint, typecheck, unit + cobertura, e2e (con Postgres de servicio) y build en cada push/PR.
- **CD**: Railway (servicio construido con el `Dockerfile` + Postgres de Railway). El job `deploy` del CI corre `railway up` con un *project token* cuando hay push a `main`, y luego verifica `/api/health`.
- Variables de producción: las mismas de `.env.example` con `NODE_ENV=production`, `DB_SYNC=true` (no tenemos migraciones; para el alcance del curso está bien, pero en un proyecto real se usan migraciones), `DB_SSL=false` (red privada de Railway), `SEED_ENABLED=false` después de sembrar y `CORS_ORIGINS=<url del front>`. Paso a paso en `docs/DEPLOY.md`.
