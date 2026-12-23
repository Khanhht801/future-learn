import { Router, json } from 'express';
import { validateConsultationPayload } from './consultations.validator.mjs';

export function createConsultationsRoutes({ controller, limiter, security }) {
  const router = Router({ caseSensitive: true });
  // Temporary policy: any authenticated user may read; manager allowlist is suspended.
  router.get('/', security.authenticate, controller.list);
  router.post('/', (req, res, next) => {
    const limit = limiter.check(req.ip || req.socket.remoteAddress || 'unknown');
    if (!limit.allowed) {
      return res.set('Retry-After', String(limit.retryAfterSec)).status(429).json({
        ok: false,
        message: 'Bạn vừa gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.',
      });
    }
    if (!req.is('application/json')) {
      return res.status(415).json({ ok: false, message: 'Vui lòng gửi dữ liệu dạng application/json.' });
    }
    next();
  }, json({ limit: '16kb', strict: false, inflate: false }), (req, res, next) => {
    const validation = validateConsultationPayload(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        ok: false,
        message: 'Vui lòng kiểm tra lại các thông tin còn thiếu.',
        errors: validation.errors,
      });
    }
    res.locals.consultation = validation.data;
    next();
  }, controller.submit);

  return router;
}
