import { createClient } from '@supabase/supabase-js';

/** Shared authentication and permission middleware, assembled once at startup. */
export function createSecurity({ env = {}, authClient } = {}) {
  const permissions = {
    'consultations:read': new Set(
      (env.CONSULTATION_MANAGER_IDS || '').split(',').map(id => id.trim()).filter(Boolean),
    ),
  };
  const client = authClient || (
    env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY
      ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        })
      : null
  );

  async function authenticate(req, res, next) {
    const token = /^Bearer\s+(\S+)$/i.exec(req.get('Authorization') || '')?.[1];
    if (!token) {
      return res.status(401).json({ ok: false, message: 'Vui lòng đăng nhập.' });
    }
    if (!client) {
      return res.status(503).json({ ok: false, message: 'Chưa cấu hình dịch vụ xác thực.' });
    }
    const { data, error } = await client.auth.getUser(token);
    if (error?.status >= 500) {
      return res.status(503).json({ ok: false, message: 'Dịch vụ xác thực đang tạm gián đoạn.' });
    }
    if (error || !data?.user) {
      return res.status(401).json({ ok: false, message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
    }
    req.user = data.user;
    next();
  }

  function requirePermission(permission) {
    return (req, res, next) => {
      if (!req.user) return res.status(401).json({ ok: false, message: 'Vui lòng đăng nhập.' });
      if (!permissions[permission]?.has(req.user.id)) {
        return res.status(403).json({ ok: false, message: 'Bạn không có quyền thực hiện thao tác này.' });
      }
      next();
    };
  }

  return { authenticate, requirePermission };
}
