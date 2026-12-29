import { type ReactNode, useCallback, useState } from "react";
import { ScanQrCode } from "lucide-react";

import type { CameraProblem } from "../lib/badge-camera";
import { CAMERA_MESSAGES } from "../lib/tablet-messages";
import BadgeCamera from "./BadgeCamera";

type Props = {
  isBusy: boolean;
  onBadge: (badge: string) => void;
  /** What the caregiver can do instead. The camera takes its place while it is on. */
  children: ReactNode;
};

/** Offers the camera next to another way in, and goes back to that one when the camera cannot be used. */
export default function BadgeScan({ isBusy, onBadge, children }: Props) {
  const [camera, setCamera] = useState<"off" | "on" | CameraProblem>("off");
  const turnOff = useCallback(() => setCamera("off"), []);

  function submit(badge: string) {
    turnOff();
    onBadge(badge);
  }

  if (camera === "on") return <BadgeCamera onBadge={submit} onProblem={setCamera} onCancel={turnOff} />;

  return (
    <div className="form">
      <button type="button" className="button outline" disabled={isBusy} onClick={() => setCamera("on")}>
        <ScanQrCode size={20} aria-hidden="true" />
        Scan badge
      </button>
      {camera !== "off" && <p className="form-error" role="alert">{CAMERA_MESSAGES[camera]}</p>}
      {children}
    </div>
  );
}
