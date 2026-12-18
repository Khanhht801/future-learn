import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthDialog } from './AuthDialog';

const auth = vi.hoisted(() => ({ signUp: vi.fn(), signInWithPassword: vi.fn(), resetPasswordForEmail: vi.fn() }));
vi.mock('../../supabase', () => ({ supabase: { auth } }));

afterEach(cleanup);

describe('account dialog', () => {
  it('validates confirmation and registers using Supabase', async () => {
    auth.signUp.mockResolvedValue({ error: null });
    render(<AuthDialog onClose={() => {}} onSignIn={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Đăng ký', pressed: false }));
    fireEvent.change(screen.getByLabelText('Họ và tên'), { target: { value: 'An Nguyen' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'an@example.com' } });
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'password123' } });
    fireEvent.change(screen.getByLabelText('Xác nhận mật khẩu'), { target: { value: 'different123' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Tạo tài khoản' }).closest('form')!);
    expect(screen.getByRole('status').textContent).toContain('chưa khớp');
    fireEvent.change(screen.getByLabelText('Xác nhận mật khẩu'), { target: { value: 'password123' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Tạo tài khoản' }).closest('form')!);
    expect((await screen.findByRole('status')).textContent).toBe('Hãy kiểm tra hộp thư email để xác nhận đăng ký tài khoản.');
    expect(auth.signUp).toHaveBeenCalledWith({
      email: 'an@example.com',
      password: 'password123',
      options: {
        emailRedirectTo: new URL('./dashboard/', window.location.href).href,
        data: { full_name: 'An Nguyen' },
      },
    });
  });

  it('continues to the learning area after signing in', async () => {
    auth.signInWithPassword.mockResolvedValue({ error: null });
    const close = vi.fn();
    const signIn = vi.fn();
    render(<AuthDialog onClose={close} onSignIn={signIn} />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'an@example.com' } });
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'password123' } });
    fireEvent.submit(screen.getByLabelText('Mật khẩu').closest('form')!);
    await vi.waitFor(() => expect(signIn).toHaveBeenCalledOnce());
    expect(close).not.toHaveBeenCalled();
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'an@example.com', password: 'password123' });
  });

  it('keeps the dialog open when sign-in fails', async () => {
    auth.signInWithPassword.mockResolvedValue({ error: new Error('invalid credentials') });
    const signIn = vi.fn();
    render(<AuthDialog onClose={() => {}} onSignIn={signIn} />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'an@example.com' } });
    fireEvent.change(screen.getByLabelText('M\u1eadt kh\u1ea9u'), { target: { value: 'wrongpassword' } });
    fireEvent.submit(screen.getByLabelText('M\u1eadt kh\u1ea9u').closest('form')!);
    expect(await screen.findByRole('status')).toBeTruthy();
    expect(signIn).not.toHaveBeenCalled();
  });

  it('sends a password reset email from the forgot password view', async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    render(<AuthDialog onClose={() => {}} onSignIn={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Quên mật khẩu?' }));
    expect(screen.getByRole('heading', { name: 'Đặt lại mật khẩu' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'parent@example.com' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Gửi liên kết đặt lại mật khẩu' }).closest('form')!);
    expect((await screen.findByRole('status')).textContent).toContain('liên kết đặt lại mật khẩu');
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith(
      'parent@example.com',
      expect.objectContaining({ redirectTo: expect.any(String) }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Quay lại đăng nhập' }));
    expect(screen.getByRole('heading', { name: 'Chào mừng bạn trở lại!' })).toBeTruthy();
  });

  it('closes with Escape and returns focus', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();
    const close = vi.fn();
    const view = render(<AuthDialog onClose={close} onSignIn={() => {}} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(close).toHaveBeenCalledOnce();
    view.unmount();
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });
});
