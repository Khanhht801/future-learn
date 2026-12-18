import {
  getTeacherBySlug,
  programDetails,
  teacherProfiles,
} from '../../data/public-pages';
import { publicAsset, publicHref } from '../../lib/public-routes';
import { WebsiteImage } from '../../components/WebsiteImage';
import { PublicLayout } from '../../components/public/PublicLayout';
import { Breadcrumb } from '../../components/public/Breadcrumb';
import { SectionHeading } from '../../components/public/SectionHeading';
import { CTASection } from '../../components/public/CTASection';
import { TrainingProgramCard } from '../../components/landing/TrainingProgramCard';
import { TeacherCard } from '../../components/landing/TeacherCard';

export function TeacherDetailPage({ slug }: { slug: string }) {
  const profile = getTeacherBySlug(slug);
  const { teacher } = profile;
  const relatedPrograms = programDetails.filter(p => profile.programSlugs.includes(p.slug));
  const otherTeachers = teacherProfiles.filter(t => t.slug !== profile.slug).slice(0, 4);

  return (
    <PublicLayout currentPage="teachers">
      <section className="pub-hero pub-hero--profile" aria-labelledby="teacher-detail-title">
        <div className="container-xl">
          <Breadcrumb
            items={[
              { label: 'Trang chủ', path: '' },
              { label: 'Đội ngũ giáo viên', path: 'teachers/' },
              { label: teacher.name },
            ]}
          />
          <div className="pub-teacher-hero">
            <figure className="pub-teacher-hero__portrait">
              <WebsiteImage
                {...teacher.image}
                src={publicAsset(teacher.image.src)}
                className={teacher.portrait ? 'is-portrait' : undefined}
                decoding="async"
              />
            </figure>
            <div className="pub-teacher-hero__info">
              <span className="pub-pill-badge">{profile.categoryLabel}</span>
              <h1 id="teacher-detail-title" className="pub-hero__title">{teacher.name}</h1>
              <p className="pub-teacher-hero__role">{teacher.description}</p>
              <div className="pub-hero__actions">
                <a href={publicHref('registration/')} className="capsule-btn capsule-btn--orange">
                  Đăng ký tư vấn khóa học
                </a>
                <a href={publicHref('teachers/')} className="pub-btn-outline">
                  Xem toàn bộ đội ngũ
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="pub-section" aria-labelledby="teacher-approach-title">
        <div className="container-xl">
          <div className="pub-two-col">
            <div className="pub-card pub-card--padded">
              <h2 id="teacher-approach-title" className="pub-subheading">Thông tin chuyên môn</h2>
              <p className="pub-lead-text">{teacher.description}</p>
              <p className="pub-card__text">
                Tại FutureLearn, thông tin hồ sơ giáo viên và cố vấn được hiển thị đúng theo dữ liệu chính thức của chương trình đào tạo.
              </p>
            </div>
            <div className="pub-card pub-card--padded">
              <h2 className="pub-subheading">Định hướng đồng hành tại FutureLearn</h2>
              <ul className="pub-check-list">
                {profile.focusAreas.map(area => (
                  <li key={area}>
                    <i className="fa-solid fa-circle-check" aria-hidden="true" />
                    <span>{area}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="pub-section pub-section--cream" aria-labelledby="teacher-programs-title">
        <div className="container-xl">
          <SectionHeading
            id="teacher-programs-title"
            title="Chương trình đào tạo liên quan"
            description="Các nhóm chương trình có sự tham gia xây dựng và cố vấn của đội ngũ chuyên gia FutureLearn."
          />
          <ul className="pub-grid pub-grid--2 pub-plain-list">
            {relatedPrograms.map(item => (
              <li key={item.slug}>
                <TrainingProgramCard program={item.program} audienceTags={item.audienceTags} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="pub-section" aria-labelledby="other-teachers-title">
        <div className="container-xl">
          <SectionHeading
            id="other-teachers-title"
            title="Các chuyên gia & cố vấn khác"
            description="Khám phá thêm đội ngũ giáo viên và cố vấn đang đồng hành cùng FutureLearn."
          />
          <ul className="pub-teachers-grid">
            {otherTeachers.map(item => (
              <li key={item.slug}>
                <TeacherCard teacher={item.teacher} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <CTASection />
    </PublicLayout>
  );
}
