#!/usr/bin/env node
/**
 * Generates static HTML entries for all public FutureLearn subpages plus
 * sitemap.xml and robots.txt so every route has unique SEO metadata, canonical
 * URL, Open Graph tags, and zero-404 static hosting support.
 */
import fs from 'node:fs';
import path from 'node:path';

const SITE_ORIGIN = 'https://future-learn.khanhht.tech';
const FAVICON =
  'https://xpeyxxezokltetdfvuti.supabase.co/storage/v1/object/public/futurelearn/website-assets-20261120/favicon.png';

const PAGES = [
  {
    route: 'about',
    page: 'about',
    title: 'Giới thiệu FutureLearn — Nâng tầm tri thức Việt',
    description:
      'Tìm hiểu hành trình hình thành từ năm 2015 tại Lạng Sơn, tầm nhìn, sứ mệnh, phương pháp 3R–3E và công nghệ luyện nói AI F-SPEAK của FutureLearn.',
  },
  {
    route: 'programs',
    page: 'programs',
    title: 'Chương trình đào tạo tiếng Anh — FutureLearn',
    description:
      'Khám phá ba nhóm chương trình toàn diện tại FutureLearn: Chương trình của Bộ Giáo dục, Phát âm và Giao tiếp, và Chứng chỉ ngoại ngữ.',
  },
  {
    route: 'programs/ministry-curriculum',
    page: 'program-detail',
    slug: 'ministry-curriculum',
    title: 'Chương trình của Bộ Giáo dục — FutureLearn',
    description:
      'Nội dung bám sát chương trình tiếng Anh phổ thông từ lớp 1 đến lớp 12 của Bộ GD&ĐT, phát triển đồng đều 4 kỹ năng nghe, nói, đọc, viết.',
  },
  {
    route: 'programs/pronunciation-speaking',
    page: 'program-detail',
    slug: 'pronunciation-speaking',
    title: 'Phát âm và Giao tiếp — FutureLearn',
    description:
      'Rèn phát âm chuẩn, phản xạ nghe – nói và giao tiếp tiếng Anh tự nhiên qua tình huống gần gũi cùng công nghệ AI F-SPEAK.',
  },
  {
    route: 'programs/language-certificates',
    page: 'program-detail',
    slug: 'language-certificates',
    title: 'Chứng chỉ ngoại ngữ (Cambridge, IELTS, TOEIC, IOE) — FutureLearn',
    description:
      'Lộ trình luyện thi chứng chỉ Cambridge, TOEFL, IOE, IELTS 5.5–7.5 và TOEIC được thiết kế phù hợp theo từng độ tuổi và mục tiêu.',
  },
  {
    route: 'teachers',
    page: 'teachers',
    title: 'Đội ngũ cố vấn & giáo viên — FutureLearn',
    description:
      'Gặp gỡ các chuyên gia đào tạo tiếng Anh quốc tế và cố vấn giáo dục trong nước đang đồng hành cùng học viên FutureLearn.',
  },
  {
    route: 'teachers/alexandra-gilliland',
    page: 'teacher-detail',
    slug: 'alexandra-gilliland',
    title: 'Cô Alexandra Gilliland — Đội ngũ giáo viên FutureLearn',
    description: 'Cô Alexandra Gilliland — Chuyên gia đào tạo tiếng Anh đến từ London, Anh Quốc đồng hành cùng FutureLearn.',
  },
  {
    route: 'teachers/lydia-jayne-sawyer',
    page: 'teacher-detail',
    slug: 'lydia-jayne-sawyer',
    title: 'Lydia Jayne Sawyer — Đội ngũ giáo viên FutureLearn',
    description: 'Lydia Jayne Sawyer — Chuyên gia đào tạo tiếng Anh đến từ Anh Quốc đồng hành cùng FutureLearn.',
  },
  {
    route: 'teachers/emily-francis',
    page: 'teacher-detail',
    slug: 'emily-francis',
    title: 'Cô Emily Francis — Đội ngũ giáo viên FutureLearn',
    description: 'Cô Emily Francis — Chuyên gia đào tạo tiếng Anh đến từ Cambridge, Anh Quốc đồng hành cùng FutureLearn.',
  },
  {
    route: 'teachers/oliver-william-rance',
    page: 'teacher-detail',
    slug: 'oliver-william-rance',
    title: 'Oliver William Rance — Đội ngũ giáo viên FutureLearn',
    description: 'Oliver William Rance — Chuyên gia đào tạo tiếng Anh đến từ Anh Quốc đồng hành cùng FutureLearn.',
  },
  {
    route: 'teachers/khiem-nguyen',
    page: 'teacher-detail',
    slug: 'khiem-nguyen',
    title: 'Tiến sĩ Khiêm Nguyễn — Cố vấn đào tạo FutureLearn',
    description: 'Tiến sĩ Khiêm Nguyễn — NLP Trainer, Master Coach ABNLP, ICF Coach; Giám đốc đào tạo NLP Power.',
  },
  {
    route: 'teachers/vien-ngoc-sang',
    page: 'teacher-detail',
    slug: 'vien-ngoc-sang',
    title: 'Thầy Viên Ngọc Sang — Cố vấn đào tạo FutureLearn',
    description: 'Thầy Viên Ngọc Sang — Cố vấn đào tạo cao cấp FutureLearn; Trưởng ban Đào tạo, Hiệp hội DNNVV khu vực phía Nam.',
  },
  {
    route: 'teachers/do-duc-tho',
    page: 'teacher-detail',
    slug: 'do-duc-tho',
    title: 'Ông Đỗ Đức Thọ — Cố vấn giáo dục FutureLearn',
    description: 'Ông Đỗ Đức Thọ — Phó Viện trưởng Viện Khoa học và Giáo dục Đông Nam Á; Chủ tịch, Tổng giám đốc VEDICO.',
  },
  {
    route: 'teachers/nguyen-van-khuong',
    page: 'teacher-detail',
    slug: 'nguyen-van-khuong',
    title: 'Ông Nguyễn Văn Khương — Cố vấn giáo dục FutureLearn',
    description: 'Ông Nguyễn Văn Khương — Viện trưởng Viện Khoa học Giáo dục và Môi trường.',
  },
  {
    route: 'registration',
    page: 'registration',
    title: 'Đăng ký nhận tư vấn khóa học — FutureLearn',
    description:
      'Đăng ký nhận tư vấn lộ trình học tiếng Anh phù hợp cho trẻ em, học sinh, sinh viên và người đi làm tại FutureLearn.',
  },
  {
    route: 'testimonials',
    page: 'testimonials',
    title: 'Đánh giá & cảm nhận của học viên — FutureLearn',
    description:
      'Lắng nghe những chia sẻ chân thực và video trải nghiệm từ học viên ở nhiều độ tuổi đang học tiếng Anh cùng FutureLearn.',
  },
  {
    route: 'contact',
    page: 'contact',
    title: 'Liên hệ FutureLearn — Hotline 1900 1234',
    description:
      'Thông tin liên hệ chính thức của FutureLearn: hotline 1900 1234, email hello@futurelearn.vn, văn phòng tại 123 Đường Tương Lai, Lạng Sơn.',
  },
];

const STYLESHEETS = [
  'public-home/css/auth.css',
  'public-home/css/style.css',
  'public-home/css/home.css',
  'public-home/css/stats.css',
  'public-home/css/why-choose.css',
  'public-home/css/audiences.css',
  'public-home/css/training-programs.css',
  'public-home/css/teachers.css',
  'public-home/css/about-press.css',
  'public-home/css/consultation.css',
  'public-home/css/testimonials.css',
  'public-home/css/footer.css',
  'public-home/css/section-motion.css',
  'public-home/css/public-pages.css',
];

function escapeAttr(str) {
  return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderHtml(entry) {
  const depth = entry.route.split('/').length;
  const rootRel = '../'.repeat(depth);
  const canonical = `${SITE_ORIGIN}/${entry.route}/`;
  const cssLinks = STYLESHEETS.map(href => `    <link rel="stylesheet" href="${rootRel}${href}" />`).join('\n');
  const slugAttr = entry.slug ? ` data-slug="${escapeAttr(entry.slug)}"` : '';

  return `<!doctype html>
<html lang="vi" data-root="${rootRel}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="${escapeAttr(entry.description)}" />
    <meta name="theme-color" content="#007DD3" />
    <link rel="canonical" href="${canonical}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="FutureLearn" />
    <meta property="og:title" content="${escapeAttr(entry.title)}" />
    <meta property="og:description" content="${escapeAttr(entry.description)}" />
    <meta property="og:url" content="${canonical}" />
    <link rel="icon" type="image/png" href="${FAVICON}" />
    <title>${escapeAttr(entry.title)}</title>

    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Quicksand:wght@400;500;600;700&family=Roboto:wght@400;500;600&display=swap"
      rel="stylesheet"
    />
    <link
      rel="stylesheet"
      href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css"
      integrity="sha384-T3c6CoIi6uLrA9TneNEoa7RxnatzjcDSCmG1MXxSR1GAsXEV/Dwwykc2MPK8M2HN"
      crossorigin="anonymous"
    />
    <link
      rel="stylesheet"
      href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.3.0/css/all.min.css"
    />

${cssLinks}
  </head>
  <body>
    <div id="root" data-page="${escapeAttr(entry.page)}"${slugAttr}></div>
    <script type="module" src="/src/public-entry.tsx"></script>
  </body>
</html>
`;
}

for (const entry of PAGES) {
  const dir = path.resolve(process.cwd(), entry.route);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), renderHtml(entry), 'utf8');
}

const sitemapUrls = [
  `${SITE_ORIGIN}/`,
  ...PAGES.map(entry => `${SITE_ORIGIN}/${entry.route}/`),
];

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .map(
    loc => `  <url>
    <loc>${loc}</loc>
    <changefreq>weekly</changefreq>
  </url>`,
  )
  .join('\n')}
</urlset>
`;

fs.writeFileSync(path.resolve(process.cwd(), 'sitemap.xml'), sitemapXml, 'utf8');
fs.writeFileSync(
  path.resolve(process.cwd(), 'robots.txt'),
  `User-agent: *\nAllow: /\nDisallow: /dashboard/\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`,
  'utf8',
);

console.log(`Generated ${PAGES.length} public HTML entries, sitemap.xml, and robots.txt.`);
