import { PublicLayout } from '../../components/public/PublicLayout';
import { PageHero } from '../../components/public/PageHero';
import { SectionHeading } from '../../components/public/SectionHeading';
import { CTASection } from '../../components/public/CTASection';
import { AboutSection } from '../../components/landing/AboutSection';
import { StatisticsSection } from '../../components/landing/StatisticsSection';
import { WhyChooseSection } from '../../components/landing/WhyChooseSection';

const corePillars = [
  {
    icon: 'fa-compass',
    title: 'Tầm nhìn',
    description:
      'Nâng tầm tri thức Việt, hướng tới mục tiêu đồng hành cùng 50 triệu người Việt giao tiếp thành thạo tiếng Anh.',
  },
  {
    icon: 'fa-bullseye',
    title: 'Sứ mệnh',
    description:
      'Xây dựng môi trường học tiếng Anh hiện đại, thân thiện và thực tế, giúp người học phát triển đồng đều 4 kỹ năng nghe, nói, đọc, viết.',
  },
  {
    icon: 'fa-heart',
    title: 'Giá trị cốt lõi',
    description:
      'Lấy người học làm trung tâm, kết hợp kiến thức nền tảng vững chắc với thực hành thường xuyên và sự đồng hành của phụ huynh.',
  },
];

const milestones = [
  {
    year: '12/09/2015',
    title: 'Thành lập FutureLearn tại Lạng Sơn',
    description:
      'Khởi đầu hành trình đào tạo tiếng Anh với định hướng xây dựng môi trường học thân thiện, thực tế cho học viên.',
  },
  {
    year: 'Phương pháp 3R–3E',
    title: 'Chuẩn hóa phương pháp giảng dạy và ứng dụng AI',
    description:
      'Kết hợp phương pháp lặp lại – phản xạ 3R–3E cùng công nghệ luyện nói, sửa phát âm F-SPEAK giúp ghi nhớ sâu.',
  },
  {
    year: 'Hệ sinh thái toàn diện',
    title: 'Mở rộng lộ trình cho mọi lứa tuổi',
    description:
      'Phát triển ba nhóm chương trình trọng tâm từ sách giáo khoa phổ thông, phát âm – giao tiếp đến chứng chỉ quốc tế.',
  },
];

export function AboutPage() {
  return (
    <PublicLayout currentPage="about">
      <PageHero
        breadcrumbs={[{ label: 'Trang chủ', path: '' }, { label: 'Giới thiệu' }]}
        title="Về FutureLearn"
        description="Hành trình xây dựng môi trường học tiếng Anh hiện đại, thân thiện và thực tế cho học sinh, sinh viên và người đi làm."
        primaryAction={{ label: 'Khám phá chương trình', path: 'programs/' }}
        secondaryAction={{ label: 'Đăng ký tư vấn', path: 'registration/' }}
      />

      <AboutSection />

      <section className="pub-section pub-section--cream" aria-labelledby="about-pillars-title">
        <div className="container-xl">
          <SectionHeading
            id="about-pillars-title"
            title="Tầm nhìn, sứ mệnh và giá trị cốt lõi"
            description="Định hướng phát triển bền vững mà FutureLearn theo đuổi từ ngày đầu thành lập."
          />
          <div className="pub-grid pub-grid--3">
            {corePillars.map(pillar => (
              <article key={pillar.title} className="pub-card">
                <span className="pub-card__icon" aria-hidden="true">
                  <i className={`fa-solid ${pillar.icon}`} />
                </span>
                <h3 className="pub-card__title">{pillar.title}</h3>
                <p className="pub-card__text">{pillar.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="pub-section" aria-labelledby="about-milestones-title">
        <div className="container-xl">
          <SectionHeading
            id="about-milestones-title"
            title="Dấu mốc phát triển"
            description="Những chặng đường định hình phương pháp và hệ sinh thái học tập tại FutureLearn."
          />
          <ol className="pub-timeline">
            {milestones.map(item => (
              <li key={item.title} className="pub-timeline__item">
                <span className="pub-timeline__badge">{item.year}</span>
                <div className="pub-timeline__body">
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <StatisticsSection />
      <WhyChooseSection />

      <CTASection
        title="Muốn tìm hiểu lộ trình học phù hợp cho con?"
        description="Đội ngũ tư vấn của FutureLearn luôn sẵn sàng lắng nghe và gợi ý chương trình phù hợp nhất."
      />
    </PublicLayout>
  );
}
