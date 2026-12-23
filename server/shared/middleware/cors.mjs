const LOCAL_ORIGINS = [5173, 4173, 4175].flatMap(port => [
  `http://localhost:${port}`, `http://127.0.0.1:${port}`,
]);

export function getCorsOrigins(env = process.env) {
  if (env.API_CORS_ORIGIN?.trim()) {
    return env.API_CORS_ORIGIN.split(',').map(origin => origin.trim()).filter(Boolean);
  }
  return env.NODE_ENV === 'production' ? [] : LOCAL_ORIGINS;
}

export function createCorsMiddleware(origins) {
  const allowed = new Set(Array.isArray(origins) ? origins : origins.split(',').map(origin => origin.trim()));
  return (req, res, next) => {
    const origin = req.get('Origin');
    res.vary('Origin');
    if (origin && allowed.has(origin)) {
      res.set({
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      });
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  };
}
