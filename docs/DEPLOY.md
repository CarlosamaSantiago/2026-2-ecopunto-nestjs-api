# Despliegue (Render) y pipeline CI/CD

👤 Santiago · Criterio "Despliegue 15%": servicio en la nube + pipeline que prueba y despliega solo.

## Cómo funciona

```mermaid
flowchart LR
  PR[PR a main] --> CI[CI: lint · typecheck · unit+cobertura · e2e con Postgres · build]
  CI -->|merge / push a main| DEP[job deploy]
  DEP -->|curl deploy hook| R[Render: build + start]
  R --> H[GET /api/health = up]
```

- `render.yaml` (blueprint) crea **2 recursos gratis**: el Web Service `ecopunto-api` y la BD `ecopunto-db`, con todas las variables de entorno.
- `autoDeploy: false`: Render **no** despliega solo; lo hace el job `deploy` del CI **después** de que pasen todas las pruebas.

## Pasos (una sola vez, ~10 min)

1. Entrar a https://dashboard.render.com con GitHub.
2. **New → Blueprint** → elegir el repo `2026-2-ecopunto-nestjs-api` → **Apply**. Render lee `render.yaml` y crea el API y la BD.
3. Cuando termine el primer build, abrir `https://<tu-servicio>.onrender.com/api/health` → `{"status":"ok","database":"up"}`.
4. Sembrar datos: `POST https://<tu-servicio>.onrender.com/api/seed` (Postman o Swagger en `/api/docs`).
   Luego, en Render → Environment, cambiar `SEED_ENABLED` a `false`.
5. En Render → Environment, poner `CORS_ORIGINS` = URL del front en Vercel (ej. `https://ecopunto-web.vercel.app`).
6. Deploy hook: Render → Settings → **Deploy Hook** → copiar la URL.
7. En GitHub → repo → Settings → Secrets and variables → Actions:
   - **Secret** `RENDER_DEPLOY_HOOK_URL` = la URL del paso 6.
   - **Variable** `API_URL` = `https://<tu-servicio>.onrender.com` (para el chequeo de salud post-deploy).
8. GitHub → Settings → Branches → regla para `main`: *Require a pull request* + *Require status checks to pass* (`test`).

Listo: cada merge a `main` → pruebas → despliegue → verificación de `/api/health`.

## Notas

- Plan gratis: el servicio se duerme tras 15 min sin tráfico (la primera petición tarda ~50 s). Antes de sustentar, abran `/api/health`.
- La BD gratis de Render dura 30 días: suficiente para el semestre.
- `JWT_SECRET` lo genera Render (aleatorio). Si lo cambian, todos deben volver a iniciar sesión.
