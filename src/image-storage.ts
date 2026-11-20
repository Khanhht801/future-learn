import { supabase } from './supabase';

export const IMAGE_BUCKET = 'futurelearn';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const extensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

/** Upload public website images using the signed-in user's Storage permissions. */
export async function uploadImage(file: File) {
  if (!supabase) throw new Error('Chưa cấu hình kết nối Supabase.');
  if (!Object.hasOwn(extensions, file.type)) throw new Error('Chỉ hỗ trợ ảnh JPG, PNG, WebP hoặc GIF.');
  const extension = extensions[file.type];
  if (!file.size || file.size > MAX_IMAGE_BYTES) {
    throw new Error('Ảnh phải có dung lượng lớn hơn 0 và không quá 5 MB.');
  }

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error('Vui lòng đăng nhập trước khi tải ảnh.');

  const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
  const { data, error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, {
    contentType: file.type,
    cacheControl: '3600',
    upsert: false,
  });
  if (error) throw error;

  const { data: { publicUrl } } = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(data.path);
  return { bucket: IMAGE_BUCKET, path: data.path, publicUrl };
}

/** Pass the path returned by uploadImage, not a full public URL. */
export async function deleteImage(path: string) {
  if (!supabase) throw new Error('Chưa cấu hình kết nối Supabase.');
  const { error } = await supabase.storage.from(IMAGE_BUCKET).remove([path]);
  if (error) throw error;
}
