import { QRCamera, QRCanvas, frameLoop } from "qr/dom.js";

import { isBadge } from "./badge";

/** The side of the screen, where a caregiver holds up the badge; a browser without one there uses another camera. */
const CAMERA: MediaTrackConstraints = { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } };

export type CameraProblem = "refused" | "unavailable";

type BadgeWatcher = {
  onBadge: (badge: string) => void;
  /** The camera sees a QR code that is no badge, and goes on looking. */
  onOtherCode: () => void;
  onProblem: (problem: CameraProblem) => void;
};

/** Shows the camera in `player` until it sees a badge, fails, or the returned function stops it. */
export function watchForBadge(player: HTMLVideoElement, { onBadge, onOtherCode, onProblem }: BadgeWatcher): () => void {
  let isStopped = false;
  let release = () => {};

  function stop() {
    isStopped = true;
    release();
  }

  function fail(problem: CameraProblem, reason: string) {
    if (isStopped) return;
    stop();
    console.warn(JSON.stringify({ event: "badge_camera_failed", problem, reason, outcome: "failure" }));
    onProblem(problem);
  }

  async function open() {
    const stream = await navigator.mediaDevices.getUserMedia({ video: CAMERA });
    if (isStopped) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    stream.getVideoTracks()[0]?.addEventListener("ended", () => fail("unavailable", "TrackEnded"));

    const camera = new QRCamera(player, stream);
    const canvas = new QRCanvas();
    const stopFrames = frameLoop(() => void readFrame(camera, canvas).catch(failWith), player);
    release = () => {
      stopFrames();
      camera.stop();
      player.srcObject = null;
    };
  }

  async function readFrame(camera: QRCamera, canvas: QRCanvas) {
    const scannedText = await camera.readFrame(canvas, true);
    if (isStopped || typeof scannedText !== "string") return;
    if (!isBadge(scannedText)) {
      onOtherCode();
      return;
    }
    stop();
    onBadge(scannedText);
  }

  function failWith(failure: unknown) {
    const reason = failure instanceof Error ? failure.name : "Unknown";
    fail(reason === "NotAllowedError" ? "refused" : "unavailable", reason);
  }

  open().catch(failWith);
  return stop;
}
