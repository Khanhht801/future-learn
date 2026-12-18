import { useEffect, useState, type FormEvent } from 'react';
import { Dialog } from './Dialog';
import {
  account,
  createLearnerProfile,
  signOutAccount,
  updateAccountName,
  updateAccountPassword,
  updateLearnerProfile,
} from '../lib/remote';

type Tab = 'learners' | 'account';
type Feedback = { kind: 'success' | 'error'; text: string } | null;

const GRADES = Array.from({ length: 12 }, (_, i) => i + 1);

function initialsFor(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map(part => part[0] || '')
    .join('')
    .toUpperCase() || 'HV';
}

export function ProfileAccountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('learners');
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [busy, setBusy] = useState(false);

  const [editName, setEditName] = useState(account?.name || '');
  const [editGrade, setEditGrade] = useState(account?.grade ? String(account.grade) : '');
  const [newName, setNewName] = useState('');
  const [newGrade, setNewGrade] = useState('');

  const [profileName, setProfileName] = useState(account?.profileName || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    if (!open || !account) return;
    setFeedback(null);
    setEditName(account.name || '');
    setEditGrade(account.grade ? String(account.grade) : '');
    setProfileName(account.profileName || '');
    setNewPassword('');
    setConfirmPassword('');
  }, [open, account?.learnerId]);

  if (!account) return null;

  const canManageLearner = account.role === 'owner' || account.role === 'guardian';

  async function handleUpdateLearner(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await updateLearnerProfile({
        learnerId: account.learnerId,
        displayName: editName,
        grade: editGrade || null,
      });
      setFeedback({ kind: 'success', text: 'Đã cập nhật thông tin hồ sơ người học.' });
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Không thể cập nhật hồ sơ.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateLearner(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await createLearnerProfile({
        displayName: newName,
        grade: newGrade || null,
      });
      setNewName('');
      setNewGrade('');
      setFeedback({ kind: 'success', text: 'Đã tạo hồ sơ bé mới và chuyển sang hồ sơ này.' });
      onClose();
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Không thể tạo hồ sơ mới.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateAccountName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await updateAccountName(profileName);
      setFeedback({ kind: 'success', text: 'Đã cập nhật tên tài khoản.' });
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Không thể cập nhật tên tài khoản.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (newPassword.length < 8) {
      setFeedback({ kind: 'error', text: 'Mật khẩu mới cần có ít nhất 8 ký tự.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ kind: 'error', text: 'Mật khẩu xác nhận chưa khớp. Vui lòng kiểm tra lại.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await updateAccountPassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setFeedback({ kind: 'success', text: 'Đã đổi mật khẩu thành công.' });
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Không thể đổi mật khẩu lúc này.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await signOutAccount();
    } catch {
      setFeedback({ kind: 'error', text: 'Không thể đăng xuất lúc này. Vui lòng thử lại.' });
      setBusy(false);
    }
  }

  function handleSelectLearner(id: string) {
    if (id === account.learnerId) return;
    window.dispatchEvent(new CustomEvent('select-learner', { detail: id }));
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Hồ sơ & Tài khoản"
      id="profile-account-title"
      className="profile-account-dialog"
      dataAttribute="data-profile-account-dialog"
    >
      <div className="profile-tabs" role="tablist" aria-label="Quản lý hồ sơ và tài khoản">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'learners'}
          className={tab === 'learners' ? 'is-active' : ''}
          onClick={() => { setTab('learners'); setFeedback(null); }}
        >
          Hồ sơ bé
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'account'}
          className={tab === 'account' ? 'is-active' : ''}
          onClick={() => { setTab('account'); setFeedback(null); }}
        >
          Tài khoản
        </button>
      </div>

      {feedback && (
        <p className={`profile-feedback profile-feedback--${feedback.kind}`} role="status">
          {feedback.text}
        </p>
      )}

      {tab === 'learners' ? (
        <div className="profile-section-stack">
          <section className="profile-card" aria-labelledby="learner-list-heading">
            <h3 id="learner-list-heading">Danh sách hồ sơ bé</h3>
            <ul className="learner-list">
              {account.choices.map(item => {
                const isCurrent = item.id === account.learnerId;
                return (
                  <li key={item.id} className={`learner-list__item${isCurrent ? ' is-current' : ''}`}>
                    <span className="learner-list__avatar" aria-hidden="true">
                      {initialsFor(item.display_name || '')}
                    </span>
                    <div className="learner-list__info">
                      <strong>{item.display_name}</strong>
                      <span>{item.grade ? `Lớp ${item.grade}` : 'Chưa cập nhật lớp'}</span>
                    </div>
                    {isCurrent ? (
                      <span className="learner-list__badge">Đang học</span>
                    ) : (
                      <button
                        type="button"
                        className="profile-inline-btn"
                        disabled={busy}
                        onClick={() => handleSelectLearner(item.id)}
                      >
                        Chọn bé
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {canManageLearner && (
            <section className="profile-card" aria-labelledby="edit-learner-heading">
              <h3 id="edit-learner-heading">Chỉnh sửa hồ sơ đang chọn</h3>
              <form className="profile-form" onSubmit={handleUpdateLearner}>
                <div className="profile-form__row">
                  <label>
                    Tên bé
                    <input
                      name="editDisplayName"
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      required
                      maxLength={100}
                      placeholder="Nhập tên bé"
                    />
                  </label>
                  <label>
                    Lớp
                    <select
                      name="editGrade"
                      value={editGrade}
                      onChange={e => setEditGrade(e.target.value)}
                    >
                      <option value="">Chưa chọn lớp</option>
                      {GRADES.map(g => (
                        <option key={g} value={g}>{`Lớp ${g}`}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <button className="button button--primary profile-form__submit" type="submit" disabled={busy}>
                  {busy ? 'Đang lưu...' : 'Lưu thông tin bé'}
                </button>
              </form>
            </section>
          )}

          <section className="profile-card" aria-labelledby="add-learner-heading">
            <h3 id="add-learner-heading">Thêm hồ sơ bé mới</h3>
            <form className="profile-form" onSubmit={handleCreateLearner}>
              <div className="profile-form__row">
                <label>
                  Tên bé mới
                  <input
                    name="newDisplayName"
                    value={newName}
                    onChange={e => setNewName(e.target.value)}
                    required
                    maxLength={100}
                    placeholder="Ví dụ: Bé Minh"
                  />
                </label>
                <label>
                  Lớp
                  <select
                    name="newGrade"
                    value={newGrade}
                    onChange={e => setNewGrade(e.target.value)}
                  >
                    <option value="">Chưa chọn lớp</option>
                    {GRADES.map(g => (
                      <option key={g} value={g}>{`Lớp ${g}`}</option>
                    ))}
                  </select>
                </label>
              </div>
              <button className="button button--secondary profile-form__submit" type="submit" disabled={busy}>
                {busy ? 'Đang tạo...' : 'Tạo hồ sơ bé mới'}
              </button>
            </form>
          </section>
        </div>
      ) : (
        <div className="profile-section-stack">
          <section className="profile-card" aria-labelledby="account-info-heading">
            <h3 id="account-info-heading">Thông tin tài khoản</h3>
            {account.email && (
              <p className="profile-email">
                Email đăng nhập: <strong>{account.email}</strong>
              </p>
            )}
            <form className="profile-form" onSubmit={handleUpdateAccountName}>
              <label>
                Họ và tên tài khoản
                <input
                  name="accountFullName"
                  value={profileName}
                  onChange={e => setProfileName(e.target.value)}
                  required
                  maxLength={150}
                  placeholder="Nhập họ và tên phụ huynh"
                />
              </label>
              <button className="button button--primary profile-form__submit" type="submit" disabled={busy}>
                {busy ? 'Đang lưu...' : 'Cập nhật tên tài khoản'}
              </button>
            </form>
          </section>

          <section className="profile-card" aria-labelledby="account-password-heading">
            <h3 id="account-password-heading">Đổi mật khẩu</h3>
            <form className="profile-form" onSubmit={handleUpdatePassword}>
              <label>
                Mật khẩu mới
                <input
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="Ít nhất 8 ký tự"
                />
              </label>
              <label>
                Xác nhận mật khẩu mới
                <input
                  name="confirmNewPassword"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="Nhập lại mật khẩu mới"
                />
              </label>
              <button className="button button--secondary profile-form__submit" type="submit" disabled={busy}>
                {busy ? 'Đang cập nhật...' : 'Đổi mật khẩu'}
              </button>
            </form>
          </section>

          <div className="profile-signout-row">
            <button type="button" className="profile-signout-btn" disabled={busy} onClick={handleSignOut}>
              Đăng xuất khỏi tài khoản
            </button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
