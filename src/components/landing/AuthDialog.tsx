import { useEffect, useRef, useState, type FormEvent } from 'react';
import { WebsiteImage } from '../WebsiteImage';
import { publicAsset, publicHref } from '../../lib/public-routes';
import { supabase } from '../../supabase';

type Mode = 'login' | 'register' | 'forgot';

export function AuthDialog({ onClose, onSignIn }: { onClose: () => void; onSignIn: () => void }) {
  const [mode, setMode] = useState<Mode>('login');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const elements = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), a[href]'));
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.closest('[hidden]')) document.querySelector<HTMLButtonElement>('.site-header__hamburger')?.focus();
      else previousFocus?.focus();
    };
  }, [onClose]);

  function switchMode(next: Mode) { setMode(next); setMessage(''); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (mode === 'register' && data.get('password') !== data.get('confirmPassword')) {
      setMessage('Mật khẩu xác nhận chưa khớp. Vui lòng kiểm tra lại.');
      return;
    }
    if (!supabase) {
      setMessage('Chưa có cấu hình tài khoản. Vui lòng thử lại sau.');
      return;
    }
    if (pending) return;
    const email = String(data.get('email') ?? '').trim();
    const password = String(data.get('password') ?? '');
    setPending(true);
    setMessage('');
    try {
      if (mode === 'forgot') {
        const redirectTo = `${window.location.origin}${window.location.pathname}`;
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
        setMessage(
          error
            ? 'Không thể gửi yêu cầu đặt lại mật khẩu lúc này. Vui lòng thử lại sau.'
            : 'Nếu email tồn tại trong hệ thống, FutureLearn đã gửi liên kết đặt lại mật khẩu. Vui lòng kiểm tra hộp thư của bạn.',
        );
      } else if (mode === 'register') {
        const emailRedirectTo = new URL(publicHref('dashboard/'), window.location.href).href;
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo,
            data: { full_name: String(data.get('name') ?? '').trim() },
          },
        });
        setMessage(error ? 'Không thể đăng ký. Vui lòng kiểm tra thông tin và thử lại.' : 'Hãy kiểm tra hộp thư email để xác nhận đăng ký tài khoản.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) setMessage('Không thể đăng nhập. Hãy kiểm tra email, mật khẩu và xác nhận email.');
        else onSignIn();
      }
    } catch {
      setMessage('Không thể kết nối. Vui lòng thử lại sau.');
    } finally {
      setPending(false);
    }
  }

  const heading =
    mode === 'login'
      ? 'Chào mừng bạn trở lại!'
      : mode === 'register'
        ? 'Bắt đầu hành trình học tập'
        : 'Đặt lại mật khẩu';

  const subtitle =
    mode === 'login'
      ? 'Đăng nhập để tiếp tục khám phá cùng FutureLearn.'
      : mode === 'register'
        ? 'Tạo tài khoản để cùng FutureLearn khám phá điều mới mỗi ngày.'
        : 'Nhập email tài khoản để nhận liên kết đặt lại mật khẩu.';

  return (
    <div className="auth-overlay" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title" ref={dialogRef}>
        <button className="auth-close" type="button" onClick={onClose} aria-label="Đóng">×</button>
        <div className="auth-intro">
          <WebsiteImage src={publicAsset('logo.png')} alt="FutureLearn" className="auth-logo" />
          <h2 id="auth-title">{heading}</h2>
          <p>{subtitle}</p>
        </div>
        {mode !== 'forgot' && (
          <div className="auth-tabs" aria-label="Chọn hình thức tài khoản">
            <button type="button" className={mode === 'login' ? 'is-active' : ''} aria-pressed={mode === 'login'} onClick={() => switchMode('login')}>Đăng nhập</button>
            <button type="button" className={mode === 'register' ? 'is-active' : ''} aria-pressed={mode === 'register'} onClick={() => switchMode('register')}>Đăng ký</button>
          </div>
        )}
        <form className="auth-form" onSubmit={submit} key={mode}>
          {mode === 'register' && <label>Họ và tên<input name="name" autoComplete="name" required placeholder="Nhập họ và tên" /></label>}
          <label>Email<input name="email" type="email" autoComplete="email" required placeholder="Nhập email của bạn" /></label>
          {mode !== 'forgot' && (
            <label>Mật khẩu<input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 8 : undefined} placeholder={mode === 'register' ? 'Ít nhất 8 ký tự' : 'Nhập mật khẩu'} /></label>
          )}
          {mode === 'login' && (
            <div className="auth-forgot">
              <button type="button" onClick={() => switchMode('forgot')}>Quên mật khẩu?</button>
            </div>
          )}
          {mode === 'register' && <label>Xác nhận mật khẩu<input name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} placeholder="Nhập lại mật khẩu" /></label>}
          {message && <p className="auth-message" role="status">{message}</p>}
          <button className="auth-submit" type="submit" disabled={pending}>
            {pending
              ? 'Đang xử lý...'
              : mode === 'login'
                ? 'Đăng nhập'
                : mode === 'register'
                  ? 'Tạo tài khoản'
                  : 'Gửi liên kết đặt lại mật khẩu'}
          </button>
        </form>
        <p className="auth-switch">
          {mode === 'forgot' ? (
            <>Nhớ lại mật khẩu rồi? <button type="button" onClick={() => switchMode('login')}>Quay lại đăng nhập</button></>
          ) : mode === 'login' ? (
            <>Chưa có tài khoản? <button type="button" onClick={() => switchMode('register')}>Đăng ký</button></>
          ) : (
            <>Đã có tài khoản? <button type="button" onClick={() => switchMode('login')}>Đăng nhập</button></>
          )}
        </p>
      </div>
    </div>
  );
}
