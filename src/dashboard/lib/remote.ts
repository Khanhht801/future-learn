import { supabase } from '../../supabase';
import { dashboardLink } from './navigation';
import type { data as Home } from '../data/home';
import type { data as MathData } from '../data/math';
import type { data as English } from '../data/english';
import type { data as Parents } from '../data/parents';
import { configureTopicWords, normalizeProgress, type TopicId, type LessonProgress } from './progress';

export type Row = Record<string, any>;
export let home: typeof Home;
export let math: Omit<typeof MathData, 'stages'> & { stages: (typeof MathData.stages[number] & { image: string })[] };
export let english: typeof English;
export type RemoteBadge = { id: string; name: string; description: string; image: string; target: number; value: number; unit: string; featured: boolean; href: string; claimed: boolean };
export let badges: { isDemo: boolean; stars: number; learner: typeof Home.learner; dailyGoal: { completed: number; total: number }; badges: RemoteBadge[] };
export let parents: typeof Parents;
export let account: {
  name: string;
  initials: string;
  stars: number;
  learnerId: string;
  role: string;
  choices: Row[];
  grade: number | null;
  timezone: string;
  email: string;
  profileName: string;
};
export let resume = { href: dashboardLink('math/mercury/'), label: 'Tiếp tục học' };
export let missionTitles: string[] = [];
let catalog: Record<string, Row[]> = {};
let personal: Record<string, Row[]> = {};
let currentLearner: Row;
let writeQueue = Promise.resolve();
let loadQueue = Promise.resolve();
let currentUserId = '';
let pendingWrites = 0;
const failedWrites = new Set<() => Promise<void>>();
export function syncStatus() { return { pending: pendingWrites, failed: failedWrites.size }; }
function notifySync() { window.dispatchEvent(new Event('learning-sync')); }
export async function retryFailedWrites() {
  const actions = [...failedWrites]; failedWrites.clear(); notifySync();
  await Promise.allSettled(actions.map(action => queueWrite(action)));
}

export class LoginRequired extends Error {}
function api() { if (!supabase) throw new Error('Chưa có cấu hình kết nối.'); return supabase; }
async function rows(table: string, learner?: string): Promise<Row[]> {
  const result: Row[] = [];
  const order = ({ activity_progress: 'activity_id', vocabulary_progress: 'vocabulary_item_id', learner_badges: 'badge_id', learner_memberships: 'learner_id' } as Record<string, string>)[table] || 'id';
  for (let offset = 0; ; offset += 500) {
    let query = api().from(table).select('*').order(order).range(offset, offset + 499);
    if (learner) query = query.eq('learner_id', learner);
    const { data, error } = await query;
    if (error) throw new Error(`Không thể tải dữ liệu ${table}. Vui lòng thử lại.`);
    result.push(...data || []);
    if (!data || data.length < 500) return result;
  }
}
export const assetURL = (path: string | null) => path ? new URL(path, dashboardLink('../')).href : '';
export function dayKey(date: string | Date, timezone = currentLearner?.timezone || 'Asia/Bangkok') {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(date));
}
const sort = (items: Row[]) => [...items].sort((a, b) => a.position - b.position || a.slug.localeCompare(b.slug));
export function readRemoteProgress(topic: TopicId): LessonProgress {
  const lesson = catalog.lessons.find(l => l.slug === topic && catalog.units.some(u => u.id === l.unit_id && u.subject_id === catalog.subjects.find(s => s.slug === 'english')?.id));
  const words = sort(catalog.vocabulary_items.filter(w => w.lesson_id === lesson?.id));
  const learned = words.filter(w => personal.vocabulary_progress.some(p => p.vocabulary_item_id === w.id)).map(w => w.slug);
  const activities = catalog.activities.filter(a => a.lesson_id === lesson?.id);
  const learn = activities.find(a => a.kind === 'vocabulary');
  const saved = personal.activity_progress.find(p => p.activity_id === learn?.id);
  const results: LessonProgress['results'] = {};
  for (const mode of ['practice', 'quiz'] as const) {
    const activity = activities.find(a => a.kind === mode);
    const attempt = personal.exercise_attempts.filter(p => p.activity_id === activity?.id).sort((a, b) => b.completed_at.localeCompare(a.completed_at))[0];
    if (attempt) results[mode] = { score: attempt.score, completedAt: attempt.completed_at };
  }
  return normalizeProgress(topic, { learned, current: saved?.resume_state?.current, rewarded: personal.reward_events.some(r => r.source_key === `vocabulary:${learn?.id}`), results });
}
export function remoteMercuryScores() {
  return mercuryActivities().map(a => Math.max(0, Math.min(10, Number(personal.activity_progress.find(p => p.activity_id === a.id)?.resume_state?.completed_questions) || 0)));
}
function mercuryActivities() {
  return sort(catalog.activities.filter(a => a.kind === 'mission' && a.settings?.route === 'dashboard/math/mercury/'));
}
function completedActivity(id: string) { return personal.activity_progress.some(p => p.activity_id === id && p.status === 'completed'); }
function completedLesson(id: string) {
  const activities = catalog.activities.filter(a => a.lesson_id === id);
  return activities.length > 0 && activities.every(a => completedActivity(a.id));
}
function verifiedLesson(id: string) {
  const activities = catalog.activities.filter(a => a.lesson_id === id);
  return activities.length > 0 && activities.every(a => a.kind === 'vocabulary'
    ? catalog.vocabulary_items.filter(w => w.lesson_id === id).every(w => personal.vocabulary_progress.some(p => p.vocabulary_item_id === w.id))
    : personal.exercise_attempts.some(p => p.activity_id === a.id));
}
function verifiedUnit(id: string) {
  const lessons = catalog.lessons.filter(l => l.unit_id === id);
  return lessons.length > 0 && lessons.every(l => verifiedLesson(l.id));
}
function completedUnit(id: string) {
  const lessons = catalog.lessons.filter(l => l.unit_id === id);
  return lessons.length > 0 && lessons.every(l => completedLesson(l.id));
}
function goal(metric: string, cadence = 'daily', fallback = 1) {
  return personal.learning_goals.find(g => g.metric === metric && g.cadence === cadence)?.target || fallback;
}
function calculate() {
  const today = dayKey(new Date());
  const todayWords = personal.vocabulary_progress.filter(p => dayKey(p.learned_at) === today).length;
  const completedToday = personal.activity_progress.filter(p => p.completed_at && dayKey(p.completed_at) === today).length;
  const days = [...new Set([
    ...personal.vocabulary_progress.map(p => dayKey(p.learned_at)),
    ...personal.activity_progress.filter(p => p.completed_at).map(p => dayKey(p.completed_at)),
    ...personal.exercise_attempts.map(p => dayKey(p.completed_at)),
  ])].sort().reverse();
  let cursor = new Date(`${today}T00:00:00Z`), streak = 0;
  if (!days.includes(today)) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (days.includes(cursor.toISOString().slice(0, 10))) { streak++; cursor.setUTCDate(cursor.getUTCDate() - 1); }
  const stars = personal.reward_events.reduce((sum, r) => sum + r.amount, 0);
  const name = currentLearner.display_name;
  const initials = name.trim().split(/\s+/).slice(-2).map((p: string) => p[0]).join('').toUpperCase();
  account = {
    ...account,
    name,
    initials,
    stars,
    learnerId: currentLearner.id,
    grade: currentLearner.grade ?? null,
    timezone: currentLearner.timezone || 'Asia/Bangkok',
  };
  const englishSubject = catalog.subjects.find(s => s.slug === 'english');
  const mathSubject = catalog.subjects.find(s => s.slug === 'math');
  const englishUnits = sort(catalog.units.filter(u => u.subject_id === englishSubject?.id));
  const mathUnits = sort(catalog.units.filter(u => u.subject_id === mathSubject?.id));
  const topics = englishUnits.map(u => {
    const lesson = catalog.lessons.find(l => l.unit_id === u.id);
    const words = sort(catalog.vocabulary_items.filter(w => w.lesson_id === lesson?.id));
    return { id: u.slug, title: u.title, description: u.description, image: assetURL(u.image_path), total: words.length,
      completed: words.filter(w => personal.vocabulary_progress.some(p => p.vocabulary_item_id === w.id)).length,
      words: words.slice(0, 4).map(w => `${w.word} · ${w.meaning}`) };
  });
  english = { isDemo: false, stars, wordsLearned: topics.reduce((n, t) => n + t.completed, 0),
    resumeTopicId: topics.find(t => t.completed < t.total)?.id || topics[0]?.id || '',
    dailyGoal: { completed: topics.filter(t => t.total > 0 && t.completed === t.total && personal.vocabulary_progress.some(p => dayKey(p.learned_at) === today && catalog.vocabulary_items.some(w => w.id === p.vocabulary_item_id && catalog.lessons.some(l => l.id === w.lesson_id && l.unit_id === englishUnits.find(u => u.slug === t.id)?.id)))).length, total: goal('activities_completed') }, topics };
  const stages = mathUnits.map((u, i) => ({ id: u.slug, number: i + 1, title: u.title,
    state: completedUnit(u.id) ? 'completed' : 'current', planet: u.image_path?.match(/planet-([a-z]+)\.svg/)?.[1] || 'mercury', planetName: u.description, image: assetURL(u.image_path) }));
  const lessons = catalog.lessons.filter(l => mathUnits.some(u => u.id === l.unit_id)).map(l => ({ id: l.slug, title: l.title, description: l.description, detail: l.description, visual: l.slug === 'geometry' ? 'shapes' : 'equation' }));
  const challenge = catalog.activities.find(a => a.settings.route === 'dashboard/math/?lesson=addition')?.settings;
  math = { isDemo: false, stars, currentStageId: stages.find(s => s.state === 'current')?.id || stages[0]?.id || '',
    dailyGoal: { completed: personal.activity_progress.filter(p => p.completed_at && dayKey(p.completed_at) === today && catalog.activities.some(a => a.id === p.activity_id && lessons.some(l => catalog.lessons.some(r => r.id === a.lesson_id && r.slug === l.id)))).length, total: goal('activities_completed') },
    quickChallenge: challenge ? { left: challenge.left, right: challenge.right, answer: challenge.left + challenge.right, options: challenge.options } : { left: 0, right: 0, answer: 0, options: [] }, stages, lessons };
  const learnedGoal = goal('words_learned', 'daily', 5), activityGoal = goal('activities_completed');
  home = { isDemo: false, learner: { name, initials }, streakDays: streak, resumeSubject: 'math', tasks: [
    { id: 'activity', title: `Hoàn thành ${activityGoal} hoạt động`, subject: 'math', completed: completedToday >= activityGoal },
    { id: 'vocabulary', title: `Học ${learnedGoal} từ mới`, subject: 'english', completed: todayWords >= learnedGoal },
  ] };
  const metrics: Record<string, number> = {
    words_learned: personal.vocabulary_progress.length, lessons_completed: catalog.lessons.filter(l => verifiedLesson(l.id)).length,
    units_completed: catalog.units.filter(u => verifiedUnit(u.id)).length, consecutive_study_days: streak,
    math_units_completed: mathUnits.filter(u => verifiedUnit(u.id)).length,
    math_exercises_completed: personal.exercise_attempts.filter(p => catalog.activities.some(a => a.id === p.activity_id && catalog.lessons.some(l => l.id === a.lesson_id && mathUnits.some(u => u.id === l.unit_id)))).length,
  };
  badges = { isDemo: false, stars, learner: home.learner, dailyGoal: { completed: home.tasks.filter(t => t.completed).length, total: home.tasks.length },
    badges: catalog.badge_definitions.map(b => ({ id: b.slug, name: b.title, description: b.description, image: assetURL(b.image_path),
      target: b.criteria.target, value: personal.learner_badges.some(p => p.badge_id === b.id) ? b.criteria.target : metrics[b.criteria.metric] || 0,
      unit: b.criteria.unit, featured: b.criteria.featured === true, href: dashboardLink(''), claimed: personal.learner_badges.some(p => p.badge_id === b.id && p.claimed_at) })) };
  const date = new Date(`${today}T00:00:00Z`); const monday = new Date(date); monday.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  const weekStart = monday.toISOString().slice(0, 10);
  const history = Array.from({ length: 8 }, (_, index) => {
    const end = new Date(monday); end.setUTCDate(end.getUTCDate() - (7 - index) * 7 + 6);
    const cutoff = end.toISOString().slice(0, 10);
    const completeAt = (id: string) => personal.activity_progress.some(p => p.activity_id === id && p.completed_at && dayKey(p.completed_at) <= cutoff);
    const mathComplete = mathUnits.filter(u => {
      const acts = catalog.activities.filter(a => catalog.lessons.some(l => l.id === a.lesson_id && l.unit_id === u.id));
      return acts.length > 0 && acts.every(a => completeAt(a.id));
    }).length;
    const words = personal.vocabulary_progress.filter(p => dayKey(p.learned_at) <= cutoff).length;
    return { label: cutoff, math: mathUnits.length ? Math.round(mathComplete / mathUnits.length * 100) : 0, english: catalog.vocabulary_items.length ? Math.round(words / catalog.vocabulary_items.length * 100) : 0 };
  });
  const attemptTotal = personal.exercise_attempts.reduce((n, p) => n + p.total_questions, 0);
  parents = { isDemo: false, stars, learner: { name, initials, grade: currentLearner.grade ? `Lớp ${currentLearner.grade}` : 'Chưa cập nhật lớp' }, weekLabel: weekStart,
    weeklyGoal: { completed: personal.activity_progress.filter(p => p.completed_at && dayKey(p.completed_at) >= weekStart).length, total: goal('activities_completed', 'weekly', 5) },
    accuracy: attemptTotal ? Math.round(personal.exercise_attempts.reduce((n, p) => n + p.score, 0) / attemptTotal * 100) : 0, streakDays: streak,
    subjects: [
      { id: 'math', name: mathSubject?.title || 'Toán', completed: stages.filter(s => s.state === 'completed').length, total: stages.length, unit: 'chặng', href: dashboardLink('math/'), items: stages.map(s => ({ title: s.title, status: s.state === 'completed' ? 'Đã hoàn thành' : 'Chưa hoàn thành' })) },
      { id: 'english', name: englishSubject?.title || 'Tiếng Anh', completed: english.wordsLearned, total: topics.reduce((n, t) => n + t.total, 0), unit: 'từ', href: dashboardLink('english/'), items: topics.map(t => ({ title: t.title, status: `${t.completed}/${t.total} từ` })) },
    ], history, activities: personal.exercise_attempts.sort((a, b) => b.completed_at.localeCompare(a.completed_at)).map(p => {
      const activity = catalog.activities.find(a => a.id === p.activity_id);
      return { subject: activity?.kind === 'mission' ? 'math' : 'english', title: activity?.title || 'Bài học', detail: `${p.score}/${p.total_questions} câu đúng`, date: p.completed_at, label: new Date(p.completed_at).toLocaleString('vi-VN', { timeZone: currentLearner.timezone }), href: assetURL(activity?.settings?.route || 'dashboard/') };
    }) };
  const last = [...personal.activity_progress].sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
  const lastActivity = catalog.activities.find(a => a.id === last?.activity_id);
  resume = { href: assetURL(lastActivity?.settings?.route || 'dashboard/math/mercury/'), label: lastActivity ? `Tiếp tục ${lastActivity.title}` : 'Bắt đầu học' };
  missionTitles = mercuryActivities().map(a => a.title);
}

export function loadDashboard(selected?: string) {
  const task = loadQueue.catch(() => {}).then(async () => { await writeQueue.catch(() => {}); return loadSnapshot(selected); });
  loadQueue = task.then(() => {}, () => {});
  return task;
}
async function loadSnapshot(selected?: string) {
  const { data: { session }, error } = await api().auth.getSession();
  if (error || !session) throw new LoginRequired();
  failedWrites.clear(); notifySync();
  currentUserId = session.user.id;
  const { data: initial, error: provisionError } = await api().rpc('ensure_default_learner');
  if (provisionError) throw new Error('Không thể mở hồ sơ người học. Vui lòng thử lại.');
  const choices = await rows('learners');
  try { selected ||= sessionStorage.getItem(`futurelearn:selected-learner:${session.user.id}`) || undefined; } catch { /* Optional UI preference. */ }
  currentLearner = choices.find(l => l.id === selected) || choices.find(l => l.id === initial) || choices[0];
  if (!currentLearner) throw new Error('Không tìm thấy hồ sơ người học.');
  try { sessionStorage.setItem(`futurelearn:selected-learner:${session.user.id}`, currentLearner.id); } catch { /* Optional UI preference. */ }
  const membership = (await rows('learner_memberships')).find(m => m.learner_id === currentLearner.id);
  let profileName = String(session.user.user_metadata?.full_name || '').trim();
  try {
    const { data: profileRow } = await api().from('profiles').select('full_name').eq('id', session.user.id).maybeSingle();
    if (profileRow?.full_name) profileName = String(profileRow.full_name).trim();
  } catch {
    /* Fall back to auth user metadata when profile query is unavailable. */
  }
  account = {
    name: '',
    initials: '',
    stars: 0,
    learnerId: currentLearner.id,
    choices,
    role: membership?.role || 'guardian',
    grade: currentLearner.grade ?? null,
    timezone: currentLearner.timezone || 'Asia/Bangkok',
    email: session.user.email || '',
    profileName,
  };
  const contentTables = ['subjects', 'units', 'lessons', 'activities', 'vocabulary_items', 'badge_definitions'];
  const personalTables = ['activity_progress', 'exercise_attempts', 'vocabulary_progress', 'reward_events', 'learner_badges', 'learning_goals'];
  const result = await Promise.all([...contentTables.map(async t => [t, await rows(t)] as const), ...personalTables.map(async t => [t, await rows(t, currentLearner.id)] as const)]);
  catalog = Object.fromEntries(result.filter(([t]) => contentTables.includes(t)));
  personal = Object.fromEntries(result.filter(([t]) => personalTables.includes(t)));
  if (!catalog.subjects.length || !catalog.activities.length) throw new Error('Nội dung học đang được cập nhật. Vui lòng thử lại sau.');
  const topicData = Object.fromEntries(['animals', 'fruit', 'colors'].map(topic => {
    const lesson = catalog.lessons.find(l => l.slug === topic);
    const words = sort(catalog.vocabulary_items.filter(w => w.lesson_id === lesson?.id)).map(w => ({ id: w.slug, en: w.word, vi: w.meaning, image: assetURL(w.image_path), example: w.example_sentence }));
    if (!words.length && location.pathname.split('/').includes(topic)) throw new Error(`Chưa có nội dung chủ đề ${topic}.`);
    return [topic, words];
  }));
  configureTopicWords(topicData as Parameters<typeof configureTopicWords>[0]);
  if (location.pathname.endsWith('/english/') && !Object.values(topicData).some(words => words.length)) throw new Error('Chưa có chủ đề được xuất bản.');
  if (location.pathname.includes('/mercury') && mercuryActivities().length !== 6) throw new Error('Nhiệm vụ Toán đang được cập nhật.');
  calculate();
  return session.user.id;
}

function queueWrite(action: () => Promise<void>) {
  if (account.role === 'guardian') return Promise.reject(new Error('Bạn đang xem báo cáo; tiến độ chỉ được lưu khi học bằng hồ sơ được phép.'));
  const owner = currentUserId, learner = account.learnerId;
  pendingWrites++; notifySync();
  const result = writeQueue.catch(() => {}).then(async () => {
    const { data: { session } } = await api().auth.getSession();
    if (currentUserId !== owner || account.learnerId !== learner || session?.user.id !== owner) throw new Error('Tài khoản đã thay đổi. Vui lòng mở lại bài học.');
    await action();
  });
  writeQueue = result;
  void result.catch(() => { if (owner === currentUserId && learner === account.learnerId) failedWrites.add(action); }).finally(() => { pendingWrites--; notifySync(); });
  return result;
}
function writable() { if (account.role === 'guardian') throw new Error('Hồ sơ này chỉ cho phép xem tiến độ học.'); }
async function rpc(name: string, args: Row) {
  const { data, error } = await api().rpc(name, args);
  if (error) throw new Error('Chưa lưu được dữ liệu. Vui lòng kiểm tra kết nối và thử lại.');
  return data;
}
export function saveRemoteProgress(topic: TopicId, progress: LessonProgress) {
  return queueWrite(async () => {
    writable();
    const activity = catalog.activities.find(a => a.kind === 'vocabulary' && a.settings.legacy_topic_id === topic);
    if (!activity) throw new Error('Không tìm thấy bài học.');
    await rpc('save_vocabulary_learning', { p_learner: account.learnerId, p_activity: activity.id, p_learned: progress.learned, p_current: progress.current });
    personal.vocabulary_progress = await rows('vocabulary_progress', account.learnerId);
    personal.activity_progress = await rows('activity_progress', account.learnerId);
    personal.reward_events = await rows('reward_events', account.learnerId);
    calculate();
    window.dispatchEvent(new Event('learning-updated'));
  });
}
export function saveMercuryProgress(scores: number[]) {
  return queueWrite(async () => {
    writable();
    await rpc('save_mission_progress', { p_learner: account.learnerId, p_scores: scores });
    personal.activity_progress = await rows('activity_progress', account.learnerId);
    calculate(); window.dispatchEvent(new Event('learning-updated'));
  });
}
export function submitVocabulary(topic: TopicId, mode: string, answers: { word: string; choice: string }[], requestId: string) {
  return queueWrite(async () => {
    writable();
    const activity = catalog.activities.find(a => a.kind === mode && a.settings.legacy_topic_id === topic);
    await rpc('submit_vocabulary_attempt', { p_learner: account.learnerId, p_activity: activity?.id, p_answers: answers, p_request: requestId });
    personal.exercise_attempts = await rows('exercise_attempts', account.learnerId);
    personal.activity_progress = await rows('activity_progress', account.learnerId);
    calculate(); window.dispatchEvent(new Event('learning-updated'));
  });
}
export function claimRemoteBadge(slug: string) {
  return queueWrite(async () => {
    writable();
    const badge = catalog.badge_definitions.find(b => b.slug === slug);
    await rpc('claim_learning_badge', { p_learner: account.learnerId, p_badge: badge?.id });
    personal.learner_badges = await rows('learner_badges', account.learnerId);
    calculate(); window.dispatchEvent(new Event('learning-updated'));
  });
}
export function submitQuickChallenge(answer: number, requestId: string) {
  return queueWrite(async () => {
    const activity = catalog.activities.find(a => a.settings.route === 'dashboard/math/?lesson=addition');
    await rpc('submit_addition_attempt', { p_learner: account.learnerId, p_activity: activity?.id, p_answer: answer, p_request: requestId });
    personal.exercise_attempts = await rows('exercise_attempts', account.learnerId);
    personal.activity_progress = await rows('activity_progress', account.learnerId);
    calculate(); window.dispatchEvent(new Event('learning-updated'));
  });
}
export function remoteTopicLabel(topic: string) { return english.topics.find(t => t.id === topic)?.title || topic; }

function normalizeGrade(grade: number | string | null | undefined): number | null {
  if (grade === null || grade === undefined || grade === '') return null;
  const parsed = Number(grade);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 12) {
    throw new Error('Lớp học cần nằm trong khoảng từ 1 đến 12.');
  }
  return parsed;
}

export async function createLearnerProfile({
  displayName,
  grade,
  timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Bangkok',
}: {
  displayName: string;
  grade?: number | string | null;
  timezone?: string;
}): Promise<string> {
  const cleanName = displayName.trim();
  if (!cleanName || cleanName.length > 100) {
    throw new Error('Vui lòng nhập tên người học (tối đa 100 ký tự).');
  }
  const cleanGrade = normalizeGrade(grade);
  const { data, error } = await api().rpc('create_learner', {
    display_name: cleanName,
    grade: cleanGrade,
    timezone,
  });
  if (error || !data) {
    throw new Error('Không thể tạo hồ sơ người học. Vui lòng thử lại.');
  }
  const newId = String(data);
  try {
    if (currentUserId) sessionStorage.setItem(`futurelearn:selected-learner:${currentUserId}`, newId);
  } catch { /* Optional UI preference. */ }
  window.dispatchEvent(new CustomEvent('select-learner', { detail: newId }));
  return newId;
}

export async function updateLearnerProfile({
  learnerId = account.learnerId,
  displayName,
  grade,
}: {
  learnerId?: string;
  displayName: string;
  grade?: number | string | null;
}): Promise<void> {
  const cleanName = displayName.trim();
  if (!cleanName || cleanName.length > 100) {
    throw new Error('Vui lòng nhập tên người học (tối đa 100 ký tự).');
  }
  const cleanGrade = normalizeGrade(grade);
  const { error } = await api()
    .from('learners')
    .update({ display_name: cleanName, grade: cleanGrade })
    .eq('id', learnerId);
  if (error) {
    throw new Error('Không thể cập nhật hồ sơ người học. Vui lòng thử lại.');
  }
  if (currentLearner && currentLearner.id === learnerId) {
    currentLearner = { ...currentLearner, display_name: cleanName, grade: cleanGrade };
  }
  account = {
    ...account,
    choices: account.choices.map(item =>
      item.id === learnerId ? { ...item, display_name: cleanName, grade: cleanGrade } : item,
    ),
  };
  calculate();
  window.dispatchEvent(new Event('learning-updated'));
  window.dispatchEvent(new CustomEvent('select-learner', { detail: learnerId }));
}

export async function updateAccountName(fullName: string): Promise<void> {
  const cleanName = fullName.trim();
  if (!cleanName || cleanName.length > 150) {
    throw new Error('Vui lòng nhập họ và tên tài khoản (tối đa 150 ký tự).');
  }
  const { data: { session } } = await api().auth.getSession();
  if (!session) throw new LoginRequired();
  const { error: profileError } = await api()
    .from('profiles')
    .update({ full_name: cleanName })
    .eq('id', session.user.id);
  if (profileError) {
    throw new Error('Không thể cập nhật tên tài khoản. Vui lòng thử lại.');
  }
  await api().auth.updateUser({ data: { full_name: cleanName } }).catch(() => {});
  account = { ...account, profileName: cleanName };
  window.dispatchEvent(new Event('learning-updated'));
}

export async function updateAccountPassword(newPassword: string): Promise<void> {
  if (newPassword.length < 8) {
    throw new Error('Mật khẩu mới cần có ít nhất 8 ký tự.');
  }
  const { error } = await api().auth.updateUser({ password: newPassword });
  if (error) {
    throw new Error('Không thể đổi mật khẩu lúc này. Vui lòng thử lại sau.');
  }
}

export async function signOutAccount(): Promise<void> {
  await api().auth.signOut();
  location.assign(dashboardLink('../'));
}
