import { WebsiteImage } from '../WebsiteImage';
import type { Teacher } from '../../data/landing';
import { publicAsset, publicHref } from '../../lib/public-routes';

export function TeacherCard({
  teacher,
  showLink = true,
}: {
  teacher: Teacher;
  showLink?: boolean;
}) {
  const href = publicHref(`teachers/${teacher.id}/`);
  return (
    <article className="teacher-card">
      <figure className="teacher-card__portrait">
        <WebsiteImage
          {...teacher.image}
          src={publicAsset(teacher.image.src)}
          className={`teacher-card__image${teacher.portrait ? ' teacher-card__image--portrait' : ''}`}
          loading="lazy"
          decoding="async"
        />
      </figure>
      <div className="teacher-card__body">
        <h3 className="teacher-card__name">
          {showLink ? <a href={href}>{teacher.name}</a> : teacher.name}
        </h3>
        <hr className="teacher-card__divider" />
        <p className="teacher-card__role">{teacher.description}</p>
        {showLink && (
          <a href={href} className="pub-card-link pub-card-link--center">
            Xem hồ sơ
            <i className="fa-solid fa-arrow-right" aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}
