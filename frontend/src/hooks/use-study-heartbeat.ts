import * as React from "react";
import { studentLessonsApi } from "@/lib/api/lessons.api";

const BEAT_MS = 30_000;
const IDLE_MS = 10 * 60_000;

/** Logs study time while the lesson is on screen and the student is not idle. */
export function useStudyHeartbeat(lessonId: string, enabled: boolean) {
  React.useEffect(() => {
    if (!enabled) return;
    let lastInput = Date.now();
    const touch = () => (lastInput = Date.now());
    const events = ["pointermove", "keydown", "scroll", "touchstart"];
    events.forEach((name) => window.addEventListener(name, touch, { passive: true, capture: true }));

    const beat = () => {
      // Video and embedded viewers swallow input events, so they count as activity.
      const watching =
        document.activeElement?.tagName === "IFRAME" ||
        Array.from(document.querySelectorAll("video")).some((video) => !video.paused);
      if (document.visibilityState === "visible" && (watching || Date.now() - lastInput < IDLE_MS)) {
        // A missed beat only loses a few seconds, so failures stay silent.
        studentLessonsApi.heartbeat(lessonId).catch(() => {});
      }
    };
    beat();
    const timer = window.setInterval(beat, BEAT_MS);

    return () => {
      window.clearInterval(timer);
      events.forEach((name) => window.removeEventListener(name, touch, { capture: true }));
    };
  }, [lessonId, enabled]);
}
