export function createConsultationsService(repository) {
  if (typeof repository?.create !== 'function') throw new Error('Consultations requires a repository.');

  return {
    async submit(data) {
      // Public intake can create a new request, but cannot assign accounts or status.
      const created = await repository.create({
        full_name: data.full_name,
        phone_number: data.phone_number,
        consultation_class: data.consultation_class,
        channel: data.channel,
      });
      return { id: created.id, status: created.status, created_at: created.created_at };
    },

    async list() {
      return repository.list();
    },
  };
}
