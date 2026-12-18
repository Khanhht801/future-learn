import { contactInfo } from '../../data/public-pages';
import { PublicLayout } from '../../components/public/PublicLayout';
import { PageHero } from '../../components/public/PageHero';
import { SectionHeading } from '../../components/public/SectionHeading';
import { FaqAccordion } from '../../components/public/FaqAccordion';
import { ConsultationForm } from '../../components/landing/ConsultationForm';

const contactFaqs = [
  {
    question: 'Làm thế nào để được tư vấn chọn chương trình phù hợp?',
    answer: 'Bạn có thể điền biểu mẫu liên hệ ngay trên trang này hoặc gọi trực tiếp hotline 1900 1234 để đội ngũ FutureLearn hỗ trợ.',
  },
  {
    question: 'FutureLearn có chương trình cho học sinh từ lớp 1 đến lớp 12 không?',
    answer: 'Có. FutureLearn cung cấp chương trình bám sát sách giáo khoa Bộ GD&ĐT lớp 1–12, chương trình Phát âm & Giao tiếp và luyện thi chứng chỉ Cambridge, IOE, IELTS, TOEIC.',
  },
  {
    question: 'Tôi có thể trải nghiệm góc học tập online bằng cách nào?',
    answer: 'Bạn chỉ cần bấm nút “Vào học” ở góc phải thanh điều hướng, đăng nhập hoặc tạo tài khoản mới để bắt đầu học ngay.',
  },
];

export function ContactPage() {
  return (
    <PublicLayout currentPage="contact">
      <PageHero
        breadcrumbs={[{ label: 'Trang chủ', path: '' }, { label: 'Liên hệ' }]}
        title="Liên hệ FutureLearn"
        description="Bạn cần tư vấn lộ trình học hoặc hỗ trợ thông tin chương trình? Đội ngũ FutureLearn luôn sẵn sàng lắng nghe."
      />

      <section className="pub-section" aria-labelledby="contact-channels-title">
        <div className="container-xl">
          <SectionHeading
            id="contact-channels-title"
            title="Thông tin liên hệ chính thức"
            description="Kết nối với FutureLearn qua điện thoại, email hoặc trực tiếp tại văn phòng."
          />

          <div className="pub-grid pub-grid--3">
            <a className="pub-contact-card" href={contactInfo.hotlineHref}>
              <span className="pub-card__icon" aria-hidden="true">
                <i className="fa-solid fa-phone" />
              </span>
              <h3>Hotline tư vấn</h3>
              <strong>{contactInfo.hotlineDisplay}</strong>
              <p>Hỗ trợ giải đáp thông tin chương trình và đăng ký học.</p>
            </a>

            <a className="pub-contact-card" href={contactInfo.emailHref}>
              <span className="pub-card__icon" aria-hidden="true">
                <i className="fa-solid fa-envelope" />
              </span>
              <h3>Email</h3>
              <strong>{contactInfo.email}</strong>
              <p>Gửi câu hỏi chi tiết về lộ trình học hoặc hợp tác giáo dục.</p>
            </a>

            <a
              className="pub-contact-card"
              href={contactInfo.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="pub-card__icon" aria-hidden="true">
                <i className="fa-solid fa-location-dot" />
              </span>
              <h3>Văn phòng</h3>
              <strong>{contactInfo.address}</strong>
              <p>Thành lập ngày {contactInfo.foundedDate} tại {contactInfo.foundedPlace}.</p>
            </a>
          </div>
        </div>
      </section>

      <section className="pub-section pub-section--cream" aria-labelledby="contact-form-title">
        <div className="container-xl">
          <div className="pub-reg-layout">
            <div className="pub-contact-panel">
              <h2 className="pub-subheading">Gửi lời nhắn cho FutureLearn</h2>
              <p className="pub-lead-text">
                Nếu bạn muốn nhận tư vấn lộ trình học cho con, học sinh hoặc bản thân, hãy điền biểu mẫu bên cạnh để đội ngũ liên hệ hỗ trợ.
              </p>

              <div className="pub-social-block">
                <h3 className="pub-mini-title">Kênh thông tin chính thức</h3>
                <div className="pub-social-links">
                  <a href={contactInfo.hotlineHref} aria-label="Gọi hotline">
                    <i className="fa-solid fa-phone" aria-hidden="true" />
                    <span>{contactInfo.hotlineDisplay}</span>
                  </a>
                  <a href={contactInfo.emailHref} aria-label="Gửi email">
                    <i className="fa-solid fa-envelope" aria-hidden="true" />
                    <span>{contactInfo.email}</span>
                  </a>
                  <a href={contactInfo.mapUrl} target="_blank" rel="noopener noreferrer" aria-label="Xem vị trí trên Google Maps">
                    <i className="fa-solid fa-map-location-dot" aria-hidden="true" />
                    <span>Mở bản đồ Lạng Sơn</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="pub-reg-form-card">
              <h2 id="contact-form-title" className="pub-reg-form-card__title">
                Biểu mẫu liên hệ &amp; tư vấn
              </h2>
              <p className="pub-reg-form-card__desc">
                Thông tin sẽ được gửi trực tiếp tới hệ thống tiếp nhận tư vấn của FutureLearn.
              </p>
              <ConsultationForm extended surface="light" submitLabel="Gửi yêu cầu liên hệ" />
            </div>
          </div>
        </div>
      </section>

      <section className="pub-section" aria-labelledby="contact-faq-title">
        <div className="container-xl pub-narrow">
          <SectionHeading
            id="contact-faq-title"
            title="Câu hỏi thường gặp"
            description="Một số câu hỏi phổ biến khi phụ huynh và học viên liên hệ FutureLearn."
          />
          <FaqAccordion items={contactFaqs} />
        </div>
      </section>
    </PublicLayout>
  );
}
