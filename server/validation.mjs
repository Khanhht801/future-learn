/**
 * Input validation rules mirroring PostgreSQL CHECK constraints in
 * supabase/migrations/20261120150000_initial_learning_schema.sql.
 */
export const ALLOWED_CHANNELS = new Set(['ambassador', 'advertising', 'school', 'other']);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validateConsultationPayload(input) {
  const errors = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, errors: { _form: 'Dữ liệu gửi lên không hợp lệ.' } };
  }

  const fullName = typeof input.full_name === 'string' ? input.full_name.trim() : '';
  const phoneNumber = typeof input.phone_number === 'string' ? input.phone_number.replace(/\D/g, '') : '';
  const consultationClass = typeof input.consultation_class === 'string' ? input.consultation_class.trim() : '';
  const channel = typeof input.channel === 'string' ? input.channel.trim() : '';
  const profileId = typeof input.profile_id === 'string' && input.profile_id.trim() ? input.profile_id.trim() : null;

  if (!fullName || fullName.length > 150) {
    errors.full_name = 'Vui lòng nhập họ và tên (tối đa 150 ký tự).';
  }
  if (!/^[0-9]{10}$/.test(phoneNumber)) {
    errors.phone_number = 'Vui lòng nhập đúng 10 chữ số điện thoại.';
  }
  if (!consultationClass || consultationClass.length > 100) {
    errors.consultation_class = 'Vui lòng nhập lớp cần tư vấn (tối đa 100 ký tự).';
  }
  if (!ALLOWED_CHANNELS.has(channel)) {
    errors.channel = 'Vui lòng chọn nơi bố mẹ biết đến FutureLearn.';
  }
  if (profileId && !UUID_PATTERN.test(profileId)) {
    errors.profile_id = 'Mã hồ sơ không hợp lệ.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      profile_id: profileId,
      full_name: fullName,
      phone_number: phoneNumber,
      consultation_class: consultationClass,
      channel,
    },
  };
}
