# AGENTS.md

Instrucciones para asistentes de código (Copilot, Codex, Claude...) que trabajen en este repo.
Lean primero **[ARCHITECTURE.md](./ARCHITECTURE.md)**: ahí están las reglas del proyecto.

## Reglas rápidas

- NestJS 12, **ESM**: imports relativos terminan en `.js`; no existe `__dirname` (usar `import.meta.dirname`).
- Tests con **Vitest**: mocks con `vi.fn()`, no `jest.fn()`.
- Relaciones TypeORM tipadas con `Relation<T>` (si no, rompe por imports circulares en ESM).
- No cambiar entidades, firmas de servicios compartidos ni rutas del contrato (ARCHITECTURE §5 y §9) sin que el equipo lo pida.
- Controllers sin lógica; la lógica va en services. Todo endpoint con `@ApiOperation` y DTO validado.
- Mensajes de error en español. Respuestas paginadas con `Paginated<T>`.
- Gestor de paquetes: **pnpm**.

## NestJS 12

Docs indexadas en https://docs.nestjs.com/llms.txt (una página markdown por capítulo). Antes de agregar una librería, revisen si Nest tiene paquete oficial (`@nestjs/config`, `@nestjs/typeorm`, `@nestjs/swagger`, `@nestjs/throttler`, `@nestjs/schedule`...).
