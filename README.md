# beacon-frontend

Dashboard web de **Beacon**.

| | |
|---|---|
| Framework | Next.js (React) |
| Cliente GraphQL | Apollo Client |
| Backend | `beacon-backend` (GraphQL, incluye subscriptions por WebSocket) |

## Pantallas previstas

- Dashboard: incidentes activos por severidad y quién está de turno.
- Detalle de incidente: timeline en vivo, alertas asociadas, acciones.
- On-call: turnos y políticas de escalamiento.
- Postmortems y aprobación de runbooks (fases 4 y 5).

## Cómo ejecutar

```bash
npm install
npm run dev
```

Necesita el backend GraphQL en `NEXT_PUBLIC_GRAPHQL_URL` (por defecto local: `http://localhost:3001/graphql`). Copia `.env.example` a `.env.local` para cambiarla. En Kubernetes se usa `/graphql` para compartir el host del Ingress.

## Pantallas (Fase 1)

- `/`: lista de incidentes con filtros, formulario de creación y actualización en vivo.
- `/incidents/[id]`: detalle, timeline, alertas asociadas y acciones (reconocer y resolver), actualizado en vivo.

Las subscriptions usan WebSocket `graphql-ws`; si se pierde la conexión, Apollo se reconecta con espera creciente y conserva una consulta de respaldo cada 60 segundos hasta recuperar el canal. El estado se muestra en la cabecera. `GET /api/health` responde 200 para los probes del cluster.

## Estado

Fase 3: lista y detalle con subscriptions, reconexión y endpoint de salud. Pendiente: postmortems y aprobaciones.
