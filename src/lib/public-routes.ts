/**
 * Path helpers for the multi-page public website.
 * Each public HTML entry sets <html data-root="./" | "../" | "../../"> so links
 * and assets resolve identically in dev, preview, and static hosting.
 */
export type PublicPageId =
  | 'home'
  | 'about'
  | 'programs'
  | 'teachers'
  | 'registration'
  | 'testimonials'
  | 'contact';

export function getPublicRoot(): string {
  if (typeof document !== 'undefined') {
    const root = document.documentElement.dataset.root;
    if (root) return root;
  }
  return './';
}

export function publicHref(path = ''): string {
  const root = getPublicRoot();
  const clean = path.replace(/^\/+/, '');
  return `${root}${clean}`;
}

export function publicAsset(path: string): string {
  if (/^(?:https?:|data:|mailto:|tel:|#)/i.test(path)) return path;
  const root = getPublicRoot();
  const clean = path.replace(/^\.\//, '').replace(/^\/+/, '');
  return `${root}${clean}`;
}
