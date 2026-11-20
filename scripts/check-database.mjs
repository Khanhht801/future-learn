import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export const applicationTables = [
  'profiles', 'learners', 'learner_memberships', 'subjects', 'units', 'lessons',
  'activities', 'vocabulary_items', 'activity_progress', 'exercise_attempts',
  'vocabulary_progress', 'reward_events', 'badge_definitions', 'learner_badges',
  'consultation_requests', 'learning_goals',
];

export async function verifyDatabase(client) {
  const rpcOnly = (await client.query("SELECT to_regprocedure('public.ensure_default_learner()') IS NOT NULL AS active")).rows[0].active;
  const tables = await client.query(`SELECT c.relname, c.relrowsecurity
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname = ANY($1::text[])`, [applicationTables]);
  assert.equal(tables.rowCount, 16, 'All 16 application tables must exist');
  assert(tables.rows.every(row => row.relrowsecurity), 'Every application table must enable RLS');
  assert.equal((await client.query("SELECT to_regclass('public.learning_sessions') IS NULL AS absent")).rows[0].absent, true);

  // Every fixture and permission test is rolled back, even on failure.
  await client.query('SAVEPOINT database_verification');
  try {
    const owner = randomUUID(), stranger = randomUUID(), guardian = randomUUID();
    for (const id of [owner, stranger, guardian]) {
      await client.query('INSERT INTO auth.users(id, email) VALUES ($1, $2)', [id, `db-check-${id}@example.invalid`]);
    }
    assert.equal((await client.query('SELECT count(*)::int AS n FROM public.profiles WHERE id = ANY($1::uuid[])', [[owner, stranger, guardian]])).rows[0].n, 3, 'Auth trigger provisions profiles');

    async function role(name, uid = null) {
      assert(['postgres', 'authenticated', 'anon', 'service_role'].includes(name));
      await client.query(`SET LOCAL ROLE ${name}`);
      await client.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [uid || '']);
    }
    async function rejects(sql, params, code) {
      await client.query('SAVEPOINT expected_failure');
      let error;
      try { await client.query(sql, params); } catch (caught) { error = caught; }
      await client.query('ROLLBACK TO SAVEPOINT expected_failure');
      await client.query('RELEASE SAVEPOINT expected_failure');
      assert(error, 'Expected SQL operation to fail');
      assert.equal(error.code, code);
    }

    const subject = (await client.query("INSERT INTO public.subjects(slug,title,is_published) VALUES ($1,'Database test',true) RETURNING id", [`test-${randomUUID()}`])).rows[0].id;
    const unit = (await client.query("INSERT INTO public.units(subject_id,slug,title,is_published) VALUES ($1,'test','Test',true) RETURNING id", [subject])).rows[0].id;
    const lesson = (await client.query("INSERT INTO public.lessons(unit_id,slug,title,is_published) VALUES ($1,'test','Test',true) RETURNING id", [unit])).rows[0].id;
    const activity = (await client.query("INSERT INTO public.activities(lesson_id,slug,title,kind,is_published) VALUES ($1,'test','Test','quiz',true) RETURNING id", [lesson])).rows[0].id;
    const word = (await client.query("INSERT INTO public.vocabulary_items(lesson_id,slug,word,meaning,is_published) VALUES ($1,'test','Cat','Meo',true) RETURNING id", [lesson])).rows[0].id;
    const badge = (await client.query("INSERT INTO public.badge_definitions(slug,title,is_published) VALUES ($1,'Test',true) RETURNING id", [`test-${randomUUID()}`])).rows[0].id;

    await role('authenticated', owner);
    const learner = (await client.query("SELECT public.create_learner('Database test', 3::smallint, 'Asia/Bangkok') AS id")).rows[0].id;
    assert.equal((await client.query('SELECT role FROM public.learner_memberships WHERE learner_id=$1', [learner])).rows[0].role, 'owner');
    if (rpcOnly) await role('service_role');
    await client.query('INSERT INTO public.activity_progress(learner_id,activity_id) VALUES ($1,$2)', [learner, activity]);
    await client.query('INSERT INTO public.vocabulary_progress(learner_id,vocabulary_item_id) VALUES ($1,$2)', [learner, word]);
    if (rpcOnly) await role('authenticated', owner);
    await client.query("INSERT INTO public.learning_goals(learner_id,metric,cadence,target) VALUES ($1,'words_learned','daily',5)", [learner]);
    if (rpcOnly) await role('service_role');
    await rejects('INSERT INTO public.vocabulary_progress(learner_id,vocabulary_item_id) VALUES ($1,$2)', [learner, word], '23505');
    if (rpcOnly) await role('authenticated', owner);
    await rejects("UPDATE public.profiles SET timezone='Invalid/Timezone' WHERE id=$1", [owner], '23514');
    await rejects('UPDATE public.activity_progress SET learner_id=$1 WHERE learner_id=$2', [stranger, learner], '42501');
    await rejects("INSERT INTO public.reward_events(learner_id,amount,reason,source_key) VALUES ($1,20,'Forged','forged')", [learner], '42501');
    await rejects('INSERT INTO public.exercise_attempts(learner_id,activity_id,activity_version,request_id,score,total_questions) VALUES ($1,$2,1,$3,10,10)', [learner, activity, randomUUID()], '42501');
    await rejects('INSERT INTO public.learner_badges(learner_id,badge_id) VALUES ($1,$2)', [learner, badge], '42501');
    await rejects("UPDATE public.learner_memberships SET role='owner' WHERE learner_id=$1", [learner], '42501');

    await role('authenticated', stranger);
    assert.equal((await client.query('SELECT * FROM public.learners WHERE id=$1', [learner])).rowCount, 0);
    for (const table of ['activity_progress', 'vocabulary_progress', 'learning_goals']) {
      assert.equal((await client.query(`SELECT * FROM public.${table} WHERE learner_id=$1`, [learner])).rowCount, 0);
    }
    await rejects('INSERT INTO public.activity_progress(learner_id,activity_id) VALUES ($1,$2)', [learner, activity], '42501');
    assert.equal((await client.query("UPDATE public.learners SET display_name='Hijacked' WHERE id=$1", [learner])).rowCount, 0);

    await role('postgres');
    await client.query("INSERT INTO public.learner_memberships(learner_id,profile_id,role) VALUES ($1,$2,'guardian')", [learner, guardian]);
    await role('authenticated', guardian);
    assert.equal((await client.query('SELECT * FROM public.activity_progress WHERE learner_id=$1', [learner])).rowCount, 1);
    if (rpcOnly) await rejects("UPDATE public.activity_progress SET resume_state='{}' WHERE learner_id=$1", [learner], '42501');
    else assert.equal((await client.query("UPDATE public.activity_progress SET resume_state='{}' WHERE learner_id=$1", [learner])).rowCount, 0, 'Guardian cannot submit learning progress');
    assert.equal((await client.query('UPDATE public.learning_goals SET target=7 WHERE learner_id=$1', [learner])).rowCount, 1, 'Guardian can manage goals');

    await role('service_role');
    const request = randomUUID();
    const attemptSql = 'INSERT INTO public.exercise_attempts(learner_id,activity_id,activity_version,request_id,score,total_questions) VALUES ($1,$2,1,$3,$4,10)';
    await client.query(attemptSql, [learner, activity, request, 8]);
    await rejects(attemptSql, [learner, activity, request, 8], '23505');
    await rejects(attemptSql, [learner, activity, randomUUID(), 11], '23514');
    await rejects('INSERT INTO public.exercise_attempts(learner_id,activity_id,activity_version,request_id,score,total_questions) VALUES ($1,$2,99,$3,1,10)', [learner, activity, randomUUID()], '23503');
    await client.query("INSERT INTO public.reward_events(learner_id,amount,reason,source_key) VALUES ($1,20,'Completion','test-completion')", [learner]);
    await rejects("INSERT INTO public.reward_events(learner_id,amount,reason,source_key) VALUES ($1,20,'Completion','test-completion')", [learner], '23505');
    await client.query('INSERT INTO public.learner_badges(learner_id,badge_id) VALUES ($1,$2)', [learner, badge]);
    await client.query("INSERT INTO public.consultation_requests(profile_id,full_name,phone_number,consultation_class,channel) VALUES ($1,'Test','0123456789','3','school')", [owner]);

    await role('authenticated', owner);
    for (const table of ['exercise_attempts', 'reward_events', 'learner_badges']) {
      assert.equal((await client.query(`SELECT * FROM public.${table} WHERE learner_id=$1`, [learner])).rowCount, 1);
    }
    assert.equal((await client.query('SELECT * FROM public.consultation_requests WHERE profile_id=$1', [owner])).rowCount, 1);
    await role('authenticated', stranger);
    for (const table of ['exercise_attempts', 'reward_events', 'learner_badges']) {
      assert.equal((await client.query(`SELECT * FROM public.${table} WHERE learner_id=$1`, [learner])).rowCount, 0);
    }
    assert.equal((await client.query('SELECT * FROM public.consultation_requests WHERE profile_id=$1', [owner])).rowCount, 0);

    await role('anon');
    assert.equal((await client.query('SELECT * FROM public.activities WHERE id=$1', [activity])).rowCount, 1);
    await rejects('SELECT * FROM public.learners', [], '42501');
    await rejects("INSERT INTO public.consultation_requests(full_name,phone_number,consultation_class,channel) VALUES ('Test','0123456789','3','school')", [], '42501');
    await rejects("SELECT public.create_learner('Anonymous')", [], '42501');
    await role('postgres');
    await client.query('UPDATE public.subjects SET is_published=false WHERE id=$1', [subject]);
    await role('anon');
    for (const [table, id] of [['units', unit], ['lessons', lesson], ['activities', activity], ['vocabulary_items', word]]) {
      assert.equal((await client.query(`SELECT * FROM public.${table} WHERE id=$1`, [id])).rowCount, 0, 'Unpublished parent must hide descendants');
    }
    console.log('Verified: 16 tables with RLS; auth provisioning; owner/guardian/stranger/anonymous access; trusted-only grades/rewards; publication; foreign keys; retry uniqueness; score/timezone constraints.');
  } finally {
    await client.query('ROLLBACK TO SAVEPOINT database_verification');
    await client.query('RELEASE SAVEPOINT database_verification');
  }
}
