export function createConsultationsController(service) {
  return {
    async submit(req, res) {
      const created = await service.submit(res.locals.consultation);
      res.status(201).json({
        ok: true,
        ...created,
        message: 'Cảm ơn bố mẹ! Yêu cầu tư vấn đã được ghi nhận, FutureLearn sẽ liên hệ sớm nhất.',
      });
    },

    async list(req, res) {
      const consultations = await service.list();
      res.status(200).json({
        ok: true,
        data: consultations,
        count: consultations.length,
      });
    },
  };
}
