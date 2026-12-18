import { useEffect, useState } from "react";
import { home, math, english, resume as remoteResume } from "../lib/remote";
import { Dialog } from "../components/Dialog";
import { ProfileAccountDialog } from "../components/ProfileAccountDialog";

const destinations: Record<string, string> = {
  math: "./math/mercury/", english: "./english/", badges: "./badges/",
};
function resumeDestination() { return remoteResume; }
function TaskList({ overview = false }: { overview?: boolean }) {
  return (
    <>
      {home.tasks.map((task) => (
        <li key={task.id}>
          {overview ? (
            <>
              <strong>{task.title}</strong>
              <span className="home-dialog__status">
                {task.completed
                  ? "Đã hoàn thành · Có thể ôn lại"
                  : "Chưa hoàn thành"}
              </span>
              <a
                className="button task-card__action"
                href={destinations[task.subject]}
              >
                {task.subject === "badges"
                  ? "Xem huy hiệu"
                  : task.completed
                    ? "Ôn lại"
                    : "Bắt đầu ngay"}
              </a>
            </>
          ) : (
            <a
              className="goal-link"
              href={destinations[task.subject]}
              aria-label={`${task.title}, ${task.completed ? "đã hoàn thành" : "chưa hoàn thành"}`}
            >
              <span
                className={`goal-status${task.completed ? " goal-status--done" : ""}`}
                aria-hidden="true"
              >
                {task.completed && (
                  <svg viewBox="0 0 24 24">
                    <path d="m5 12 4 4L19 6" />
                  </svg>
                )}
              </span>
              {task.title}
            </a>
          )}
        </li>
      ))}
    </>
  );
}
export function useHome() {
  const [resume, setResume] = useState(resumeDestination);
  const [panel, setPanel] = useState<"profile" | "tasks" | null>(null);
  useEffect(() => {
    const refresh = () => setResume(resumeDestination());
    const openPanel = () => {
      const value = new URLSearchParams(location.search).get("panel");
      if (value === "garden") location.replace("./badges/");
      else if (value === "parents") location.replace("./parents/");
      else setPanel(value === "profile" ? "profile" : null);
    };
    function click(event: MouseEvent) {
      const link =
        event.target instanceof Element
          ? event.target.closest<HTMLAnchorElement>("a[href]")
          : null;
      if (
        !link ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const url = new URL(link.href);
      if (
        url.origin !== location.origin ||
        url.pathname !== location.pathname ||
        !url.searchParams.has("panel")
      )
        return;
      event.preventDefault();
      history.pushState(null, "", url.href);
      openPanel();
    }
    window.addEventListener("pageshow", refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("popstate", openPanel);
    document.addEventListener("click", click);
    openPanel();
    return () => {
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("popstate", openPanel);
      document.removeEventListener("click", click);
    };
  }, []);
  const completed = math.stages.filter(
    (stage) => stage.state === "completed",
  ).length;
  const wordCount = english.topics.reduce(
    (sum, topic) => sum + topic.completed,
    0,
  );
  const totalWords = english.topics.reduce(
    (sum, topic) => sum + topic.total,
    0,
  );
  const completedTasks = home.tasks.filter((task) => task.completed).length;
  return {
    welcome: `Chào ${home.learner.name}, cùng học nào!`,
    resume,
    streak: `${home.streakDays} ngày liên tiếp`,
    isDemo: home.isDemo || math.isDemo || english.isDemo,
    math: {
      completed,
      total: math.stages.length,
      text: `${completed}/${math.stages.length} chặng`,
    },
    english: {
      completed: wordCount,
      total: totalWords,
      text: `${wordCount}/${totalWords} từ`,
    },
    goal: {
      completed: completedTasks,
      total: home.tasks.length,
      text: `${completedTasks}/${home.tasks.length}`,
    },
    goalList: <TaskList />,
    showProfile: () => setPanel("profile"),
    showTasks: () => setPanel("tasks"),
    dialog: (
      <>
        <Dialog
          open={panel === "tasks"}
          onClose={() => setPanel(null)}
          title="Tất cả nhiệm vụ hôm nay"
          id="home-dialog-title"
          className="home-dialog"
          dataAttribute="data-home-dialog"
          backLabel="Quay lại Góc học tập"
        >
          <ul className="home-dialog__tasks">
            <TaskList overview />
          </ul>
        </Dialog>
        <ProfileAccountDialog
          open={panel === "profile"}
          onClose={() => setPanel(null)}
        />
      </>
    ),
  };
}
