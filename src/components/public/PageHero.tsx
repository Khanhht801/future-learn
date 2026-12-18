import { WebsiteImage } from '../WebsiteImage';
import { publicAsset, publicHref } from '../../lib/public-routes';
import { Breadcrumb, type BreadcrumbItem } from './Breadcrumb';

export function PageHero({
  breadcrumbs,
  title,
  description,
  primaryAction,
  secondaryAction,
  image,
}: {
  breadcrumbs: BreadcrumbItem[];
  title: string;
  description: string;
  primaryAction?: { label: string; path: string };
  secondaryAction?: { label: string; path: string };
  image?: { src: string; alt: string; width: number; height: number };
}) {
  return (
    <section className="pub-hero" aria-labelledby="page-hero-title">
      <div className="container-xl">
        <Breadcrumb items={breadcrumbs} />
        <div className={`pub-hero__grid${image ? ' has-media' : ''}`}>
          <div className="pub-hero__content">
            <h1 id="page-hero-title" className="pub-hero__title">{title}</h1>
            <p className="pub-hero__description">{description}</p>
            {(primaryAction || secondaryAction) && (
              <div className="pub-hero__actions">
                {primaryAction && (
                  <a href={publicHref(primaryAction.path)} className="capsule-btn capsule-btn--orange">
                    {primaryAction.label}
                  </a>
                )}
                {secondaryAction && (
                  <a href={publicHref(secondaryAction.path)} className="pub-btn-outline">
                    {secondaryAction.label}
                  </a>
                )}
              </div>
            )}
          </div>
          {image && (
            <figure className="pub-hero__media">
              <WebsiteImage
                src={publicAsset(image.src)}
                alt={image.alt}
                width={image.width}
                height={image.height}
                decoding="async"
              />
            </figure>
          )}
        </div>
      </div>
    </section>
  );
}
