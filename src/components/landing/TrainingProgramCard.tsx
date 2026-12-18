import { WebsiteImage } from '../WebsiteImage';
import type { TrainingProgram } from '../../data/landing';
import { publicAsset, publicHref } from '../../lib/public-routes';

export function TrainingProgramCard({
  program,
  audienceTags,
  showLink = true,
}: {
  program: TrainingProgram;
  audienceTags?: string[];
  showLink?: boolean;
}) {
  const href = publicHref(`programs/${program.id}/`);
  return (
    <article className="training-program-card">
      <figure className="training-program-card__media">
        <WebsiteImage
          {...program.image}
          src={publicAsset(program.image.src)}
          className="training-program-card__image"
          loading="lazy"
          decoding="async"
        />
      </figure>
      <div className="training-program-card__body">
        <h3 className="training-program-card__title">
          {showLink ? <a href={href}>{program.title}</a> : program.title}
        </h3>
        <p className="training-program-card__description">{program.description}</p>
        {audienceTags && audienceTags.length > 0 && (
          <ul className="pub-tag-list" aria-label="Đối tượng phù hợp">
            {audienceTags.map(tag => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>
        )}
        {showLink && (
          <a href={href} className="pub-card-link">
            Xem chi tiết
            <i className="fa-solid fa-arrow-right" aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}
