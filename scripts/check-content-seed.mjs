import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function verifyContentSeed(client) {
  const seeded = await client.query("SELECT 1 FROM private.schema_migrations WHERE version='20261120160000_legacy_content_seed.sql'");
  if (!seeded.rowCount) return;
  const expected = {
    subjects: 2, units: 8, lessons: 6, activities: 16,
    vocabulary_items: 30, badge_definitions: 12,
  };
  const actual = {};
  for (const table of Object.keys(expected)) {
    actual[table] = (await client.query(`SELECT count(*)::int AS n FROM public.${table}`)).rows[0].n;
  }
  // Check the initial seed at deployment. This is deliberately separate from
  // schema verification so future additions to the catalog do not break migrations.
  for (const [table, count] of Object.entries(expected)) {
    assert(actual[table] >= count, `Missing seeded rows in ${table}`);
  }
  const topics = await client.query(`SELECT u.slug, count(v.id)::int AS words,
      count(v.id) FILTER (WHERE v.example_sentence <> '')::int AS examples
    FROM public.units u JOIN public.subjects s ON s.id=u.subject_id
    JOIN public.lessons l ON l.unit_id=u.id
    JOIN public.vocabulary_items v ON v.lesson_id=l.id
    WHERE s.slug='english' AND u.slug IN ('animals','fruit','colors') AND l.slug=u.slug
    GROUP BY u.slug ORDER BY u.slug`);
  assert.equal(topics.rowCount, 3);
  assert(topics.rows.every(row => row.words >= 10 && row.examples >= 10), 'All three topics need words and example sentences');
  assert.equal((await client.query(`SELECT count(*)::int AS n FROM public.vocabulary_items v
    JOIN public.lessons l ON l.id=v.lesson_id JOIN public.units u ON u.id=l.unit_id
    JOIN public.subjects s ON s.id=u.subject_id
    WHERE s.slug='english' AND u.slug IN ('fruit','colors') AND l.slug=u.slug AND v.slug='orange'`)).rows[0].n, 2, 'Shared word slugs must remain distinct across topics');
  assert.equal((await client.query(`SELECT count(*)::int AS n FROM public.activities a
    JOIN public.lessons l ON l.id=a.lesson_id JOIN public.units u ON u.id=l.unit_id
    JOIN public.subjects s ON s.id=u.subject_id
    WHERE s.slug='math' AND u.slug='numbers' AND l.slug='numbers'
    AND a.slug IN ('mission-1','mission-2','mission-3','mission-4','mission-5','mission-6') AND a.content_version=1`)).rows[0].n, 6);
  for (const table of ['subjects', 'units', 'lessons', 'activities', 'vocabulary_items', 'badge_definitions']) {
    const uniqueConstraints = (await client.query(`SELECT count(*)::int AS n FROM pg_constraint
      WHERE conrelid=$1::regclass AND contype='u'`, [`public.${table}`])).rows[0].n;
    assert(uniqueConstraints > 0, `Seed identities require a unique constraint on ${table}`);
  }
  await client.query('SAVEPOINT seed_idempotency_check');
  try {
    const wordId = (await client.query(`SELECT v.id FROM public.vocabulary_items v
      JOIN public.lessons l ON l.id=v.lesson_id JOIN public.units u ON u.id=l.unit_id
      JOIN public.subjects s ON s.id=u.subject_id
      WHERE s.slug='english' AND u.slug='animals' AND l.slug='animals' AND v.slug='cat'`)).rows[0].id;
    await client.query("UPDATE public.vocabulary_items SET meaning='Seed verification custom meaning' WHERE id=$1", [wordId]);
    const snapshot = await readFile('supabase/migrations/20261120160000_legacy_content_seed.sql', 'utf8');
    const inserts = snapshot.replace(/\r\n/g, '\n').match(/^INSERT INTO public\..+;$/gm);
    assert.equal(inserts?.length, 74);
    await client.query(inserts.join('\n'));
    assert.equal((await client.query('SELECT meaning FROM public.vocabulary_items WHERE id=$1', [wordId])).rows[0].meaning, 'Seed verification custom meaning', 'Reseeding must preserve existing edits');
    for (const [table, count] of Object.entries(actual)) {
      assert.equal((await client.query(`SELECT count(*)::int AS n FROM public.${table}`)).rows[0].n, count, 'Reseeding must not duplicate rows');
    }
  } finally {
    await client.query('ROLLBACK TO SAVEPOINT seed_idempotency_check');
    await client.query('RELEASE SAVEPOINT seed_idempotency_check');
  }
  await client.query('SAVEPOINT seed_publication_check');
  try {
    await client.query('SET LOCAL ROLE anon');
    const published = {};
    for (const table of Object.keys(expected)) {
      published[table] = (await client.query(`SELECT count(*)::int AS n FROM public.${table}`)).rows[0].n;
    }
    assert(published.subjects >= 2 && published.activities >= 16 && published.vocabulary_items >= 30 && published.badge_definitions >= 12);
    console.log('Verified legacy seed:', actual, 'Published:', published);
  } finally {
    await client.query('ROLLBACK TO SAVEPOINT seed_publication_check');
    await client.query('RELEASE SAVEPOINT seed_publication_check');
  }
}
