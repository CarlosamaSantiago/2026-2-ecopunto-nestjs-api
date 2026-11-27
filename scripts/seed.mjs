// Llama a POST /api/seed de la API que está corriendo (pnpm start:dev).
// Uso: pnpm seed
const port = process.env.PORT ?? 4000;
const url = `http://localhost:${port}/api/seed`;

try {
  const res = await fetch(url, { method: 'POST' });
  console.log(res.status, JSON.stringify(await res.json(), null, 2));
} catch (e) {
  console.error(`❌ No pude llamar ${url}. ¿Está corriendo la API? (pnpm start:dev)`);
  console.error(e.message);
  process.exit(1);
}
