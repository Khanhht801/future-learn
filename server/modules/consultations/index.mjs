import { createConsultationsService } from './consultations.service.mjs';
import { createConsultationsController } from './consultations.controller.mjs';
import { createConsultationsRoutes } from './consultations.routes.mjs';

export { createConsultationsRepository } from './consultations.repository.mjs';

export function createConsultationsModule({ repository, limiter, security }) {
  const service = createConsultationsService(repository);
  const controller = createConsultationsController(service);
  return createConsultationsRoutes({
    controller,
    limiter,
    security,
  });
}
