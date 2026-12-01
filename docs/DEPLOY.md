# Despliegue (Railway) y pipeline CI/CD

👤 Santiago · Criterio "Despliegue 15%": servicio en la nube + pipeline que prueba y despliega solo.
El proyecto de Railway vive en la cuenta de **María José**; el repo, en la de **Santiago**.

## Cómo funciona

```mermaid
flowchart LR
  PR[PR a main] --> CI[CI: lint · typecheck · unit+cobertura · e2e con Postgres · build]
  CI -->|merge / push a main| DEP[job deploy]
  DEP -->|railway up --ci con RAILWAY_TOKEN| R[Railway: build con el Dockerfile + start]
  R --> H[GET /api/health = up]
```

- Railway construye con el `Dockerfile` del repo (lo detecta solo) y arranca `node dist/main.js`.
- **No** se usa `railway.json`: Railway lo marcó obsoleto y dejó de leerlo el 1 de diciembre de 2026. La configuración del servicio va en el panel (pasos de abajo).
- El despliegue lo hace el job `deploy` del CI **después** de que pasan todas las pruebas. No hace falta instalar la app de GitHub de Railway (el repo y Railway están en cuentas distintas).

## Pasos — María José (cuenta de Railway), ~10 min

1. https://railway.com → **New Project** → **Empty project**. Nómbrenlo `ecopunto`.
2. **+ Create → Database → PostgreSQL**. Queda un servicio llamado `Postgres`.
3. **+ Create → Empty Service**. Nómbrelo exactamente **`ecopunto-api`**.
4. En `ecopunto-api` → **Variables** → *Raw Editor*, pegar:

   ```env
   NODE_ENV=production
   DB_HOST=${{Postgres.PGHOST}}
   DB_PORT=${{Postgres.PGPORT}}
   DB_NAME=${{Postgres.PGDATABASE}}
   DB_USERNAME=${{Postgres.PGUSER}}
   DB_PASSWORD=${{Postgres.PGPASSWORD}}
   DB_SYNC=true
   DB_SSL=false
   JWT_SECRET=<pegar aquí 40+ caracteres aleatorios>
   JWT_EXPIRES_IN=2h
   CORS_ORIGINS=http://localhost:3000
   SEED_ENABLED=true
   ```

   - Los `${{Postgres.…}}` son *referencias*: Railway pone los valores reales (no los copien a mano). Si el servicio de la BD tiene otro nombre, cambien `Postgres` por ese nombre.
   - **No** definan `PORT`: Railway lo inyecta y el API ya lo lee.
   - `DB_SSL=false`: la conexión va por la red privada de Railway.
   - `DB_SYNC=true`: no tenemos migraciones; TypeORM crea las tablas (aceptable para el curso).
5. `ecopunto-api` → **Settings**:
   - **Deploy → Healthcheck Path**: `/api/health`
   - **Networking → Generate Domain** → copiar la URL (ej. `https://ecopunto-api-production.up.railway.app`).
6. **Project Settings → Tokens → Create Token** (environment `production`) → copiar el token y pasárselo a Santiago **por privado** (nunca en el repo ni en el grupo).

## Pasos — Santiago (repo de GitHub), ~3 min

7. GitHub → repo → **Settings → Secrets and variables → Actions**:
   - **Secret** `RAILWAY_TOKEN` = el token del paso 6.
   - **Variable** `RAILWAY_SERVICE` = `ecopunto-api`.
   - **Variable** `API_URL` = la URL del paso 5 (sin `/api` al final).
8. **Actions → CI → Run workflow** (rama `main`). El job `deploy` sube el código y espera a que `/api/health` responda con la BD arriba.
9. Sembrar datos: `POST https://<url-de-railway>/api/seed` (Postman o Swagger en `/api/docs`).
   Después, en Railway → Variables, cambiar `SEED_ENABLED=false`.
10. Cuando el front esté en Vercel: en Railway → Variables, `CORS_ORIGINS=https://<tu-app>.vercel.app` (pueden poner varios separados por coma, ej. también `http://localhost:3000`).
11. (Recomendado) GitHub → **Settings → Branches** → regla para `main`: *Require a pull request* + *Require status checks* (`test`).

Listo: cada merge a `main` → pruebas → `railway up` → verificación de `/api/health`.

## Problemas comunes

| Síntoma en el job `deploy` | Solución |
|---|---|
| `Project Token not found` / `Not signed in` | El secret debe ser un **Project Token** (paso 6), no un token de cuenta. Revisen que se llame exactamente `RAILWAY_TOKEN`. |
| `Service not found` | La variable `RAILWAY_SERVICE` debe coincidir con el nombre del servicio en Railway (`ecopunto-api`). |
| El build pasa pero el healthcheck falla | Revisen *Deploy Logs* en Railway: casi siempre es una variable de entorno mal escrita (el API dice cuál al arrancar). |
| `ECONNREFUSED` / `ENOTFOUND postgres.railway.internal` | Las variables `DB_*` deben ser referencias `${{Postgres.…}}` y el Postgres debe estar en el mismo proyecto y entorno. |
| El front muestra error de CORS | Falta la URL de Vercel en `CORS_ORIGINS` (paso 10). |
