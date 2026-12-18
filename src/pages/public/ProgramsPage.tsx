import { useState } from 'react';
import { audiences, programDetails } from '../../data/public-pages';
import { PublicLayout } from '../../components/public/PublicLayout';
import { PageHero } from '../../components/public/PageHero';
import { SectionHeading } from '../../components/public/SectionHeading';
import { CTASection } from '../../components/public/CTASection';
import { TrainingProgramCard } from '../../components/landing/TrainingProgramCard';
import { AudiencesSection } from '../../components/landing/AudiencesSection';

const programBenefits = [
  {
    icon: 'fa-route',
    title: 'Lộ trình phân cấp rõ ràng',
    description: 'Chia nhỏ theo độ tuổi và mục tiêu để người học biết mỗi ngày cần học gì và dễ duy trì thói quen.',
  },
  {
    icon: 'fa-microphone-lines',
    title: 'Luyện nói cùng AI F-SPEAK',
    description: 'Nhận diện giọng nói và phản hồi trực tiếp từng từ, từng câu hội thoại để cải thiện phát âm mỗi ngày.',
  },
  {
    icon: 'fa-repeat',
    title: 'Phương pháp 3R–3E độc quyền',
    description: 'Kết hợp lặp lại chủ động, phản xạ tự nhiên và môi trường học tích cực giúp ghi nhớ lâu dài.',
  },
];

export function ProgramsPage() {
  const [selectedAudience, setSelectedAudience] = useState<string>('all');

  const filteredPrograms =
    selectedAudience === 'all'
      ? programDetails
      : programDetails.filter(item => item.audienceIds.includes(selectedAudience));

  return (
    <PublicLayout currentPage="programs">
      <PageHero
        breadcrumbs={[{ label: 'Trang chủ', path: '' }, { label: 'Chương trình đào tạo' }]}
        title="Chương trình đào tạo toàn diện"
        description="Ba nhóm chương trình trọng tâm giúp người học xây nền tảng vững chắc, tự tin giao tiếp và chinh phục chứng chỉ ngoại ngữ."
        primaryAction={{ label: 'Nhận tư vấn lộ trình', path: 'registration/' }}
        secondaryAction={{ label: 'Gặp đội ngũ giáo viên', path: 'teachers/' }}
      />

      <section className="pub-section" aria-labelledby="programs-catalog-title">
        <div className="container-xl">
          <SectionHeading
            id="programs-catalog-title"
            title="Chọn chương trình theo đối tượng học"
            description="Lọc nhanh theo độ tuổi hoặc nhóm người học để xem các chương trình phù hợp."
          />

          <div className="pub-filter-bar" role="group" aria-label="Lọc theo đối tượng học viên">
            <button
              type="button"
              className={`pub-filter-chip${selectedAudience === 'all' ? ' is-active' : ''}`}
              aria-pressed={selectedAudience === 'all'}
              onClick={() => setSelectedAudience('all')}
            >
              Tất cả ({programDetails.length})
            </button>
            {audiences.map(group => (
              <button
                key={group.id}
                type="button"
                className={`pub-filter-chip${selectedAudience === group.id ? ' is-active' : ''}`}
                aria-pressed={selectedAudience === group.id}
                onClick={() => setSelectedAudience(group.id)}
              >
                {group.title}
              </button>
            ))}
          </div>

          <ul className="training-programs__grid pub-programs-grid">
            {filteredPrograms.map(item => (
              <li key={item.slug} className="training-programs__item">
                <TrainingProgramCard program={item.program} audienceTags={item.audienceTags} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="pub-section pub-section--cream" aria-labelledby="programs-benefits-title">
        <div className="container-xl">
          <SectionHeading
            id="programs-benefits-title"
            title="Phương pháp và lợi ích khi tham gia"
            description="Mỗi chương trình đều kết hợp kiến thức nền tảng với thực hành phản xạ thực tế."
          />
          <div className="pub-grid pub-grid--3">
            {programBenefits.map(benefit => (
              <article key={benefit.title} className="pub-card">
                <span className="pub-card__icon" aria-hidden="true">
                  <i className={`fa-solid ${benefit.icon}`} />
                </span>
                <h3 className="pub-card__title">{benefit.title}</h3>
                <p className="pub-card__text">{benefit.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <AudiencesSection />

      <CTASection
        title="Chưa chắc nên bắt đầu từ chương trình nào?"
        description="Để lại thông tin để đội ngũ FutureLearn tư vấn lộ trình phù hợp với độ tuổi và mục tiêu học tập."
      />
    </PublicLayout>
  );
}
