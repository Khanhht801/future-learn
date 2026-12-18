import { publicHref } from '../../lib/public-routes';
import { EnrollButton } from '../landing/EnrollButton';

export function CTASection({
  title = 'Sẵn sàng bắt đầu hành trình cùng FutureLearn?',
  description = 'Đăng ký nhận tư vấn lộ trình học phù hợp hoặc vào góc học tập để trải nghiệm ngay hôm nay.',
  primaryLabel = 'Đăng ký tư vấn ngay',
  primaryPath = 'registration/',
  showEnroll = true,
}: {
  title?: string;
  description?: string;
  primaryLabel?: string;
  primaryPath?: string;
  showEnroll?: boolean;
}) {
  return (
    <section className="pub-cta" aria-labelledby="pub-cta-title">
      <div className="container-xl">
        <div className="pub-cta__card">
          <div className="pub-cta__copy">
            <h2 id="pub-cta-title" className="pub-cta__title">{title}</h2>
            <p className="pub-cta__description">{description}</p>
          </div>
          <div className="pub-cta__actions">
            <a href={publicHref(primaryPath)} className="pub-btn-white">
              {primaryLabel}
              <i className="fa-solid fa-arrow-right" aria-hidden="true" />
            </a>
            {showEnroll && <EnrollButton />}
          </div>
        </div>
      </div>
    </section>
  );
}
