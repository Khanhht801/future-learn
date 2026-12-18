import { publicHref } from '../../lib/public-routes';

export interface BreadcrumbItem {
  label: string;
  path?: string;
}

export function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav className="pub-breadcrumb" aria-label="Đường dẫn trang">
      <ol className="pub-breadcrumb__list">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="pub-breadcrumb__item">
              {isLast || item.path === undefined ? (
                <span aria-current="page">{item.label}</span>
              ) : (
                <a href={publicHref(item.path)}>{item.label}</a>
              )}
              {!isLast && <i className="fa-solid fa-chevron-right pub-breadcrumb__sep" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
