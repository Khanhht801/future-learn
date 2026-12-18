import {
  audiences,
  statistics,
  teachers,
  testimonials,
  trainingPrograms,
  type Teacher,
  type Testimonial,
  type TrainingProgram,
} from './landing';
import type { PublicPageId } from '../lib/public-routes';

export const publicNavItems: { id: PublicPageId; label: string; path: string }[] = [
  { id: 'home', label: 'Trang chủ', path: '' },
  { id: 'about', label: 'Giới thiệu', path: 'about/' },
  { id: 'programs', label: 'Chương trình', path: 'programs/' },
  { id: 'teachers', label: 'Giáo viên', path: 'teachers/' },
  { id: 'registration', label: 'Đăng ký', path: 'registration/' },
  { id: 'testimonials', label: 'Đánh giá', path: 'testimonials/' },
  { id: 'contact', label: 'Liên hệ', path: 'contact/' },
];

export const contactInfo = {
  hotlineDisplay: '1900 1234',
  hotlineHref: 'tel:19001234',
  email: 'hello@futurelearn.vn',
  emailHref: 'mailto:hello@futurelearn.vn',
  address: '123 Đường Tương Lai, Lạng Sơn',
  foundedDate: '12/09/2015',
  foundedPlace: 'Lạng Sơn, Việt Nam',
  mapUrl: 'https://maps.google.com/?q=Lang+Son+Vietnam',
};

export interface ProgramDetail {
  slug: string;
  program: TrainingProgram;
  audienceTags: string[];
  audienceIds: string[];
  overview: string;
  goals: string[];
  roadmap: { step: string; title: string; detail: string }[];
  methods: string[];
  benefits: string[];
  teacherIds: string[];
  faqs: { question: string; answer: string }[];
}

export const programDetails: ProgramDetail[] = [
  {
    slug: 'ministry-curriculum',
    program: trainingPrograms[0],
    audienceTags: ['Tiểu học (lớp 1–5)', 'THCS (lớp 6–9)', 'THPT (lớp 10–12)'],
    audienceIds: ['child-reaching', 'school', 'book-open-reader', 'person-chalkboard'],
    overview:
      'Chương trình được biên soạn bám sát khung sách giáo khoa tiếng Anh từ lớp 1 đến lớp 12 của Bộ GD&ĐT, giúp học sinh củng cố chắc từ vựng, ngữ pháp và vận dụng nghe – nói ngay trên lớp.',
    goals: [
      'Nắm vững từ vựng, mẫu câu và ngữ pháp trọng tâm theo từng đơn vị bài học trên trường.',
      'Phát triển đồng đều 4 kỹ năng nghe, nói, đọc, viết thay vì chỉ học thuộc lý thuyết.',
      'Tự tin hoàn thành bài kiểm tra định kỳ, kỳ thi chuyển cấp và thi tốt nghiệp THPT.',
    ],
    roadmap: [
      {
        step: 'Cấp Tiểu học (Lớp 1–5)',
        title: 'Xây nền tảng từ vựng & phát âm chuẩn',
        detail: 'Làm quen tiếng Anh qua hình ảnh, âm thanh trực quan và các chủ đề gần gũi theo sách giáo khoa Bộ GD&ĐT.',
      },
      {
        step: 'Cấp THCS (Lớp 6–9)',
        title: 'Hệ thống ngữ pháp & phản xạ giao tiếp',
        detail: 'Củng cố cấu trúc câu, rèn đọc hiểu, nghe – nói theo chủ điểm và chuẩn bị nền tảng ôn thi vào lớp 10.',
      },
      {
        step: 'Cấp THPT (Lớp 10–12)',
        title: 'Hoàn thiện kỹ năng & ôn luyện trọng tâm',
        detail: 'Tổng ôn kiến thức tiếng Anh THPT, mở rộng vốn từ học thuật và luyện kỹ năng làm bài hiệu quả.',
      },
    ],
    methods: [
      'Phương pháp 3R–3E kết hợp lặp lại, phản xạ và môi trường học tích cực giúp ghi nhớ sâu.',
      'Công nghệ AI F-SPEAK nhận diện giọng nói và phản hồi trực tiếp khi luyện từng từ và hội thoại.',
      'Học kết hợp thực hành thường xuyên để hình thành thói quen tự học mỗi ngày.',
    ],
    benefits: [
      'Bám sát tiến độ trên lớp giúp học sinh dễ theo kịp và cải thiện điểm số rõ rệt.',
      'Phụ huynh theo dõi được tiến độ và quá trình ôn tập của con.',
      'Học linh hoạt tại nhà, dễ dàng ôn lại phần kiến thức chưa chắc.',
    ],
    teacherIds: ['alexandra-gilliland', 'emily-francis', 'vien-ngoc-sang'],
    faqs: [
      {
        question: 'Chương trình có bám sát sách giáo khoa hiện hành không?',
        answer: 'Có. Nội dung được thiết kế bám sát chương trình tiếng Anh phổ thông từ lớp 1 đến lớp 12 của Bộ GD&ĐT.',
      },
      {
        question: 'Học sinh mất gốc có thể theo học được không?',
        answer: 'Có. Bài học được chia thành từng phần ngắn đi từ nền tảng phát âm, từ vựng đến câu và hội thoại nên học sinh dễ làm quen lại từ đầu.',
      },
      {
        question: 'Phụ huynh cần hỗ trợ con như thế nào khi học?',
        answer: 'Phụ huynh có thể đồng hành 5–10 phút mỗi ngày để động viên con duy trì thói quen học đều đặn và xem tiến độ học tập.',
      },
    ],
  },
  {
    slug: 'pronunciation-speaking',
    program: trainingPrograms[1],
    audienceTags: ['Trẻ em 3–12 tuổi', 'Học sinh & Sinh viên', 'Người đi làm'],
    audienceIds: ['child-reaching', 'school', 'graduation-cap', 'briefcase', 'person-chalkboard'],
    overview:
      'Tập trung rèn phát âm chuẩn ngay từ đầu, xây dựng phản xạ nghe – nói tự nhiên và xóa bỏ tâm lý ngại nói tiếng Anh qua các tình huống giao tiếp gần gũi trong học tập và công việc.',
    goals: [
      'Chuẩn hóa phát âm từng âm, trọng âm và ngữ điệu tự nhiên.',
      'Hình thành phản xạ nghe – nói trong các tình huống giao tiếp hàng ngày và công việc.',
      'Tạo sự tự tin khi thuyết trình, trao đổi và sử dụng tiếng Anh thực tế.',
    ],
    roadmap: [
      {
        step: 'Giai đoạn 1',
        title: 'Chuẩn hóa phát âm nền tảng',
        detail: 'Luyện nghe – đọc chuẩn từng âm và từ vựng cốt lõi với phản hồi trực tiếp từ công nghệ AI F-SPEAK.',
      },
      {
        step: 'Giai đoạn 2',
        title: 'Giao tiếp 66 ngày & mẫu câu ứng dụng',
        detail: 'Thực hành hội thoại theo chủ đề quen thuộc, luyện phản xạ đặt câu và trả lời tự nhiên.',
      },
      {
        step: 'Giai đoạn 3',
        title: 'Giao tiếp tự tin trong học tập & công việc',
        detail: 'Mở rộng kỹ năng nói và viết ứng dụng cho học sinh, sinh viên và người đi làm.',
      },
    ],
    methods: [
      'Phương pháp 3R–3E giúp lặp lại có chủ đích và phản xạ nhanh không cần dịch từng từ.',
      'Luyện nói tương tác nhiều lần với AI F-SPEAK cho đến khi phát âm chính xác.',
      'Bài giảng xây dựng cùng chuyên gia bản ngữ chú trọng ngữ điệu và tình huống thực tế.',
    ],
    benefits: [
      'Nghe lại giọng nói của chính mình và chỉnh sửa phát âm kịp thời.',
      'Chủ đề gần gũi, dễ áp dụng ngay vào giao tiếp hàng ngày.',
      'Phù hợp cho nhiều lứa tuổi từ trẻ em 3–12 tuổi đến sinh viên và người đi làm.',
    ],
    teacherIds: ['lydia-jayne-sawyer', 'oliver-william-rance', 'khiem-nguyen'],
    faqs: [
      {
        question: 'Người mới bắt đầu hoặc ngại nói có phù hợp không?',
        answer: 'Rất phù hợp. Các bài luyện phản xạ bắt đầu từ từ đơn và câu ngắn giúp người học luyện nhiều lần trong môi trường thoải mái trước khi nói thành đoạn dài.',
      },
      {
        question: 'Công nghệ AI luyện nói hoạt động như thế nào?',
        answer: 'F-SPEAK nhận diện giọng nói khi người học đọc từ hoặc hội thoại và đưa ra phản hồi trực tiếp để người học nghe lại và sửa phát âm ngay.',
      },
    ],
  },
  {
    slug: 'language-certificates',
    program: trainingPrograms[2],
    audienceTags: ['Cambridge & IOE', 'IELTS 5.5–7.5', 'TOEIC & TOEFL'],
    audienceIds: ['child-reaching', 'school', 'book-open-reader', 'graduation-cap', 'briefcase', 'person-chalkboard'],
    overview:
      'Hệ thống lộ trình ôn luyện chứng chỉ ngoại ngữ bài bản gồm Cambridge, TOEFL, IOE cho học sinh phổ thông và IELTS 5.5–7.5, TOEIC cho học sinh lớn, sinh viên và người đi làm.',
    goals: [
      'Xây dựng lộ trình rõ ràng theo đúng mục tiêu chứng chỉ của từng người học.',
      'Rèn luyện đồng đều các kỹ năng đọc, nghe, nói, viết theo cấu trúc bài thi.',
      'Giúp học viên chủ động theo dõi tiến độ và ôn tập đúng phần kiến thức còn yếu.',
    ],
    roadmap: [
      {
        step: 'Chứng chỉ Tiểu học & THCS',
        title: 'Lộ trình Cambridge, TOEFL & IOE',
        detail: 'Xây dựng vốn từ vựng, cấu trúc câu và phản xạ làm bài phù hợp với lứa tuổi học sinh.',
      },
      {
        step: 'Lộ trình IELTS 5.5 – 7.5',
        title: 'Phát triển 4 kỹ năng học thuật',
        detail: 'Rèn kỹ năng nghe – nói – đọc – viết có định hướng từ nền tảng IELTS 5.5 đến mục tiêu 7.5.',
      },
      {
        step: 'Chứng chỉ cho Sinh viên & Người đi làm',
        title: 'Lộ trình TOEIC & tiếng Anh ứng dụng',
        detail: 'Củng cố từ vựng, ngữ pháp và kỹ năng giao tiếp phục vụ học tập, tốt nghiệp và công việc.',
      },
    ],
    methods: [
      'Lộ trình phân chia thành các bài học ngắn, rõ ràng theo từng mục tiêu điểm số.',
      'Kết hợp kiến thức nền tảng với thực hành nghe – nói và luyện kỹ năng làm bài.',
      'Đồng hành cùng đội ngũ cố vấn và chuyên gia đào tạo tiếng Anh.',
    ],
    benefits: [
      'Chọn đúng lộ trình theo độ tuổi và mục tiêu chứng chỉ cá nhân.',
      'Dễ dàng sắp xếp thời gian tự học đều đặn mỗi ngày.',
      'Nâng cao đồng thời năng lực sử dụng tiếng Anh thực tế bên cạnh mục tiêu thi cử.',
    ],
    teacherIds: ['alexandra-gilliland', 'emily-francis', 'do-duc-tho', 'nguyen-van-khuong'],
    faqs: [
      {
        question: 'Làm sao để chọn đúng lộ trình chứng chỉ phù hợp?',
        answer: 'Bạn có thể đăng ký tư vấn miễn phí để đội ngũ FutureLearn hỗ trợ chọn lộ trình phù hợp với độ tuổi và mục tiêu hiện tại.',
      },
      {
        question: 'Học sinh tiểu học có thể học luyện thi Cambridge và IOE không?',
        answer: 'Có. Chương trình có lộ trình Cambridge, TOEFL và IOE thiết kế riêng cho học sinh tiểu học.',
      },
    ],
  },
];

export type TeacherCategory = 'international' | 'advisor';

export interface TeacherProfile {
  slug: string;
  teacher: Teacher;
  category: TeacherCategory;
  categoryLabel: string;
  focusAreas: string[];
  programSlugs: string[];
}

const INTERNATIONAL_IDS = new Set([
  'alexandra-gilliland',
  'lydia-jayne-sawyer',
  'emily-francis',
  'oliver-william-rance',
]);

export const teacherProfiles: TeacherProfile[] = teachers.map(teacher => {
  const isInternational = INTERNATIONAL_IDS.has(teacher.id);
  const assignedPrograms = programDetails
    .filter(p => p.teacherIds.includes(teacher.id))
    .map(p => p.slug);

  return {
    slug: teacher.id,
    teacher,
    category: isInternational ? 'international' : 'advisor',
    categoryLabel: isInternational ? 'Chuyên gia đào tạo quốc tế' : 'Cố vấn & chuyên gia giáo dục',
    focusAreas: isInternational
      ? ['Phát âm chuẩn quốc tế', 'Phản xạ nghe – nói thực tế', 'Xây dựng bài giảng tiếng Anh sinh động']
      : ['Cố vấn định hướng đào tạo', 'Phát triển phương pháp học tích cực', 'Đồng hành nâng cao chất lượng chương trình'],
    programSlugs: assignedPrograms.length ? assignedPrograms : ['ministry-curriculum'],
  };
});

export function getProgramBySlug(slug: string): ProgramDetail {
  return programDetails.find(item => item.slug === slug) || programDetails[0];
}

export function getTeacherBySlug(slug: string): TeacherProfile {
  return teacherProfiles.find(item => item.slug === slug) || teacherProfiles[0];
}

export function youtubeUrl(testimonial: Testimonial): string {
  return `https://www.youtube.com/watch?v=${testimonial.id}`;
}

export { audiences, statistics, teachers, testimonials, trainingPrograms };
