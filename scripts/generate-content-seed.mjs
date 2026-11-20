import assert from 'node:assert/strict';
import { readFile, writeFile, access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

const destination = 'supabase/migrations/20261120160000_legacy_content_seed.sql';
const sqlString = value => `'${String(value).replaceAll("'", "''")}'`;
const json = value => `${sqlString(JSON.stringify(value))}::jsonb`;
const statements = [
  '-- Generated from the existing dashboard content by scripts/generate-content-seed.mjs.',
  '-- Catalog only: no demo users, progress, scores, rewards or badge claims.',
  '-- Existing rows are preserved. Seed identities use unique slugs, not random fixture IDs.',
  'BEGIN;',
  "SET LOCAL lock_timeout = '5s';",
  "SET LOCAL statement_timeout = '60s';",
  `ALTER TABLE public.vocabulary_items ADD COLUMN example_sentence text NOT NULL DEFAULT '' CHECK (char_length(example_sentence) <= 1000);`,
];
const append = sql => statements.push(sql);
const subjectId = slug => `(SELECT id FROM public.subjects WHERE slug=${sqlString(slug)})`;
const unitId = (subject, unit) => `(SELECT id FROM public.units WHERE subject_id=${subjectId(subject)} AND slug=${sqlString(unit)})`;
const lessonId = (subject, unit, lesson) => `(SELECT id FROM public.lessons WHERE unit_id=${unitId(subject, unit)} AND slug=${sqlString(lesson)})`;
const counts = { subjects: 0, units: 0, lessons: 0, activities: 0, vocabulary_items: 0, badge_definitions: 0 };

async function asset(base, relative) {
  const url = new URL(relative, `https://seed.invalid/${base}/`);
  assert.equal(url.origin, 'https://seed.invalid');
  const file = decodeURIComponent(url.pathname.slice(1));
  await access(resolve(file));
  return file;
}
function subject(slug, title, position) {
  append(`INSERT INTO public.subjects(slug,title,position,is_published) VALUES (${sqlString(slug)},${sqlString(title)},${position},true) ON CONFLICT (slug) DO NOTHING;`);
  counts.subjects++;
}
function unit(subject, slug, title, description, image, position, published) {
  append(`INSERT INTO public.units(subject_id,slug,title,description,image_path,position,is_published) VALUES (${subjectId(subject)},${sqlString(slug)},${sqlString(title)},${sqlString(description)},${image ? sqlString(image) : 'NULL'},${position},${published}) ON CONFLICT (subject_id,slug) DO NOTHING;`);
  counts.units++;
}
function lesson(subject, unit, slug, title, description, published) {
  append(`INSERT INTO public.lessons(unit_id,slug,title,description,is_published) VALUES (${unitId(subject, unit)},${sqlString(slug)},${sqlString(title)},${sqlString(description)},${published}) ON CONFLICT (unit_id,slug) DO NOTHING;`);
  counts.lessons++;
}
function activity(subject, unit, lesson, slug, title, kind, settings, position) {
  append(`INSERT INTO public.activities(lesson_id,slug,title,kind,settings,position,is_published) VALUES (${lessonId(subject,unit,lesson)},${sqlString(slug)},${sqlString(title)},${sqlString(kind)},${json(settings)},${position},true) ON CONFLICT (lesson_id,slug,content_version) DO NOTHING;`);
  counts.activities++;
}

const server = await createServer({ configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, watch: null } });
try {
  const [{ data: math }, { data: english }, mercury, { data: badges }] = await Promise.all([
    server.ssrLoadModule('/src/dashboard/data/math.ts'),
    server.ssrLoadModule('/src/dashboard/data/english.ts'),
    server.ssrLoadModule('/src/dashboard/data/mercury.ts'),
    server.ssrLoadModule('/src/dashboard/data/badges.ts'),
  ]);
  subject('math', 'Hành tinh Toán', 0);
  subject('english', 'Đảo tiếng Anh', 1);
  for (const [position, stage] of math.stages.entries()) {
    // Only Sao Thuy and the addition challenge have implemented exercises.
    unit('math', stage.id, stage.title, stage.planetName,
      await asset('dashboard/math', `./assets/planet-${stage.planet}.svg`), position,
      ['numbers', 'addition'].includes(stage.id));
  }
  lesson('math', 'numbers', 'numbers', 'Làm quen với số', 'Sáu nhiệm vụ khám phá Sao Thủy.', true);
  for (const item of math.lessons) {
    const stage = item.id === 'geometry' ? 'shapes' : 'addition';
    lesson('math', stage, item.id, item.title, `${item.description} ${item.detail}`, item.id === 'addition');
  }
  assert.equal(mercury.titles.length, 6);
  for (const [index, title] of mercury.titles.entries()) {
    activity('math', 'numbers', 'numbers', `mission-${index + 1}`, title, 'mission', {
      legacy_mission_index: index,
      hint: mercury.hints[index],
      question_count: mercury.questionTotals[index],
      route: 'dashboard/math/mercury/',
    }, index);
  }
  activity('math', 'addition', 'addition', 'practice', 'Thử thách phép cộng', 'practice', {
    question_count: 1, route: 'dashboard/math/?lesson=addition',
  }, 0);
  for (const [position, topic] of english.topics.entries()) {
    unit('english', topic.id, topic.title, topic.description,
      await asset('dashboard/english', topic.image), position, true);
    lesson('english', topic.id, topic.id, topic.title, topic.description, true);
    for (const [position, [slug, title, kind]] of [
      ['learn', 'Học từ vựng', 'vocabulary'],
      ['practice', 'Luyện tập', 'practice'],
      ['quiz', 'Kiểm tra', 'quiz'],
    ].entries()) {
      activity('english', topic.id, topic.id, slug, `${title}: ${topic.title}`, kind, {
        legacy_topic_id: topic.id, route: `dashboard/english/${topic.id}/`, question_count: topic.total,
      }, position);
    }
    const { words } = await server.ssrLoadModule(`/src/dashboard/data/${topic.id}.ts`);
    assert.equal(words.length, topic.total);
    assert.equal(new Set(words.map(word => word.id)).size, words.length);
    for (const [position, word] of words.entries()) {
      const image = await asset(`dashboard/english/${topic.id}`, word.image);
      append(`INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,image_path,example_sentence,position,is_published) VALUES (${lessonId('english',topic.id,topic.id)},${sqlString(word.id)},${sqlString(word.en)},${sqlString(word.vi)},${sqlString(image)},${sqlString(word.example)},${position},true) ON CONFLICT (lesson_id,slug) DO NOTHING;`);
      counts.vocabulary_items++;
    }
  }
  const metrics = {
    diligent: 'lessons_completed', vocabulary: 'words_learned', 'first-steps': 'lessons_completed',
    streak: 'consecutive_study_days', 'math-star': 'math_exercises_completed', explorer: 'units_completed',
    'first-words': 'words_learned', 'first-planet': 'math_units_completed', reading: 'words_learned',
    'streak-month': 'consecutive_study_days', 'math-master': 'math_exercises_completed', adventurer: 'units_completed',
  };
  for (const badge of badges.badges) {
    assert(metrics[badge.id]);
    const image = await asset('dashboard/badges', `./assets/${badge.image}.webp`);
    const criteria = { metric: metrics[badge.id], target: badge.target, unit: badge.unit, featured: badge.featured === true };
    append(`INSERT INTO public.badge_definitions(slug,title,description,image_path,criteria,is_published) VALUES (${sqlString(badge.id)},${sqlString(badge.name)},${sqlString(badge.description)},${sqlString(image)},${json(criteria)},true) ON CONFLICT (slug) DO NOTHING;`);
    counts.badge_definitions++;
  }
  append("NOTIFY pgrst, 'reload schema';");
  append('COMMIT;');
  const sql = `${statements.join('\n\n')}\n`;
  const existing = await readFile(destination, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (process.argv.includes('--check')) assert.equal(existing?.replace(/\r\n/g, '\n'), sql, 'Seed snapshot must match the legacy catalog');
  else if (existing !== null) assert.equal(existing.replace(/\r\n/g, '\n'), sql, 'Do not edit applied migrations; generate a new migration for changed content');
  else await writeFile(destination, sql, 'utf8');
  console.log(process.argv.includes('--check') ? 'Seed snapshot verified:' : 'Seed snapshot ready:', counts);
} finally {
  await server.close();
}
