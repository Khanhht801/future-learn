import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SiteHeader } from './SiteHeader';

const auth = vi.hoisted(() => ({ onAuthStateChange: vi.fn(), signOut: vi.fn() }));
vi.mock('../../supabase', () => ({ supabase: { auth } }));
vi.mock('../../hooks/useActiveSection', () => ({ useActiveSection: () => null }));
vi.mock('../../hooks/useMediaQuery', () => ({ useMediaQuery: () => false }));
afterEach(cleanup);

it('opens the account menu and signs out', async () => {
  let change: (event: string, session: unknown) => void = () => {};
  auth.onAuthStateChange.mockImplementation((callback) => {
    change = callback;
    return { data: { subscription: { unsubscribe: vi.fn() } } };
  });
  render(<SiteHeader />);
  act(() => change('SIGNED_IN', { user: { id: 'learner', email: 'an@example.com', user_metadata: { full_name: 'Nguyễn An' } } }));
  auth.signOut.mockResolvedValue({ error: null });
  const account = screen.getByRole('button', { name: 'Mở tài khoản' });
  expect(account.querySelector('svg')).toBeTruthy();
  expect(screen.queryByText('Nguyễn An')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Đăng xuất' })).toBeNull();
  fireEvent.click(account);
  expect(screen.getByText('Nguyễn An')).toBeTruthy();
  expect(screen.getByText('an@example.com')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Góc học tập' }).getAttribute('href')).toBe('./dashboard/');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(account.getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(account);
  fireEvent.click(screen.getByRole('button', { name: 'M\u1edf menu' }));
  const mobileAccount = within(document.getElementById('mobile-menu')!).getByRole('button', { name: 'Mở tài khoản' });
  expect(mobileAccount.textContent).toBe('');
  fireEvent.click(mobileAccount);
  expect(within(document.getElementById('mobile-menu')!).getByText('Nguyễn An')).toBeTruthy();
  expect(within(document.getElementById('mobile-menu')!).getByText('an@example.com')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));
  await vi.waitFor(() => expect(auth.signOut).toHaveBeenCalledOnce());
  act(() => change('USER_UPDATED', { user: { id: 'learner', email: 'an@example.com', user_metadata: {} } }));
  fireEvent.click(account);
  expect(document.querySelector('.account-menu__identity strong')?.textContent).toBe('an@example.com');
  act(() => change('SIGNED_OUT', null));
  expect(screen.getByRole('button', { name: '\u0110\u0103ng nh\u1eadp' })).toBeTruthy();
});
