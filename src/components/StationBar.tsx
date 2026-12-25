import { LogOut } from "lucide-react";

import { config } from "../lib/config";
import Wordmark from "./Wordmark";

type Props = {
  nurse?: string;
  endLabel?: string;
  /** Left out while nobody is signed in. */
  onEnd?: () => void;
};

export default function StationBar({ nurse, endLabel, onEnd }: Props) {
  return (
    <header className="station-bar">
      <div className="station-identity">
        <Wordmark />
        <span className="station-label">{config.stationName}</span>
      </div>
      <div className="shift">
        {nurse && (
          <span className="nurse">
            <span className="presence" aria-hidden="true" />
            {nurse}
          </span>
        )}
        {onEnd && (
          <button type="button" className="button outline compact" onClick={onEnd}>
            <LogOut size={16} aria-hidden="true" />
            {endLabel}
          </button>
        )}
      </div>
    </header>
  );
}
