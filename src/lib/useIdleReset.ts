import { useEffect } from "react";

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "input"] as const;

/** How long a station or a tablet waits for the next touch before it clears the patient. */
export const IDLE_RESET_MS = 90_000;

/** Calls `onIdle` once nobody has touched the station for `idleMs` while `active` is true. */
export function useIdleReset(active: boolean, idleMs: number, onIdle: () => void): void {
  useEffect(() => {
    if (!active) return;

    let timer = window.setTimeout(onIdle, idleMs);
    let idleAt = Date.now() + idleMs;
    const restart = () => {
      // Timers stand still while a tablet sleeps, so the clock decides at the first touch.
      if (Date.now() >= idleAt) {
        onIdle();
        return;
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(onIdle, idleMs);
      idleAt = Date.now() + idleMs;
    };

    ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, restart, { passive: true }));
    document.addEventListener("visibilitychange", restart);
    return () => {
      window.clearTimeout(timer);
      ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, restart));
      document.removeEventListener("visibilitychange", restart);
    };
  }, [active, idleMs, onIdle]);
}
