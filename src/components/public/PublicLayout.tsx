import type { ReactNode } from 'react';
import type { PublicPageId } from '../../lib/public-routes';
import { SiteHeader } from '../landing/SiteHeader';
import { SiteFooter } from '../landing/SiteFooter';

export function PublicLayout({
  currentPage,
  children,
}: {
  currentPage: PublicPageId;
  children: ReactNode;
}) {
  return (
    <>
      <SiteHeader currentPage={currentPage} />
      <main id="main-content" className="pub-main">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
