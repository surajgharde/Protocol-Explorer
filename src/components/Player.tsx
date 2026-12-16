"use client";

import { ChevronDown, Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import type { Packet } from "@/data/types";
import type { PlaybackState } from "@/lib/usePlayback";

export function Player({ playback, packets, reset }: {
  playback: PlaybackState;
  packets: Packet[];
  reset: () => void;
}) {
  const { delivered, playing, atEnd, flight, currentIndex } = playback;
  const progress = delivered + (flight?.progress ?? 0);
  const label = playing ? "Pause" : atEnd ? "Replay" : "Play";

  return (
    <div className="player" role="group" aria-label="Playback">
      <button className="play-btn" onClick={playback.toggle} title={label + " (Space)"}>
        {playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
        {label}
      </button>
      <button className="icon-btn" onClick={playback.back} disabled={!progress}
        aria-label="Previous packet" title="Previous packet (←)"><SkipBack size={16} /></button>
      <button className="icon-btn" onClick={playback.step} disabled={atEnd}
        aria-label="Next packet" title="Next packet (→)"><SkipForward size={16} /></button>
      <button className="icon-btn" onClick={reset} title="Reset (R)" aria-label="Reset">
        <RotateCcw size={16} />
      </button>
      <div className="scrubber">
        <div className="track">
          <div style={{ width: `${progress / packets.length * 100}%` }} />
        </div>
        <input type="range" aria-label="Seek to packet" min={0} max={packets.length}
          value={currentIndex + 1} aria-valuetext={`Packet ${currentIndex + 1} of ${packets.length}`}
          onChange={(event) => {
            const next = Number(event.target.value);
            if (next) playback.seekTo(next - 1);
            else reset();
          }} />
      </div>
      <span className="counter"><span>Packet </span>{currentIndex + 1} / {packets.length}</span>
      <label className="speed">
        {playback.speed}× <ChevronDown size={14} />
        <select aria-label="Playback speed" value={playback.speed}
          onChange={(e) => playback.setSpeed(Number(e.target.value))}>
          {[0.5, 1, 1.5, 2, 4].map((s) => <option key={s} value={s}>{s}×</option>)}
        </select>
      </label>
    </div>
  );
}