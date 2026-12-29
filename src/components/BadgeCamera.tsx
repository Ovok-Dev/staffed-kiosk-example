import { useEffect, useEffectEvent, useRef, useState } from "react";

import { type CameraProblem, watchForBadge } from "../lib/badge-camera";
import { IDLE_RESET_MS, useIdleReset } from "../lib/useIdleReset";

type Props = {
  onBadge: (badge: string) => void;
  onProblem: (problem: CameraProblem) => void;
  onCancel: () => void;
};

/** The camera is on only while this is on screen, and no longer than the idle time. */
export default function BadgeCamera({ onBadge, onProblem, onCancel }: Props) {
  const player = useRef<HTMLVideoElement>(null);
  const [hasSeenOtherCode, setHasSeenOtherCode] = useState(false);
  const reportBadge = useEffectEvent(onBadge);
  const reportProblem = useEffectEvent(onProblem);

  useEffect(() => {
    if (!player.current) return;
    return watchForBadge(player.current, {
      onBadge: (badge) => reportBadge(badge),
      onOtherCode: () => setHasSeenOtherCode(true),
      onProblem: (problem) => reportProblem(problem),
    });
  }, []);

  useIdleReset(true, IDLE_RESET_MS, onCancel);

  return (
    <div className="badge-camera">
      <span className="viewfinder">
        <video ref={player} aria-label="Camera picture" autoPlay muted playsInline />
      </span>
      <p aria-live="polite">
        {hasSeenOtherCode ? "This QR code is not a caregiver badge." : "Hold your badge up to the camera."}
      </p>
      <button type="button" className="button outline" onClick={onCancel} autoFocus>
        Cancel
      </button>
    </div>
  );
}
