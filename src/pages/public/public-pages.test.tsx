import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AboutPage } from './AboutPage';
import { ProgramsPage } from './ProgramsPage';
import { ProgramDetailPage } from './ProgramDetailPage';
import { TeachersPage } from './TeachersPage';
import { TeacherDetailPage } from './TeacherDetailPage';
import { RegistrationPage } from './RegistrationPage';
import { TestimonialsPage } from './TestimonialsPage';
import { ContactPage } from './ContactPage';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    media: '',
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
    onchange: null,
  }));
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.root;
  vi.unstubAllGlobals();
});

describe('FutureLearn public subpages', () => {
  it('renders AboutPage with active navigation and correct EnrollButton depth', () => {
    document.documentElement.dataset.root = '../';
    render(<AboutPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Về FutureLearn' })).toBeTruthy();
    const aboutLink = screen.getByRole('menuitem', { name: 'Giới thiệu' });
    expect(aboutLink.getAttribute('aria-current')).toBe('page');
    const enrollLinks = screen.getAllByRole('link', { name: 'Vào học ngay' });
    expect(enrollLinks[0].getAttribute('href')).toBe('../dashboard/');
  });

  it('filters programs on ProgramsPage and links to detail pages', () => {
    document.documentElement.dataset.root = '../';
    render(<ProgramsPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Chương trình đào tạo toàn diện' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Người đi làm' }));
    expect(screen.queryByRole('heading', { name: 'Chương trình của Bộ Giáo dục' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Phát âm và Giao tiếp' })).toBeTruthy();
  });

  it('renders ProgramDetailPage template with FAQ accordion and ../../dashboard/ link', () => {
    document.documentElement.dataset.root = '../../';
    render(<ProgramDetailPage slug="ministry-curriculum" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Chương trình của Bộ Giáo dục' })).toBeTruthy();
    const faqButton = screen.getByRole('button', { name: /bám sát sách giáo khoa/i });
    expect(faqButton.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(faqButton);
    expect(faqButton.getAttribute('aria-expanded')).toBe('false');
    const enrollLinks = screen.getAllByRole('link', { name: 'Vào học ngay' });
    expect(enrollLinks[0].getAttribute('href')).toBe('../../dashboard/');
  });

  it('filters teachers by category on TeachersPage and renders TeacherDetailPage', () => {
    document.documentElement.dataset.root = '../';
    render(<TeachersPage />);
    fireEvent.click(screen.getByRole('button', { name: /Chuyên gia quốc tế/i }));
    expect(screen.getByText('Cô Alexandra Gilliland')).toBeTruthy();
    expect(screen.queryByText('Tiến sĩ Khiêm Nguyễn')).toBeNull();
    cleanup();

    document.documentElement.dataset.root = '../../';
    render(<TeacherDetailPage slug="alexandra-gilliland" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Cô Alexandra Gilliland' })).toBeTruthy();
  });

  it('renders RegistrationPage, TestimonialsPage, and ContactPage with real contact data', () => {
    document.documentElement.dataset.root = '../';
    render(<RegistrationPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Đăng ký nhận tư vấn khóa học' })).toBeTruthy();
    expect(screen.getByLabelText('Chương trình quan tâm')).toBeTruthy();
    cleanup();

    render(<TestimonialsPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Cảm nhận của học viên' })).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /Xem video chia sẻ/i }).length).toBeGreaterThanOrEqual(10);
    cleanup();

    render(<ContactPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Liên hệ FutureLearn' })).toBeTruthy();
    expect(screen.getAllByText('1900 1234').length).toBeGreaterThan(0);
    expect(screen.getAllByText('hello@futurelearn.vn').length).toBeGreaterThan(0);
    expect(screen.getAllByText('123 Đường Tương Lai, Lạng Sơn').length).toBeGreaterThan(0);
  });
});
