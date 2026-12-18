import { contactInfo } from '../../data/public-pages';
import { publicAsset } from '../../lib/public-routes';
import { WebsiteImage } from '../../components/WebsiteImage';
import { PublicLayout } from '../../components/public/PublicLayout';
import { PageHero } from '../../components/public/PageHero';
import { ConsultationForm } from '../../components/landing/ConsultationForm';

const consultationSteps = [
  {
    number: '1',
    title: 'Gửi thông tin đăng ký',
    description: 'Bố mẹ điền họ tên, số điện thoại, lớp học và chương trình quan tâm trong chưa đầy 1 phút.',
  },
  {
    number: '2',
    title: 'Tư vấn lộ trình phù hợp',
    description: 'Đội ngũ FutureLearn liên hệ trao đổi mục tiêu học tập và gợi ý chương trình đúng độ tuổi.',
  },
  {
    number: '3',
    title: 'Bắt đầu hành trình học tập',
    description: 'Học viên trải nghiệm bài học sinh động và phụ huynh dễ dàng theo dõi tiến độ mỗi ngày.',
  },
];

export function RegistrationPage() {
  return (
    <PublicLayout currentPage="registration">
      <PageHero
        breadcrumbs={[{ label: 'Trang chủ', path: '' }, { label: 'Đăng ký tư vấn' }]}
        title="Đăng ký nhận tư vấn khóa học"
        description="Để lại thông tin để đội ngũ FutureLearn hỗ trợ chọn đúng lộ trình học tiếng Anh phù hợp với độ tuổi và mục tiêu."
      />

      <section className="pub-section" aria-labelledby="registration-form-title">
        <div className="container-xl">
          <div className="pub-reg-layout">
            <div className="pub-reg-info">
              <figure className="pub-reg-media">
                <WebsiteImage
                  src={publicAsset('public-home/images/programs/pronunciation-speaking.webp')}
                  alt="Học viên trải nghiệm chương trình học tiếng Anh cùng FutureLearn"
                  width={960}
                  height={663}
                  decoding="async"
                />
              </figure>

              <h2 className="pub-subheading">Quy trình tư vấn tại FutureLearn</h2>
              <ol className="pub-steps-list">
                {consultationSteps.map(step => (
                  <li key={step.number}>
                    <span className="pub-steps-list__num" aria-hidden="true">{step.number}</span>
                    <div>
                      <h3>{step.title}</h3>
                      <p>{step.description}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="pub-info-box">
                <i className="fa-solid fa-phone-volume" aria-hidden="true" />
                <div>
                  <strong>Cần hỗ trợ nhanh?</strong>
                  <p>
                    Gọi trực tiếp hotline <a href={contactInfo.hotlineHref}>{contactInfo.hotlineDisplay}</a> hoặc gửi email về{' '}
                    <a href={contactInfo.emailHref}>{contactInfo.email}</a>.
                  </p>
                </div>
              </div>
            </div>

            <div className="pub-reg-form-card">
              <h2 id="registration-form-title" className="pub-reg-form-card__title">
                Thông tin đăng ký tư vấn
              </h2>
              <p className="pub-reg-form-card__desc">
                Vui lòng nhập đầy đủ thông tin để FutureLearn hỗ trợ nhanh và chính xác nhất.
              </p>
              <ConsultationForm extended surface="light" submitLabel="Gửi đăng ký tư vấn" />
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
