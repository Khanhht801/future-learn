import { useState, type FormEvent } from 'react';
import type { useSectionMotion } from '../../hooks/useSectionMotion';
import { trainingPrograms } from '../../data/landing';

const inputFields = [
  { id: 'consultation-name', name: 'full_name', type: 'text', autoComplete: 'name', label: 'Họ và tên', error: 'Vui lòng nhập họ và tên.' },
  { id: 'consultation-phone', name: 'phone_number', type: 'tel', autoComplete: 'tel', label: 'Số điện thoại', error: 'Vui lòng nhập đúng 10 chữ số điện thoại.' },
  { id: 'consultation-class', name: 'consultation_class', type: 'text', autoComplete: 'off', label: 'Lớp cần tư vấn', error: 'Vui lòng nhập lớp cần tư vấn.' },
];

const fieldIdByName: Record<string, string> = {
  full_name: 'consultation-name',
  phone_number: 'consultation-phone',
  consultation_class: 'consultation-class',
  channel: 'consultation-channel',
};

const errorMessages: Record<string, string> = Object.fromEntries([
  ...inputFields.map(field => [field.id, field.error]),
  ['consultation-channel', 'Vui lòng chọn nơi bố mẹ biết đến FutureLearn.'],
]);

type MotionProps = ReturnType<typeof useSectionMotion>['props'];
type FormControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function isFormControl(target: EventTarget): target is FormControl {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement
  );
}

function consultationEndpoint() {
  const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
  return `${base}/api/consultations`;
}

export function ConsultationForm({
  motionProps,
  extended = false,
  defaultProgram = '',
  submitLabel = 'Đăng ký ngay!',
  surface = 'orange',
}: {
  motionProps?: MotionProps;
  extended?: boolean;
  defaultProgram?: string;
  submitLabel?: string;
  surface?: 'orange' | 'light';
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState('');
  const [statusKind, setStatusKind] = useState<'idle' | 'success' | 'error'>('idle');
  const [pending, setPending] = useState(false);

  const wrapProps = (className: string, variant: 'rise' | 'pop', order: number) =>
    motionProps ? motionProps(className, variant, order) : { className };

  function validateField(field: FormControl) {
    const id = field.id;
    if (!errorMessages[id]) return;
    const message = field.checkValidity() ? '' : errorMessages[id];
    setErrors(previous => ({ ...previous, [id]: message }));
  }

  function handleInput(event: FormEvent<HTMLFormElement>) {
    const field = event.target;
    if (!isFormControl(field)) return;
    if (field.id === 'consultation-phone') field.value = field.value.replace(/\D/g, '').slice(0, 10);
    if (errors[field.id]) validateField(field);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const form = event.currentTarget;
    const fields = Array.from(form.elements).filter(isFormControl).filter(f => Boolean(errorMessages[f.id]));
    const nextErrors = Object.fromEntries(fields.map(field => [field.id, field.checkValidity() ? '' : errorMessages[field.id]]));
    setErrors(nextErrors);
    const firstInvalid = fields.find(field => nextErrors[field.id]);
    if (firstInvalid) {
      setStatusKind('error');
      setStatus('Vui lòng kiểm tra lại các thông tin còn thiếu.');
      firstInvalid.focus();
      return;
    }

    const formData = new FormData(form);
    const rawClass = String(formData.get('consultation_class') ?? '').trim();
    const selectedProgram = String(formData.get('program') ?? defaultProgram).trim();
    const note = String(formData.get('note') ?? '').trim();
    const combinedClass = [rawClass, selectedProgram, note].filter(Boolean).join(' · ').slice(0, 100);

    const payload = {
      full_name: String(formData.get('full_name') ?? '').trim(),
      phone_number: String(formData.get('phone_number') ?? '').replace(/\D/g, ''),
      consultation_class: combinedClass,
      channel: String(formData.get('channel') ?? '').trim(),
    };

    setPending(true);
    setStatus('');
    setStatusKind('idle');
    try {
      const response = await fetch(consultationEndpoint(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.ok !== true) {
        if (result?.errors && typeof result.errors === 'object') {
          const mapped: Record<string, string> = {};
          for (const [name, message] of Object.entries(result.errors)) {
            const id = fieldIdByName[name];
            if (id && typeof message === 'string') mapped[id] = message;
          }
          if (Object.keys(mapped).length) setErrors(previous => ({ ...previous, ...mapped }));
        }
        setStatusKind('error');
        setStatus(result?.message || 'Không thể gửi yêu cầu tư vấn lúc này. Vui lòng thử lại sau.');
        return;
      }
      form.reset();
      setErrors({});
      setStatusKind('success');
      setStatus(result.message || 'Cảm ơn bố mẹ! Yêu cầu tư vấn đã được ghi nhận, FutureLearn sẽ liên hệ sớm nhất.');
    } catch {
      setStatusKind('error');
      setStatus('Không thể kết nối hệ thống tiếp nhận tư vấn. Vui lòng thử lại sau.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className={`consultation-form${surface === 'light' ? ' consultation-form--light' : ''}`}
      data-consultation-form
      noValidate
      onSubmit={handleSubmit}
      onChange={handleInput}
      onBlur={event => { if (isFormControl(event.target)) validateField(event.target); }}
    >
      {inputFields.map((field, index) => (
        <div key={field.id} {...wrapProps('consultation-form__field', 'rise', index + 1)}>
          <label className="visually-hidden" htmlFor={field.id}>{field.label}</label>
          <input
            id={field.id} name={field.name} type={field.type} autoComplete={field.autoComplete}
            placeholder={field.label} required aria-describedby={`${field.id}-error`}
            aria-invalid={errors[field.id] === undefined ? undefined : Boolean(errors[field.id])}
            {...(field.type === 'tel' ? { inputMode: 'numeric', pattern: '[0-9]{10}', minLength: 10, maxLength: 10 } as const : {})}
          />
          <span id={`${field.id}-error`} className="consultation-form__error" data-error-for={field.id}>{errors[field.id]}</span>
        </div>
      ))}

      {extended && (
        <div {...wrapProps('consultation-form__field consultation-form__field--select', 'rise', 4)}>
          <label className="visually-hidden" htmlFor="consultation-program">Chương trình quan tâm</label>
          <select id="consultation-program" name="program" defaultValue={defaultProgram}>
            <option value="">Chương trình quan tâm (không bắt buộc)</option>
            {trainingPrograms.map(program => (
              <option key={program.id} value={program.title}>{program.title}</option>
            ))}
          </select>
          <i className="fa-solid fa-angle-down" aria-hidden="true" />
        </div>
      )}

      <div {...wrapProps('consultation-form__field consultation-form__field--select', 'rise', extended ? 5 : 4)}>
        <label className="visually-hidden" htmlFor="consultation-channel">Bố mẹ biết đến FutureLearn qua đâu?</label>
        <select id="consultation-channel" name="channel" required defaultValue="" aria-describedby="consultation-channel-error" aria-invalid={errors['consultation-channel'] === undefined ? undefined : Boolean(errors['consultation-channel'])}>
          <option value="" disabled>Bố mẹ biết đến FutureLearn qua đâu?</option>
          <option value="ambassador">Đại sứ</option>
          <option value="advertising">Quảng cáo</option>
          <option value="school">Nhà trường</option>
          <option value="other">Khác</option>
        </select>
        <i className="fa-solid fa-angle-down" aria-hidden="true" />
        <span id="consultation-channel-error" className="consultation-form__error" data-error-for="consultation-channel">{errors['consultation-channel']}</span>
      </div>

      {extended && (
        <div {...wrapProps('consultation-form__field', 'rise', 6)}>
          <label className="visually-hidden" htmlFor="consultation-note">Nhu cầu tư vấn</label>
          <textarea
            id="consultation-note"
            name="note"
            rows={3}
            maxLength={200}
            placeholder="Nhu cầu tư vấn cụ thể (ví dụ: luyện phát âm, ôn thi lớp 10, IELTS...)"
          />
        </div>
      )}

      <button {...wrapProps('consultation-form__submit', 'pop', extended ? 7 : 5)} type="submit" disabled={pending}>
        {pending ? 'Đang gửi...' : submitLabel}
      </button>

      {extended && (
        <p className="consultation-form__privacy">
          <i className="fa-solid fa-shield-halved" aria-hidden="true" />
          Thông tin cá nhân của bố mẹ chỉ dùng để tư vấn lộ trình học tập tại FutureLearn và được bảo mật.
        </p>
      )}

      <p
        className={`consultation-form__status${statusKind !== 'idle' ? ` is-${statusKind}` : ''}`}
        data-consultation-status
        aria-live="polite"
      >
        {status}
      </p>
    </form>
  );
}
