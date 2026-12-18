import {
  getProgramBySlug,
  programDetails,
  teachers,
} from '../../data/public-pages';
import { useSectionMotion } from '../../hooks/useSectionMotion';
import { PublicLayout } from '../../components/public/PublicLayout';
import { PageHero } from '../../components/public/PageHero';
import { SectionHeading } from '../../components/public/SectionHeading';
import { FaqAccordion } from '../../components/public/FaqAccordion';
import { TeacherCard } from '../../components/landing/TeacherCard';
import { TrainingProgramCard } from '../../components/landing/TrainingProgramCard';
import { ConsultationForm } from '../../components/landing/ConsultationForm';

export function ProgramDetailPage({ slug }: { slug: string }) {
  const detail = getProgramBySlug(slug);
  const motion = useSectionMotion();
  const assignedTeachers = teachers.filter(t => detail.teacherIds.includes(t.id));
  const relatedPrograms = programDetails.filter(p => p.slug !== detail.slug);

  return (
    <PublicLayout currentPage="programs">
      <PageHero
        breadcrumbs={[
          { label: 'Trang chủ', path: '' },
          { label: 'Chương trình đào tạo', path: 'programs/' },
          { label: detail.program.title },
        ]}
        title={detail.program.title}
        description={detail.program.description}
        primaryAction={{ label: 'Đăng ký tư vấn ngay', path: 'registration/' }}
        secondaryAction={{ label: 'Xem tất cả chương trình', path: 'programs/' }}
        image={detail.program.image}
      />

      <section className="pub-section" aria-labelledby="program-overview-title">
        <div className="container-xl">
          <div className="pub-two-col">
            <div className="pub-card pub-card--padded">
              <h2 id="program-overview-title" className="pub-subheading">Tổng quan chương trình</h2>
              <p className="pub-lead-text">{detail.overview}</p>
              <h3 className="pub-mini-title">Đối tượng phù hợp</h3>
              <ul className="pub-tag-list pub-tag-list--lg">
                {detail.audienceTags.map(tag => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
            </div>

            <div className="pub-card pub-card--padded">
              <h2 className="pub-subheading">Mục tiêu đào tạo</h2>
              <ul className="pub-check-list">
                {detail.goals.map(goal => (
                  <li key={goal}>
                    <i className="fa-solid fa-circle-check" aria-hidden="true" />
                    <span>{goal}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="pub-section pub-section--cream" aria-labelledby="program-roadmap-title">
        <div className="container-xl">
          <SectionHeading
            id="program-roadmap-title"
            title="Nội dung và lộ trình học"
            description="Lộ trình được chia theo từng giai đoạn giúp học viên xây nền tảng vững chắc và tiến bộ rõ rệt."
          />
          <ol className="pub-grid pub-grid--3 pub-roadmap">
            {detail.roadmap.map(stage => (
              <li key={stage.step} className="pub-card">
                <span className="pub-roadmap__step">{stage.step}</span>
                <h3 className="pub-card__title">{stage.title}</h3>
                <p className="pub-card__text">{stage.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="pub-section" aria-labelledby="program-methods-title">
        <div className="container-xl">
          <div className="pub-two-col">
            <div className="pub-card pub-card--padded">
              <h2 id="program-methods-title" className="pub-subheading">Phương pháp giảng dạy</h2>
              <ul className="pub-check-list">
                {detail.methods.map(method => (
                  <li key={method}>
                    <i className="fa-solid fa-lightbulb" aria-hidden="true" />
                    <span>{method}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="pub-card pub-card--padded">
              <h2 className="pub-subheading">Quyền lợi của học viên</h2>
              <ul className="pub-check-list">
                {detail.benefits.map(benefit => (
                  <li key={benefit}>
                    <i className="fa-solid fa-star" aria-hidden="true" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {assignedTeachers.length > 0 && (
        <section className="pub-section pub-section--cream" aria-labelledby="program-teachers-title">
          <div className="container-xl">
            <SectionHeading
              id="program-teachers-title"
              title="Đội ngũ giáo viên và cố vấn đồng hành"
              description="Các chuyên gia trong nước và quốc tế tham gia xây dựng và định hướng chất lượng chương trình."
            />
            <ul className="pub-teachers-grid">
              {assignedTeachers.map(teacher => (
                <li key={teacher.id}>
                  <TeacherCard teacher={teacher} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="pub-section" aria-labelledby="program-faq-title">
        <div className="container-xl pub-narrow">
          <SectionHeading
            id="program-faq-title"
            title="Câu hỏi thường gặp"
            description="Giải đáp nhanh những thắc mắc phổ biến của phụ huynh và học viên."
          />
          <FaqAccordion items={detail.faqs} />
        </div>
      </section>

      <section className="consultation" aria-labelledby="program-consultation-title">
        <div className="container-xl">
          <div className="consultation__header">
            <h2 id="program-consultation-title" className="consultation__title">
              Đăng ký tư vấn chương trình
            </h2>
            <p className="consultation__description">
              Để lại thông tin để FutureLearn tư vấn chi tiết lộ trình {detail.program.title} phù hợp nhất.
            </p>
          </div>
          <ConsultationForm motionProps={motion.props} defaultProgram={detail.program.title} />
        </div>
      </section>

      <section className="pub-section" aria-labelledby="program-related-title">
        <div className="container-xl">
          <SectionHeading
            id="program-related-title"
            title="Chương trình liên quan"
            description="Khám phá thêm các nhóm chương trình đào tạo khác tại FutureLearn."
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
    </PublicLayout>
  );
}
