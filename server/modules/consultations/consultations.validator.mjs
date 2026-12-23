/** Public consultation fields, aligned with the existing database constraints. */
export const ALLOWED_CHANNELS = new Set(['ambassador', 'advertising', 'school', 'other']);

export function validateConsultationPayload(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, errors: { _form: 'Dữ liệu gửi lên không hợp lệ.' } };
  }

  const errors = {};
  const fullName = typeof input.full_name === 'string' ? input.full_name.trim() : '';
  const phoneNumber = typeof input.phone_number === 'string' ? input.phone_number.replace(/\D/g, '') : '';
  const consultationClass = typeof input.consultation_class === 'string' ? input.consultation_class.trim() : '';
  const channel = typeof input.channel === 'string' ? input.channel.trim() : '';

  if (!fullName || [...fullName].length > 150) {
    errors.full_name = 'Vui lòng nhập họ và tên (tối đa 150 ký tự).';
  }
  if (!/^[0-9]{10}$/.test(phoneNumber)) {
    errors.phone_number = 'Vui lòng nhập đúng 10 chữ số điện thoại.';
  }
  if (!consultationClass || [...consultationClass].length > 100) {
    errors.consultation_class = 'Vui lòng nhập lớp cần tư vấn (tối đa 100 ký tự).';
  }
  if (!ALLOWED_CHANNELS.has(channel)) {
    errors.channel = 'Vui lòng chọn nơi bố mẹ biết đến FutureLearn.';
  }
  // This public endpoint does not authenticate a profile supplied by the caller.
  if (input.profile_id != null) {
    errors.profile_id = 'Không được chỉ định hồ sơ tài khoản trong biểu mẫu công khai.';
  }

  if (Object.keys(errors).length) return { valid: false, errors };
  return {
    valid: true,
    data: {
      full_name: fullName,
      phone_number: phoneNumber,
      consultation_class: consultationClass,
      channel,
    },
  };
}
