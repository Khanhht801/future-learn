import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { loadEnv } from 'vite';
import sharp from 'sharp';

const mode = process.argv[2] || 'preview';
if (!['preview', 'upload', 'verify'].includes(mode)) throw new Error('Use preview, upload or verify');
const env = { ...loadEnv('development', process.cwd(), ''), ...process.env };
const bucket = 'futurelearn';
const prefix = 'website-assets-20261120';
const manifestFile = 'supabase/website-images.json';
const reportFile = 'supabase/WEBSITE-IMAGES.md';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const types = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
const url = new URL(env.VITE_SUPABASE_URL);
if (url.protocol !== 'https:' || !url.hostname.endsWith('.supabase.co')) throw new Error('Expected a Supabase HTTPS project URL');
const base = `${url.origin}/storage/v1/object/public/${bucket}/`;

async function prepare() {
  const sources = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(source =>
    /\.(png|jpe?g|webp|gif|svg)$/i.test(source)
    && (/^public-home\/images\//.test(source) || /^dashboard\/.*\/assets\//.test(source)
      || /^dashboard\/assets\//.test(source) || ['logo.png', 'favicon.png'].includes(source)));
  const files = [];
  for (const source of sources.sort()) {
    const original = await readFile(source);
    const convertedFromSvg = source.endsWith('.svg');
    const body = convertedFromSvg ? await sharp(original, { density: 144 }).png().toBuffer() : original;
    const storagePath = `${prefix}/${source}${convertedFromSvg ? '.png' : ''}`;
    const extension = storagePath.split('.').at(-1).toLowerCase();
    if (!body.length || body.length > 5242880 || !types[extension]) throw new Error(`Unsupported image or size: ${source}`);
    files.push({ body, image: { source, storagePath, publicUrl: base + storagePath.split('/').map(encodeURIComponent).join('/'),
      bytes: body.length, sha256: hash(body), contentType: types[extension], convertedFromSvg, status: 'prepared' } });
  }
  if (!files.length) throw new Error('No project images found');
  return files;
}

async function verify(image) {
  // Public GET deliberately has no credentials: confirms the URL works for visitors.
  if (image.publicUrl !== base + image.storagePath.split('/').map(encodeURIComponent).join('/')) throw new Error(`Unexpected public URL: ${image.source}`);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(image.publicUrl, { signal: AbortSignal.timeout(45000) });
      if (!response.ok) throw new Error(`Public download returned HTTP ${response.status}`);
      if (response.headers.get('content-type')?.split(';')[0] !== image.contentType) throw new Error('Public download has unexpected MIME type');
      const body = Buffer.from(await response.arrayBuffer());
      if (body.length !== image.bytes || hash(body) !== image.sha256) throw new Error('Public image bytes differ from the prepared image');
      image.status = 'verified';
      return;
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
}

async function save(manifest) {
  await writeFile(manifestFile, JSON.stringify(manifest, null, 2) + '\n');
  const verified = manifest.images.filter(image => image.status === 'verified').length;
  const rows = manifest.images.map(image => `| \`${image.source}\` | ${image.convertedFromSvg ? 'PNG từ SVG' : image.contentType.replace('image/', '').toUpperCase()} | ${image.status} | [Mở ảnh](${image.publicUrl}) |`);
  await writeFile(reportFile, `# Ảnh website trên Supabase Storage\n\nBucket: \`${bucket}\`. Thư mục: \`${prefix}\`. Đã xác minh tải công khai: **${verified}/${manifest.images.length}**.\n\n`
    + 'Ảnh PNG/JPG/WebP/GIF giữ nguyên nội dung. SVG được xuất thành PNG ở mật độ 144 dpi để phù hợp giới hạn MIME của bucket. Cấu trúc thư mục gốc được giữ dưới thư mục bản tải lên.\n\n'
    + 'Script tải qua Storage API bằng khóa máy chủ trong môi trường riêng; không ghi đè tệp có sẵn. Mỗi URL được tải lại không kèm khóa, kiểm tra MIME, dung lượng và SHA-256. Website hiện vẫn dùng đường dẫn ảnh cục bộ.\n\n'
    + '| Ảnh trong dự án | Định dạng trên Storage | Trạng thái | URL công khai |\n| --- | --- | --- | --- |\n' + rows.join('\n') + '\n');
}

async function main() {
  let manifest, files;
  if (mode === 'verify') {
    manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
    if (manifest.bucket !== bucket || manifest.prefix !== prefix) throw new Error('Unexpected image manifest destination');
    files = manifest.images.map(image => ({ image }));
  } else {
    files = await prepare();
    manifest = { bucket, prefix, images: files.map(file => file.image) };
  }
  console.log(`Prepared ${files.length} images (${files.filter(file => file.image.convertedFromSvg).length} converted SVGs).`);
  if (mode === 'preview') {
    console.log(`Destination: ${url.origin}/${bucket}/${prefix}; no upload performed.`);
    return;
  }

  let client;
  if (mode === 'upload') {
    const key = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
    if (!key) throw new Error('Add SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY to .env.local (never VITE_)');
    client = createClient(url.origin, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: config, error } = await client.storage.getBucket(bucket);
    if (error) throw new Error(`Cannot access destination bucket (HTTP ${error.statusCode || 'unknown'}); check server key`);
    if (!config.public) throw new Error('Destination bucket must be public');
    for (const { image } of files) {
      if (config.file_size_limit && image.bytes > Number(config.file_size_limit)) throw new Error(`Bucket size limit exceeded: ${image.source}`);
      if (config.allowed_mime_types?.length && !config.allowed_mime_types.includes(image.contentType)) throw new Error(`Bucket MIME type denied: ${image.source}`);
    }
  }

  let next = 0, completed = 0;
  const failures = [];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < files.length) {
      const { image, body } = files[next++];
      try {
        if (client) {
          const { error } = await client.storage.from(bucket).upload(image.storagePath, body, {
            contentType: image.contentType, cacheControl: '3600', upsert: false,
          });
          // Existing files are accepted only if public bytes match exactly.
          if (error && !['409', '400'].includes(String(error.statusCode))) throw new Error(`Upload returned HTTP ${error.statusCode || 'unknown'}`);
          if (error && String(error.statusCode) === '400' && error.message !== 'The resource already exists') throw new Error('Upload rejected by Storage API');
        }
        await verify(image);
        delete image.error;
      } catch (error) {
        image.status = 'failed';
        image.error = error.message;
        failures.push(image.source);
      }
      completed++;
      if (completed % 10 === 0 || completed === files.length) console.log(`Checked ${completed}/${files.length}; failures: ${failures.length}`);
    }
  }));
  await save(manifest);
  if (failures.length) throw new Error(`${failures.length} images failed; inspect ${manifestFile}`);
  console.log(`All ${files.length} public image URLs verified by SHA-256. Links: ${reportFile}`);
}

try { await main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
