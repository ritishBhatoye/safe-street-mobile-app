export function elapsedMinutes(
  walk: Pick<Walk, "status" | "started_at" | "completed_at">,
  now = Date.now(),
) {
  const ended = walk.status === "completed" || walk.status === "cancelled";
  const end = ended ? Date.parse(walk.completed_at || "") : now;
  const duration = end - Date.parse(walk.started_at);
  return Number.isFinite(duration) && duration >= 0 ? Math.floor(duration / 60000) : null;
}
