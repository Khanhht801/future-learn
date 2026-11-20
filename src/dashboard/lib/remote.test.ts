import { beforeEach, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, errorTable: '', loggedIn: true, rpc: vi.fn() }));
vi.mock('../../supabase', () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: state.loggedIn ? { user: { id: 'owner' } } : null }, error: null }) },
  rpc: (...args: any[]) => state.rpc(...args),
  from: (table: string) => {
    let filter: [string, unknown] | undefined;
    let start = 0, end = 499;
    const query = {
      select: () => query, order: () => query,
      eq: (key: string, value: unknown) => { filter = [key, value]; return query; },
      range: (from: number, to: number) => { start = from; end = to; return query; },
      then: (resolve: (value: any) => void) => resolve({
        data: (state.tables[table] || []).filter(row => !filter || row[filter[0]] === filter[1]).slice(start, end + 1),
        error: state.errorTable === table ? { message: 'Unavailable' } : null,
      }),
    };
    return query;
  },
} }));

import { account, home, math, english, parents, loadDashboard, readRemoteProgress, remoteMercuryScores, saveRemoteProgress, LoginRequired, syncStatus, retryFailedWrites } from './remote';

beforeEach(() => {
  sessionStorage.clear();
  state.errorTable = ''; state.loggedIn = true;
  state.tables = {
    learners: [{ id: 'learner-a', display_name: 'Bình', grade: 4, timezone: 'Asia/Bangkok' }, { id: 'learner-b', display_name: 'Chi', timezone: 'Asia/Bangkok' }],
    learner_memberships: [{ learner_id: 'learner-a', role: 'owner' }, { learner_id: 'learner-b', role: 'guardian' }],
    subjects: [{ id: 'english', slug: 'english', title: 'Tiếng Anh từ database' }, { id: 'math', slug: 'math', title: 'Toán' }],
    units: [{ id: 'numbers', slug: 'numbers', subject_id: 'math', title: 'Sao Thủy', description: 'Sao Thủy', position: 0, image_path: 'dashboard/math/assets/planet-mercury.svg' }],
    lessons: [{ id: 'numbers', slug: 'numbers', unit_id: 'numbers', title: 'Học số', description: '' }],
    activities: Array.from({ length: 6 }, (_, i) => ({ id: `mission-${i}`, slug: `mission-${i}`, lesson_id: 'numbers', title: `Nhiệm vụ ${i}`, kind: 'mission', position: i, settings: { route: 'dashboard/math/mercury/' } })),
    vocabulary_items: [], badge_definitions: [], activity_progress: [], exercise_attempts: [],
    vocabulary_progress: [{ learner_id: 'learner-b', vocabulary_item_id: 'animals-cat', learned_at: new Date().toISOString() }],
    reward_events: [{ learner_id: 'learner-b', amount: 99, source_key: 'other' }], learner_badges: [], learning_goals: [],
  };
  for (const [position, topic] of ['animals', 'fruit', 'colors'].entries()) {
    state.tables.units.push({ id: topic, slug: topic, title: `Chủ đề ${topic}`, subject_id: 'english', description: 'Nội dung từ Supabase', image_path: 'dashboard/english/assets/topic-animals.webp', position });
    state.tables.lessons.push({ id: topic, slug: topic, unit_id: topic, title: topic, description: '' });
    for (const kind of ['vocabulary', 'practice', 'quiz']) state.tables.activities.push({ id: `${topic}-${kind}`, slug: kind, lesson_id: topic, kind, position: 0, title: topic, settings: { legacy_topic_id: topic, route: `dashboard/english/${topic}/` } });
    for (const [position, slug] of ['cat', 'dog'].entries()) state.tables.vocabulary_items.push({ id: `${topic}-${slug}`, slug, word: slug, meaning: `Nghĩa ${slug}`, image_path: 'dashboard/english/animals/assets/cat.webp', example_sentence: `A ${slug}.`, lesson_id: topic, position });
  }
  state.rpc.mockReset();
  state.rpc.mockImplementation(async (name: string, args: any) => {
    if (name === 'save_vocabulary_learning') {
      for (const slug of args.p_learned) state.tables.vocabulary_progress.push({ learner_id: args.p_learner, vocabulary_item_id: `animals-${slug}`, learned_at: new Date().toISOString() });
    }
    return { data: name === 'ensure_default_learner' ? 'learner-a' : null, error: null };
  });
  localStorage.setItem('futurelearn.english.animals.v1', JSON.stringify({ learned: ['cat', 'dog'], rewarded: true }));
});

it('loads the remote catalog and starts a new learner at zero without inheriting demo/local/other learner data', async () => {
  await loadDashboard();
  expect(account.name).toBe('Bình');
  expect(account.stars).toBe(0);
  expect(home.isDemo).toBe(false);
  expect(home.streakDays).toBe(0);
  expect(english.topics[0].title).toBe('Chủ đề animals');
  expect(english.topics[0].total).toBe(2);
  expect(english.wordsLearned).toBe(0);
  expect(math.stages[0].state).toBe('current');
  expect(readRemoteProgress('animals').learned).toEqual([]);
  expect(remoteMercuryScores()).toEqual([0, 0, 0, 0, 0, 0]);
  expect(parents.accuracy).toBe(0);
  expect(parents.activities).toEqual([]);
});

it('keeps learner selection isolated and only selects accessible profiles', async () => {
  await loadDashboard('learner-b');
  expect(account.name).toBe('Chi');
  expect(account.role).toBe('guardian');
  expect(account.stars).toBe(99);
  expect(readRemoteProgress('animals').learned).toEqual(['cat']);
  await loadDashboard('not-an-accessible-learner');
  expect(account.learnerId).toBe('learner-a');
  expect(english.wordsLearned).toBe(0);
});

it('shows failed loads instead of silently replacing Supabase data with demo fixtures', async () => {
  state.errorTable = 'activities';
  await expect(loadDashboard()).rejects.toThrow('Không thể tải dữ liệu');
  state.errorTable = ''; state.loggedIn = false;
  await expect(loadDashboard()).rejects.toBeInstanceOf(LoginRequired);
});

it('persists learned words and retains a failed operation for retry', async () => {
  await loadDashboard();
  const progress = { ...readRemoteProgress('animals'), learned: ['cat'] };
  state.rpc.mockResolvedValueOnce({ error: { message: 'offline' } });
  await expect(saveRemoteProgress('animals', progress)).rejects.toThrow('Chưa lưu');
  expect(syncStatus().failed).toBe(1);
  await retryFailedWrites();
  expect(syncStatus()).toEqual({ pending: 0, failed: 0 });
  expect(readRemoteProgress('animals').learned).toEqual(['cat']);
  expect(english.wordsLearned).toBe(1);
});
