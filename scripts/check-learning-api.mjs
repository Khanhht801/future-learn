import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function verifyLearningApi(client) {
  if (!(await client.query("SELECT to_regprocedure('public.ensure_default_learner()') IS NOT NULL AS ready")).rows[0].ready) return;
  await client.query('SAVEPOINT learning_api_check');
  try {
    const owner = randomUUID(), stranger = randomUUID();
    for (const id of [owner, stranger]) await client.query('INSERT INTO auth.users(id,email) VALUES ($1,$2)', [id, `${id}@example.invalid`]);
    const activities = (await client.query(`SELECT a.* FROM public.activities a JOIN public.lessons l ON l.id=a.lesson_id
      JOIN public.units u ON u.id=l.unit_id JOIN public.subjects s ON s.id=u.subject_id
      WHERE s.slug='english' AND u.slug='animals' AND l.slug='animals'`)).rows;
    const learn = activities.find(a => a.kind === 'vocabulary');
    const quiz = activities.find(a => a.kind === 'quiz');
    const words = (await client.query('SELECT slug FROM public.vocabulary_items WHERE lesson_id=$1 ORDER BY position,slug', [learn.lesson_id])).rows.map(r => r.slug);
    const badge = (await client.query("SELECT id FROM public.badge_definitions WHERE slug='first-words'")).rows[0].id;
    const addition = (await client.query("SELECT id FROM public.activities WHERE settings->>'route'='dashboard/math/?lesson=addition'")).rows[0].id;
    async function role(name, id) {
      assert(['postgres', 'authenticated', 'anon'].includes(name));
      await client.query(`SET LOCAL ROLE ${name}`);
      await client.query("SELECT set_config('request.jwt.claim.sub',$1,true)", [id || '']);
    }
    async function reject(sql, args, code = '22023') {
      await client.query('SAVEPOINT reject_rpc');
      let error;
      try { await client.query(sql, args); } catch (caught) { error = caught; }
      await client.query('ROLLBACK TO SAVEPOINT reject_rpc');
      await client.query('RELEASE SAVEPOINT reject_rpc');
      assert(error); assert.equal(error.code, code);
    }
    await role('authenticated', owner);
    const learner = (await client.query('SELECT public.ensure_default_learner() AS id')).rows[0].id;
    assert.equal((await client.query('SELECT public.ensure_default_learner() AS id')).rows[0].id, learner);
    await reject('SELECT public.claim_learning_badge($1,$2)', [learner, badge]);
    await reject('SELECT public.save_vocabulary_learning($1,$2,$3,$4)', [learner, learn.id, ['invalid-word'], words[0]]);
    await client.query('SELECT public.save_vocabulary_learning($1,$2,$3,$4)', [learner, learn.id, words, words[0]]);
    await client.query('SELECT public.save_vocabulary_learning($1,$2,$3,$4)', [learner, learn.id, words, words[1]]);
    assert.equal((await client.query('SELECT count(*)::int AS n FROM public.reward_events WHERE learner_id=$1', [learner])).rows[0].n, 1);
    assert.equal((await client.query('SELECT count(*)::int AS n FROM public.vocabulary_progress WHERE learner_id=$1', [learner])).rows[0].n, 10);
    const answers = words.map((word, i) => ({ word, choice: i < 8 ? word : words[(i + 1) % words.length] }));
    const request = randomUUID();
    for (let i = 0; i < 2; i++) assert.equal((await client.query('SELECT public.submit_vocabulary_attempt($1,$2,$3,$4) AS score', [learner, quiz.id, JSON.stringify(answers), request])).rows[0].score, 8);
    await reject('SELECT public.submit_vocabulary_attempt($1,$2,$3,$4)', [learner, quiz.id, JSON.stringify([answers[0]]), randomUUID()]);
    assert.equal((await client.query('SELECT count(*)::int AS n FROM public.exercise_attempts WHERE learner_id=$1', [learner])).rows[0].n, 1);
    assert.equal((await client.query('SELECT public.submit_addition_attempt($1,$2,13,$3) AS score', [learner, addition, randomUUID()])).rows[0].score, 1);
    await client.query('SELECT public.claim_learning_badge($1,$2)', [learner, badge]);
    await client.query('SELECT public.claim_learning_badge($1,$2)', [learner, badge]);
    assert.equal((await client.query('SELECT count(*)::int AS n FROM public.learner_badges WHERE learner_id=$1', [learner])).rows[0].n, 1);
    await reject('SELECT public.save_mission_progress($1,$2)', [learner, [0, 1, 0, 0, 0, 0]]);
    await client.query('SELECT public.save_mission_progress($1,$2)', [learner, [10, 2, 0, 0, 0, 0]]);
    await client.query('SELECT public.save_mission_progress($1,$2)', [learner, [1, 0, 0, 0, 0, 0]]);
    assert.equal((await client.query(`SELECT (p.resume_state->>'completed_questions')::int AS score FROM public.activity_progress p
      JOIN public.activities a ON a.id=p.activity_id WHERE p.learner_id=$1 AND a.slug='mission-1'`, [learner])).rows[0].score, 10);
    await role('authenticated', stranger);
    await reject('SELECT public.submit_addition_attempt($1,$2,13,$3)', [learner, addition, randomUUID()], '42501');
    await reject('SELECT public.save_vocabulary_learning($1,$2,$3,$4)', [learner, learn.id, words, words[0]], '42501');
    await reject('SELECT public.submit_vocabulary_attempt($1,$2,$3,$4)', [learner, quiz.id, JSON.stringify(answers), request], '42501');
    await reject('SELECT public.save_mission_progress($1,$2)', [learner, [1, 0, 0, 0, 0, 0]], '42501');
    await reject('SELECT public.claim_learning_badge($1,$2)', [learner, badge], '42501');
    await role('anon');
    await reject('SELECT public.ensure_default_learner()', [], '42501');
    console.log('Verified learning API: default learner idempotency; word validation; server grading; repeated submissions/rewards/claims; monotonic mission progress; cross-account denial.');
  } finally {
    await client.query('ROLLBACK TO SAVEPOINT learning_api_check');
    await client.query('RELEASE SAVEPOINT learning_api_check');
  }
}
