import { publicHref } from '../../lib/public-routes';

export function EnrollButton() {
  return (
    <a href={publicHref('dashboard/')} className="capsule-btn capsule-btn--orange capsule-btn--animated" aria-label="Vào học ngay">
      <span className="capsule-btn__label">Vào học</span>
      <span className="capsule-btn__shine" aria-hidden="true" />
      <span className="capsule-btn__pulse" aria-hidden="true" />
    </a>
  );
}
