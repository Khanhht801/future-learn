import { createRoot } from "react-dom/client";
import { useEffect, useState, type ComponentType } from "react";
import { supabase } from '../supabase';
import { account, loadDashboard, LoginRequired, syncStatus, retryFailedWrites } from './lib/remote';
import { dashboardLink } from './lib/navigation';
import './remote.css';

function SyncStatus() {
  const [sync, setSync] = useState(syncStatus);
  useEffect(() => {
    const update = () => setSync(syncStatus());
    const warn = (event: BeforeUnloadEvent) => { if (syncStatus().pending || syncStatus().failed) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('learning-sync', update); window.addEventListener('beforeunload', warn);
    return () => { window.removeEventListener('learning-sync', update); window.removeEventListener('beforeunload', warn); };
  }, []);
  if (!sync.pending && !sync.failed) return null;
  return <aside className="sync-status" role="status">{sync.failed ? 'Có dữ liệu chưa lưu được.' : 'Đang lưu tiến độ…'} {sync.failed > 0 && <button onClick={() => void retryFailedWrites()}>Thử lưu lại</button>}</aside>;
}

function DashboardRoot({ Page }: { Page: ComponentType }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const [retry, setRetry] = useState(0);
  const [learner, setLearner] = useState<string>();
  useEffect(() => {
    let active = true;
    let loadedUser = '';
    setStatus('loading');
    loadDashboard(learner).then(userId => { if (active) { loadedUser = userId; setStatus('ready'); } }).catch(error => {
      if (!active) return;
      if (error instanceof LoginRequired) { location.replace(dashboardLink('../?login=1')); return; }
      setMessage(error instanceof Error ? error.message : 'Không thể tải dữ liệu.'); setStatus('error');
    });
    const { data } = supabase?.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || event === 'USER_UPDATED' || (event === 'SIGNED_IN' && loadedUser && loadedUser !== session?.user.id)) {
        setStatus('loading'); setRetry(value => value + 1);
      }
    }) || {};
    const change = (event: Event) => { setStatus('loading'); setLearner((event as CustomEvent<string>).detail); };
    const restore = (event: PageTransitionEvent) => { if (event.persisted) setRetry(value => value + 1); };
    window.addEventListener('select-learner', change);
    window.addEventListener('pageshow', restore);
    return () => { active = false; data?.subscription.unsubscribe(); window.removeEventListener('select-learner', change); window.removeEventListener('pageshow', restore); };
  }, [retry, learner]);
  if (status !== 'ready') return <main className="remote-state" aria-busy={status === 'loading'}>
    <a href={dashboardLink('../')}>FutureLearn</a>
    <h1>{status === 'loading' ? 'Đang mở góc học tập…' : 'Chưa tải được góc học tập'}</h1>
    <p role="status">{status === 'loading' ? 'Đang tải nội dung và tiến độ của bạn.' : message}</p>
    {status === 'error' && <button className="button button--primary" onClick={() => setRetry(value => value + 1)}>Thử lại</button>}
  </main>;
  return <div key={account.learnerId}><Page /><SyncStatus /></div>;
}

/** Each HTML entry imports its own page, so Vite can preload the full module graph. */
export function mountDashboard(Page: ComponentType) {
  createRoot(document.getElementById("root")!).render(<DashboardRoot Page={Page} />);
}
