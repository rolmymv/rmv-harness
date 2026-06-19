// ES: Handler mínimo GET /health — esqueleto a extender por el proyecto.
// EN: Minimal GET /health handler — skeleton to be extended by the project.
export const handler = async () => ({
  statusCode: 200,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ status: 'ok' }),
});
