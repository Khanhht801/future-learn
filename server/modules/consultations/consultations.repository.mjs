/** Accepts the shared pg.Pool or a transaction's pg.Client. Never creates a pool. */
export function createConsultationsRepository(database) {
  if (typeof database?.query !== 'function') throw new Error('Consultations requires a database connection.');

  return {
    async create(payload) {
      const { rows } = await database.query(
        `INSERT INTO public.consultation_requests
          (profile_id, full_name, phone_number, consultation_class, channel)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, status, created_at`,
        [null, payload.full_name, payload.phone_number, payload.consultation_class, payload.channel],
      );
      if (!rows[0]) throw new Error('Consultation insert returned no record.');
      return rows[0];
    },

    async list() {
      const { rows } = await database.query(`
        SELECT id, full_name, phone_number, consultation_class, channel, status, created_at
        FROM public.consultation_requests
        ORDER BY created_at DESC, id DESC
        LIMIT 50
      `);
      return rows;
    },
  };
}
