/**
 * Node.js HTTP API server for FutureLearn.
 *
 * Endpoints:
 *   GET  /api/health           - Server & PostgreSQL connectivity health check
 *   GET  /api/catalog/summary  - Published learning catalog counts from PostgreSQL
 *   POST /api/consultations    - Validated, rate-limited consultation request intake
 */
import http from 'node:http';
import { validateConsultationPayload } from './validation.mjs';
import { createRateLimiter } from './rate-limit.mjs';

const MAX_BODY_BYTES = 16 * 1024;

function sendJson(res, statusCode, body, extraHeaders = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(payload);
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', chunk => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        reject(Object.assign(new Error('Dữ liệu gửi lên quá lớn.'), { statusCode: 413 }));
        req.resume();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error('Dữ liệu JSON không hợp lệ.'), { statusCode: 400 }));
      }
    });

    req.on('error', err => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

export function createApiServer({
  db,
  corsOrigin = '',
  consultationLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 }),
}) {
  if (!db) throw new Error('createApiServer requires a db adapter.');

  return http.createServer(async (req, res) => {
    const corsHeaders = corsOrigin
      ? {
          'Access-Control-Allow-Origin': corsOrigin,
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        }
      : {};

    if (req.method === 'OPTIONS') {
      res.writeHead(204, corsHeaders);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    try {
      if (req.method === 'GET' && pathname === '/api/health') {
        const database = await db.checkHealth();
        return sendJson(res, 200, { ok: true, service: 'futurelearn-api', database }, corsHeaders);
      }

      if (req.method === 'GET' && pathname === '/api/catalog/summary') {
        const catalog = await db.getCatalogSummary();
        return sendJson(res, 200, { ok: true, catalog }, corsHeaders);
      }

      if (req.method === 'POST' && pathname === '/api/consultations') {
        const limit = consultationLimiter.check(getClientIp(req));
        if (!limit.allowed) {
          return sendJson(
            res,
            429,
            {
              ok: false,
              message: 'Bạn vừa gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.',
            },
            { ...corsHeaders, 'Retry-After': String(limit.retryAfterSec) },
          );
        }

        const body = await readJsonBody(req);
        const validation = validateConsultationPayload(body);
        if (!validation.valid) {
          return sendJson(
            res,
            400,
            {
              ok: false,
              message: 'Vui lòng kiểm tra lại các thông tin còn thiếu.',
              errors: validation.errors,
            },
            corsHeaders,
          );
        }

        const created = await db.insertConsultation(validation.data);
        return sendJson(
          res,
          201,
          {
            ok: true,
            id: created.id,
            status: created.status,
            created_at: created.created_at,
            message: 'Cảm ơn bố mẹ! Yêu cầu tư vấn đã được ghi nhận, FutureLearn sẽ liên hệ sớm nhất.',
          },
          corsHeaders,
        );
      }

      return sendJson(res, 404, { ok: false, message: 'Không tìm thấy endpoint.' }, corsHeaders);
    } catch (error) {
      const statusCode = error?.statusCode || 500;
      if (statusCode >= 500) {
        console.error(`API error on ${req.method} ${pathname}:`, error?.code || error?.message || error);
      }
      return sendJson(
        res,
        statusCode,
        {
          ok: false,
          message:
            statusCode < 500
              ? error.message
              : 'Hệ thống đang tạm gián đoạn. Vui lòng thử lại sau ít phút.',
        },
        corsHeaders,
      );
    }
  });
}
