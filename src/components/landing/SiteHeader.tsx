import { WebsiteImage } from '../WebsiteImage';
import { useEffect, useRef, useState } from 'react';
import { publicNavItems } from '../../data/public-pages';
import { publicAsset, publicHref, type PublicPageId } from '../../lib/public-routes';
import { useActiveSection } from '../../hooks/useActiveSection';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { EnrollButton } from './EnrollButton';
import { AuthDialog } from './AuthDialog';
import { supabase } from '../../supabase';
import type { Session } from '@supabase/supabase-js';

function mapHomeSectionToNav(section: string): PublicPageId {
  if (section === 'training-programs') return 'programs';
  if (section === 'about' || section === 'testimonials' || section === 'contact') return section;
  return 'home';
}

export function SiteHeader({ currentPage = 'home' }: { currentPage?: PublicPageId }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(() => new URLSearchParams(window.location.search).get('login') === '1');
  const [accountOpen, setAccountOpen] = useState<'desktop' | 'mobile' | null>(null);
  const [signOutError, setSignOutError] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const desktop = useMediaQuery('(min-width: 1200px)');
  const activeSection = useActiveSection();
  const activeNavId: PublicPageId = currentPage === 'home' ? mapHomeSectionToNav(activeSection) : currentPage;
  const fullName = session?.user.user_metadata?.full_name;
  const accountName = (typeof fullName === 'string' && fullName.trim()) || session?.user.email || 'Tài khoản';

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (!next) setAccountOpen(null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const accountControl = (mobile = false) => session ? (
    <div className="site-header__account-wrap">
      <button type="button" className="site-header__account" aria-label="Mở tài khoản" aria-expanded={accountOpen === (mobile ? 'mobile' : 'desktop')} onClick={() => { setSignOutError(false); setAccountOpen(open => open === (mobile ? 'mobile' : 'desktop') ? null : (mobile ? 'mobile' : 'desktop')); }}>
        <span className="site-header__account-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4.5 21v-1a7.5 7.5 0 0 1 15 0v1" /></svg></span>
      </button>
      {accountOpen === (mobile ? 'mobile' : 'desktop') && (
        <div className="account-menu" aria-label="Tài khoản">
          <div className="account-menu__identity"><strong>{accountName}</strong>{session.user.email && <span>{session.user.email}</span>}</div>
          <a href={publicHref('dashboard/')}>Góc học tập</a>
          <button type="button" onClick={async () => {
            try {
              const result = await supabase!.auth.signOut();
              if (result.error) setSignOutError(true);
              else setAccountOpen(null);
            } catch { setSignOutError(true); }
          }}>Đăng xuất</button>
          {signOutError && <p role="status">Không thể đăng xuất. Vui lòng thử lại.</p>}
        </div>
      )}
    </div>
  ) : (
    <button type="button" className="site-header__auth" onClick={() => { setMenuOpen(false); setAuthOpen(true); }}>{mobile ? 'Đăng nhập / Đăng ký' : 'Đăng nhập'}</button>
  );

  useEffect(() => {
    if (!accountOpen) return;
    const closeOutside = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('.site-header__account-wrap')) setAccountOpen(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountOpen(null);
        headerRef.current?.querySelector<HTMLButtonElement>(accountOpen === 'mobile' ? '#mobile-menu .site-header__account' : '.site-header__cta .site-header__account')?.focus();
      }
    };
    document.addEventListener('click', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => { document.removeEventListener('click', closeOutside); document.removeEventListener('keydown', closeOnEscape); };
  }, [accountOpen]);

  useEffect(() => {
    const updateScroll = () => setScrolled(window.scrollY > 8);
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateScroll);
  }, []);

  useEffect(() => {
    if (desktop) setMenuOpen(false);
  }, [desktop]);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOutside = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || !headerRef.current?.contains(target)
        || !target.closest('.site-header__hamburger, #mobile-menu')) {
        setMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !accountOpen) {
        setMenuOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('click', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('click', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [menuOpen, accountOpen]);

  return (
    <header ref={headerRef} className={`site-header${scrolled ? ' is-scrolled' : ''}`} id="site-header">
      <div className="container-xl site-header__inner">
        <a href={publicHref('')} className="site-header__logo" aria-label="FutureLearn — Trang chủ">
          <WebsiteImage src={publicAsset('logo.png')} alt="FutureLearn — Nâng tầm tri thức Việt" className="site-header__logo-img" width={160} height={44} />
        </a>
        <nav className="site-header__nav" aria-label="Điều hướng chính">
          <ul className="site-header__menu" role="menubar">
            {publicNavItems.map(link => {
              const isActive = activeNavId === link.id;
              return (
                <li key={link.id} role="none" className={`site-header__item${isActive ? ' is-active' : ''}`}>
                  <a
                    role="menuitem"
                    href={publicHref(link.path)}
                    aria-current={currentPage === link.id ? 'page' : undefined}
                    className="site-header__link"
                  >
                    {link.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="site-header__cta">{accountControl()}<EnrollButton /></div>
        <button ref={buttonRef} className="site-header__hamburger" type="button" aria-label="Mở menu" aria-expanded={menuOpen} aria-controls="mobile-menu" onClick={() => setMenuOpen(open => !open)}>
          <span className="site-header__hamburger-bar" />
          <span className="site-header__hamburger-bar" />
          <span className="site-header__hamburger-bar" />
        </button>
      </div>
      <div className="site-header__drawer" id="mobile-menu" hidden={!menuOpen}>
        <ul className="site-header__drawer-list">
          {publicNavItems.map(link => (
            <li key={link.id}>
              <a
                href={publicHref(link.path)}
                aria-current={currentPage === link.id ? 'page' : undefined}
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="site-header__drawer-cta">{accountControl(true)}<EnrollButton /></div>
      </div>
      {authOpen && (
        <AuthDialog
          onClose={() => setAuthOpen(false)}
          onSignIn={() => window.location.assign(new URL(publicHref('dashboard/'), document.baseURI).href)}
        />
      )}
    </header>
  );
}
