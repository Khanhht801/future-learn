import { testimonials, youtubeUrl } from '../../data/public-pages';
import { PublicLayout } from '../../components/public/PublicLayout';
import { PageHero } from '../../components/public/PageHero';
import { SectionHeading } from '../../components/public/SectionHeading';
import { CTASection } from '../../components/public/CTASection';
import { StatisticsSection } from '../../components/landing/StatisticsSection';
import { TestimonialCard } from '../../components/landing/TestimonialCard';

const featuredStories = testimonials.slice(0, 3);

export function TestimonialsPage() {
  return (
    <PublicLayout currentPage="testimonials">
      <PageHero
        breadcrumbs={[{ label: 'Trang chủ', path: '' }, { label: 'Đánh giá học viên' }]}
        title="Cảm nhận của học viên"
        description="Những chia sẻ chân thực từ học viên ở nhiều độ tuổi sau quá trình học tập và rèn luyện cùng FutureLearn."
        primaryAction={{ label: 'Khám phá chương trình', path: 'programs/' }}
        secondaryAction={{ label: 'Đăng ký tư vấn', path: 'registration/' }}
      />

      <StatisticsSection />

      <section className="pub-section pub-section--cream" aria-labelledby="featured-stories-title">
        <div className="container-xl">
          <SectionHeading
            id="featured-stories-title"
            title="Câu chuyện học tập tiêu biểu"
            description="Học viên hình thành thói quen tự học mỗi ngày và tự tin hơn khi phát âm, giao tiếp tiếng Anh."
          />
          <div className="pub-grid pub-grid--3">
            {featuredStories.map(item => (
              <article key={item.id} className="pub-story-card">
                <TestimonialCard testimonial={item} />
                <a
                  href={youtubeUrl(item)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pub-video-link"
                >
                  <i className="fa-brands fa-youtube" aria-hidden="true" />
                  Xem video chia sẻ
                </a>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="pub-section" aria-labelledby="all-testimonials-title">
        <div className="container-xl">
          <SectionHeading
            id="all-testimonials-title"
            title="Tất cả đánh giá từ học viên"
            description="Lắng nghe trải nghiệm thực tế từ các bạn nhỏ, học sinh và người học trưởng thành."
          />
          <ul className="pub-testimonials-grid">
            {testimonials.map(item => (
              <li key={item.id} className="pub-story-card">
                <TestimonialCard testimonial={item} />
                <a
                  href={youtubeUrl(item)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pub-video-link"
                >
                  <i className="fa-brands fa-youtube" aria-hidden="true" />
                  Xem video chia sẻ
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <CTASection
        title="Muốn con yêu thích học tiếng Anh mỗi ngày?"
        description="Khám phá các chương trình đào tạo phù hợp với độ tuổi hoặc đăng ký tư vấn miễn phí ngay."
        primaryLabel="Tìm hiểu chương trình"
        primaryPath="programs/"
      />
    </PublicLayout>
  );
}
