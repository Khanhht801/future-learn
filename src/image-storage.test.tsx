import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteImage, uploadImage } from './image-storage';

const api = vi.hoisted(() => ({
  getUser: vi.fn(), upload: vi.fn(), getPublicUrl: vi.fn(), remove: vi.fn(), from: vi.fn(),
}));
vi.mock('./supabase', () => ({ supabase: {
  auth: { getUser: api.getUser }, storage: { from: api.from },
} }));

beforeEach(() => {
  vi.clearAllMocks();
  api.from.mockReturnValue(api);
  api.getUser.mockResolvedValue({ data: { user: { id: 'signed-in-user' } }, error: null });
  api.upload.mockImplementation(async (path: string) => ({ data: { path }, error: null }));
  api.getPublicUrl.mockImplementation((path: string) => ({ data: { publicUrl: `https://example.test/${path}` } }));
  api.remove.mockResolvedValue({ error: null });
});

describe('public image storage', () => {
  it('rejects unsupported, empty and oversized files before making requests', async () => {
    await expect(uploadImage(new File(['<svg/>'], 'image.svg', { type: 'image/svg+xml' }))).rejects.toThrow('Chỉ hỗ trợ');
    await expect(uploadImage(new File([], 'empty.png', { type: 'image/png' }))).rejects.toThrow('dung lượng');
    await expect(uploadImage(new File([new Uint8Array(5242881)], 'large.png', { type: 'image/png' }))).rejects.toThrow('5 MB');
    expect(api.getUser).not.toHaveBeenCalled();
    expect(api.upload).not.toHaveBeenCalled();
  });

  it('requires a verified signed-in user', async () => {
    api.getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(uploadImage(new File(['image'], 'photo.png', { type: 'image/png' }))).rejects.toThrow('đăng nhập');
    expect(api.upload).not.toHaveBeenCalled();
  });

  it('uses unique own-folder paths and a canonical extension instead of the supplied filename', async () => {
    const file = new File(['image'], '../photo.html', { type: 'image/jpeg' });
    const first = await uploadImage(file);
    const second = await uploadImage(file);
    expect(first.path).toMatch(/^signed-in-user\/[0-9a-f-]+\.jpg$/);
    expect(first.path).not.toBe(second.path);
    expect(first.bucket).toBe('futurelearn');
    expect(first.publicUrl).toBe(`https://example.test/${first.path}`);
    expect(api.from).toHaveBeenCalledWith('futurelearn');
    expect(api.upload).toHaveBeenCalledWith(first.path, file, {
      contentType: 'image/jpeg', cacheControl: '3600', upsert: false,
    });
  });

  it('propagates storage errors without returning an image URL', async () => {
    api.upload.mockResolvedValue({ data: null, error: new Error('Storage unavailable') });
    await expect(uploadImage(new File(['image'], 'photo.png', { type: 'image/png' }))).rejects.toThrow('Storage unavailable');
    expect(api.getPublicUrl).not.toHaveBeenCalled();
    api.remove.mockResolvedValue({ error: new Error('Delete failed') });
    await expect(deleteImage('signed-in-user/photo.png')).rejects.toThrow('Delete failed');
  });
});
