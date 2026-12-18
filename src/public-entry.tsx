import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AboutPage } from './pages/public/AboutPage';
import { ProgramsPage } from './pages/public/ProgramsPage';
import { ProgramDetailPage } from './pages/public/ProgramDetailPage';
import { TeachersPage } from './pages/public/TeachersPage';
import { TeacherDetailPage } from './pages/public/TeacherDetailPage';
import { RegistrationPage } from './pages/public/RegistrationPage';
import { TestimonialsPage } from './pages/public/TestimonialsPage';
import { ContactPage } from './pages/public/ContactPage';

const rootEl = document.getElementById('root')!;
const page = rootEl.dataset.page || 'about';
const slug = rootEl.dataset.slug || '';

function renderPublicPage() {
  switch (page) {
    case 'about':
      return <AboutPage />;
    case 'programs':
      return <ProgramsPage />;
    case 'program-detail':
      return <ProgramDetailPage slug={slug} />;
    case 'teachers':
      return <TeachersPage />;
    case 'teacher-detail':
      return <TeacherDetailPage slug={slug} />;
    case 'registration':
      return <RegistrationPage />;
    case 'testimonials':
      return <TestimonialsPage />;
    case 'contact':
      return <ContactPage />;
    default:
      return <AboutPage />;
  }
}

createRoot(rootEl).render(<StrictMode>{renderPublicPage()}</StrictMode>);
