import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileAccountDialog } from './ProfileAccountDialog';

const mocks = vi.hoisted(() => ({
  account: {
    name: 'Bé An',
    initials: 'BA',
    stars: 45,
    learnerId: 'learner-1',
    role: 'owner',
    grade: 3,
    timezone: 'Asia/Bangkok',
    email: 'parent@example.com',
    profileName: 'Nguyễn Phụ Huynh',
    choices: [
      { id: 'learner-1', display_name: 'Bé An', grade: 3 },
      { id: 'learner-2', display_name: 'Bé Minh', grade: 1 },
    ],
  },
  createLearnerProfile: vi.fn(),
  updateLearnerProfile: vi.fn(),
  updateAccountName: vi.fn(),
  updateAccountPassword: vi.fn(),
  signOutAccount: vi.fn(),
}));

vi.mock('../lib/remote', () => mocks);

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ProfileAccountDialog', () => {
  it('lists learners, switches learner, edits current learner, and creates a new learner', async () => {
    mocks.updateLearnerProfile.mockResolvedValue(undefined);
    mocks.createLearnerProfile.mockResolvedValue('learner-3');
    const onClose = vi.fn();
    const selectListener = vi.fn();
    window.addEventListener('select-learner', selectListener);

    render(<ProfileAccountDialog open onClose={onClose} />);

    expect(screen.getByText('Bé An')).toBeTruthy();
    expect(screen.getByText('Bé Minh')).toBeTruthy();

    // Update current learner
    fireEvent.change(screen.getByLabelText('Tên bé'), { target: { value: 'Bé An Khang' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Lưu thông tin bé' }).closest('form')!);
    expect((await screen.findByRole('status')).textContent).toContain('Đã cập nhật thông tin hồ sơ người học.');
    expect(mocks.updateLearnerProfile).toHaveBeenCalledWith({
      learnerId: 'learner-1',
      displayName: 'Bé An Khang',
      grade: '3',
    });

    // Switch to another learner
    fireEvent.click(screen.getByRole('button', { name: 'Chọn bé' }));
    expect(selectListener).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledTimes(1);

    // Create new learner
    fireEvent.change(screen.getByLabelText('Tên bé mới'), { target: { value: 'Bé Bông' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Tạo hồ sơ bé mới' }).closest('form')!);
    await vi.waitFor(() =>
      expect(mocks.createLearnerProfile).toHaveBeenCalledWith({
        displayName: 'Bé Bông',
        grade: null,
      }),
    );

    window.removeEventListener('select-learner', selectListener);
  });

  it('updates account name, validates password confirmation, changes password, and signs out', async () => {
    mocks.updateAccountName.mockResolvedValue(undefined);
    mocks.updateAccountPassword.mockResolvedValue(undefined);
    mocks.signOutAccount.mockResolvedValue(undefined);

    render(<ProfileAccountDialog open onClose={() => {}} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Tài khoản' }));

    expect(screen.getByText('parent@example.com')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Họ và tên tài khoản'), { target: { value: 'Trần Văn Nam' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Cập nhật tên tài khoản' }).closest('form')!);
    expect((await screen.findByRole('status')).textContent).toBe('Đã cập nhật tên tài khoản.');
    expect(mocks.updateAccountName).toHaveBeenCalledWith('Trần Văn Nam');

    // Mismatched password
    fireEvent.change(screen.getByLabelText('Mật khẩu mới'), { target: { value: 'newpass123' } });
    fireEvent.change(screen.getByLabelText('Xác nhận mật khẩu mới'), { target: { value: 'otherpass123' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Đổi mật khẩu' }).closest('form')!);
    expect(screen.getByRole('status').textContent).toContain('chưa khớp');
    expect(mocks.updateAccountPassword).not.toHaveBeenCalled();

    // Matching password
    fireEvent.change(screen.getByLabelText('Xác nhận mật khẩu mới'), { target: { value: 'newpass123' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Đổi mật khẩu' }).closest('form')!);
    expect((await screen.findByRole('status')).textContent).toBe('Đã đổi mật khẩu thành công.');
    expect(mocks.updateAccountPassword).toHaveBeenCalledWith('newpass123');

    // Sign out
    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất khỏi tài khoản' }));
    await vi.waitFor(() => expect(mocks.signOutAccount).toHaveBeenCalledOnce());
  });
});
