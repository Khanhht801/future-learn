import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SiteHeader } from './SiteHeader';

const auth = vi.hoisted(() => ({ onAuthStateChange: vi.fn(), signOut: vi.fn() }));
vi.mock('../../supabase', () => ({ supabase: { auth } }));
vi.mock('../../hooks/useActiveSection', () => ({ useActiveSection: () => null }));
vi.mock('../../hooks/useMediaQuery', () => ({ useMediaQuery: () => false }));
afterEach(cleanup);

it('shows the account link after sign-in and restores login after sign-out', () => {
  let change: (event: string, session: unknown) => void = () => {};
  auth.onAuthStateChange.mockImplementation((callback) => {
    change = callback;
    return { data: { subscription: { unsubscribe: vi.fn() } } };
  });
  render(<SiteHeader />);
  act(() => change('SIGNED_IN', { user: { id: 'learner', email: 'an@example.com', user_metadata: { full_name: 'Nguyễn An' } } }));
  const account = screen.getByRole('link', { name: 'T\u00e0i kho\u1ea3n \u2013 v\u00e0o G\u00f3c h\u1ecdc t\u1eadp' });
  expect(account.getAttribute('href')).toBe('./dashboard/');
  expect(account.querySelector('svg')).toBeTruthy();
  expect(account.textContent).toContain('Nguyễn An');
  fireEvent.click(screen.getByRole('button', { name: 'M\u1edf menu' }));
  const mobileAccount = within(document.getElementById('mobile-menu')!).getByRole('link', { name: 'T\u00e0i kho\u1ea3n \u2013 v\u00e0o G\u00f3c h\u1ecdc t\u1eadp' });
  expect(mobileAccount.getAttribute('href')).toBe('./dashboard/');
  expect(mobileAccount.textContent).toContain('Nguyễn An');
  act(() => change('USER_UPDATED', { user: { id: 'learner', email: 'an@example.com', user_metadata: {} } }));
  expect(account.textContent).toContain('an@example.com');
  fireEvent.click(screen.getAllByRole('button', { name: '\u0110\u0103ng xu\u1ea5t' })[0]);
  expect(auth.signOut).toHaveBeenCalledOnce();
  act(() => change('SIGNED_OUT', null));
  expect(screen.getByRole('button', { name: '\u0110\u0103ng nh\u1eadp' })).toBeTruthy();
});
