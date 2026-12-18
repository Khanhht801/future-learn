import { useState } from 'react';
import { teacherProfiles, type TeacherCategory } from '../../data/public-pages';
import { PublicLayout } from '../../components/public/PublicLayout';
import { PageHero } from '../../components/public/PageHero';
import { SectionHeading } from '../../components/public/SectionHeading';
import { CTASection } from '../../components/public/CTASection';
import { TeacherCard } from '../../components/landing/TeacherCard';

const qualityPillars = [
  {
    icon: 'fa-earth-europe',
    title: 'Chuyên gia đào tạo quốc tế',
    description: 'Các chuyên gia tiếng Anh đến từ Anh Quốc chú trọng phát âm chuẩn và ngữ điệu giao tiếp tự nhiên.',
  },
  {
    icon: 'fa-graduation-cap',
    title: 'Cố vấn giáo dục giàu kinh nghiệm',
    description: 'Đội ngũ cố vấn trong nước đồng hành xây dựng phương pháp học phù hợp với học sinh và người học Việt Nam.',
  },
  {
    icon: 'fa-comments',
    title: 'Chú trọng thực hành thực tế',
    description: 'Mỗi bài giảng hướng đến khả năng nghe – nói tự tin thay vì chỉ học thuộc lý thuyết rời rạc.',
  },
];

export function TeachersPage() {
  const [filter, setFilter] = useState<'all' | TeacherCategory>('all');

  const visibleTeachers =
    filter === 'all' ? teacherProfiles : teacherProfiles.filter(item => item.category === filter);

  return (
    <PublicLayout currentPage="teachers">
      <PageHero
        breadcrumbs={[{ label: 'Trang chủ', path: '' }, { label: 'Đội ngũ giáo viên' }]}
        title="Đội ngũ cố vấn & giáo viên"
        description="Gặp gỡ các chuyên gia trong nước và quốc tế đang trực tiếp xây dựng bài giảng và đồng hành cùng học viên FutureLearn."
        primaryAction={{ label: 'Đăng ký tư vấn học', path: 'registration/' }}
        secondaryAction={{ label: 'Xem chương trình đào tạo', path: 'programs/' }}
      />

      <section className="pub-section" aria-labelledby="teachers-list-title">
        <div className="container-xl">
          <SectionHeading
            id="teachers-list-title"
            title="Chuyên gia và cố vấn tại FutureLearn"
            description="Chọn từng hồ sơ để xem thông tin chi tiết và chương trình liên quan."
          />

          <div className="pub-filter-bar" role="group" aria-label="Phân loại đội ngũ">
            <button
              type="button"
              className={`pub-filter-chip${filter === 'all' ? ' is-active' : ''}`}
              aria-pressed={filter === 'all'}
              onClick={() => setFilter('all')}
            >
              Tất cả ({teacherProfiles.length})
            </button>
            <button
              type="button"
              className={`pub-filter-chip${filter === 'international' ? ' is-active' : ''}`}
              aria-pressed={filter === 'international'}
              onClick={() => setFilter('international')}
            >
              Chuyên gia quốc tế ({teacherProfiles.filter(t => t.category === 'international').length})
            </button>
            <button
              type="button"
              className={`pub-filter-chip${filter === 'advisor' ? ' is-active' : ''}`}
              aria-pressed={filter === 'advisor'}
              onClick={() => setFilter('advisor')}
            >
              Cố vấn đào tạo ({teacherProfiles.filter(t => t.category === 'advisor').length})
            </button>
          </div>

          <ul className="pub-teachers-grid">
            {visibleTeachers.map(profile => (
              <li key={profile.slug}>
                <TeacherCard teacher={profile.teacher} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="pub-section pub-section--cream" aria-labelledby="teachers-quality-title">
        <div className="container-xl">
          <SectionHeading
            id="teachers-quality-title"
            title="Chất lượng đội ngũ giảng dạy"
            description="Sự kết hợp giữa chuẩn phát âm quốc tế và thấu hiểu thói quen học tập của học viên Việt Nam."
          />
          <div className="pub-grid pub-grid--3">
            {qualityPillars.map(item => (
              <article key={item.title} className="pub-card">
                <span className="pub-card__icon" aria-hidden="true">
                  <i className={`fa-solid ${item.icon}`} />
                </span>
                <h3 className="pub-card__title">{item.title}</h3>
                <p className="pub-card__text">{item.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <CTASection
        title="Trải nghiệm phương pháp học cùng đội ngũ FutureLearn"
        description="Đăng ký tư vấn để được hướng dẫn chọn khóa học và lộ trình phù hợp nhất."
      />
    </PublicLayout>
  );
}
