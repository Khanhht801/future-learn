import { contactInfo, publicNavItems } from '../../data/public-pages';
import { publicHref } from '../../lib/public-routes';

export function SiteFooter() {
  return (
    <footer id="contact" className="site-footer" aria-labelledby="footer-title">
      <div className="site-footer__decor" aria-hidden="true">
        <span className="site-footer__word site-footer__word--hello">Hello!</span>
        <span className="site-footer__word site-footer__word--bonjour">Bonjour</span>
        <i className="fa-solid fa-comment-dots site-footer__bubble" />
        <i className="fa-solid fa-earth-asia site-footer__globe" />
      </div>
      <div className="container-xl site-footer__inner">
        <div className="site-footer__intro">
          <a href={publicHref('')} className="site-footer__brand" aria-label="FutureLearn — Trang chủ">
            Future<span>Learn</span>
          </a>
          <h2 id="footer-title" className="site-footer__title">
            Cùng nhau bắt đầu một cuộc trò chuyện nhé!
          </h2>
          <p className="site-footer__description">
            Bạn cần tư vấn lộ trình học hoặc muốn tìm hiểu thêm? Đội ngũ của
            chúng tôi luôn sẵn sàng lắng nghe.
          </p>
          <nav className="site-footer__links" aria-label="Điều hướng nhanh">
            {publicNavItems.map(item => (
              <a key={item.id} href={publicHref(item.path)}>{item.label}</a>
            ))}
          </nav>
        </div>
        <div className="site-footer__contact-block">
          <h3 className="site-footer__contact-title">Thông tin liên hệ</h3>
          <address className="site-footer__contact">
            <a className="site-footer__contact-item" href={contactInfo.hotlineHref}>
              <span className="site-footer__icon" aria-hidden="true">
                <i className="fa-solid fa-phone" />
              </span>
              <span>
                <small>Điện thoại</small>
                <strong>{contactInfo.hotlineDisplay}</strong>
              </span>
            </a>
            <a className="site-footer__contact-item" href={contactInfo.emailHref}>
              <span className="site-footer__icon" aria-hidden="true">
                <i className="fa-solid fa-envelope" />
              </span>
              <span>
                <small>Email</small>
                <strong>{contactInfo.email}</strong>
              </span>
            </a>
            <a className="site-footer__contact-item" href={contactInfo.mapUrl} target="_blank" rel="noopener noreferrer">
              <span className="site-footer__icon" aria-hidden="true">
                <i className="fa-solid fa-location-dot" />
              </span>
              <span>
                <small>Văn phòng</small>
                <strong>{contactInfo.address}</strong>
              </span>
            </a>
          </address>
        </div>
      </div>
      <div className="container-xl site-footer__bottom">
        <p>© 2026 FutureLearn. Học hôm nay, tự tin ngày mai.</p>
        <nav className="site-footer__socials" aria-label="Mạng xã hội">
          <a href={publicHref('contact/')} aria-label="Facebook">
            <i className="fa-brands fa-facebook-f" aria-hidden="true" />
          </a>
          <a href={publicHref('testimonials/')} aria-label="YouTube">
            <i className="fa-brands fa-youtube" aria-hidden="true" />
          </a>
          <a href={publicHref('contact/')} aria-label="TikTok">
            <i className="fa-brands fa-tiktok" aria-hidden="true" />
          </a>
        </nav>
      </div>
    </footer>
  );
}
