import { useEffect, useState } from "react";

/** The current time, refreshed every `tickMs`. */
export function useNow(tickMs: number): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), tickMs);
    return () => window.clearInterval(tick);
  }, [tickMs]);

  return now;
}
