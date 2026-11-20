export type Area = "home" | "math" | "english" | "badges" | "parents";
const path = window.location.pathname;
const index = path.lastIndexOf("/dashboard");
export const dashboardURL = new URL(
  path.slice(0, index) + "/dashboard/",
  window.location.origin,
);
export const dashboardLink = (path = "") => new URL(path, dashboardURL).href;
export function remember(subject: "math" | "english", id: string) {
  // Resume state is persisted with each activity in Supabase, not shared
  // across accounts through browser storage. Kept for existing navigation callers.
  void subject; void id;
}
