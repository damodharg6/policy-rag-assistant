import { useEffect, useState } from "react";
import { CHAPTERS, chapterAt, LENGTH } from "./timeline";
import { Scene } from "./Scene";

const POSTER = 48; // seconds: a full picture to show before the film starts

export function Film() {
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let request = requestAnimationFrame(function step(now) {
      const passed = (now - last) / 1000; // before the next line changes "last"
      last = now;
      setTime((current) => Math.min(LENGTH, current + passed));
      request = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(request);
  }, [playing]);

  useEffect(() => {
    if (time >= LENGTH) setPlaying(false);
  }, [time]);

  function toggle() {
    if (time >= LENGTH) setTime(0);
    setPlaying(!playing);
  }

  const shown = time === 0 && !playing ? POSTER : time;
  const words = (at: number) => CHAPTERS[chapterAt(at)]!;
  return (
    <figure id="film" className="figure film">
      <Scene time={shown} />
      <p className="film-words" aria-hidden="true">
        {words(shown).text}
      </p>
      <div className="film-controls">
        <button type="button" onClick={toggle} className="paper-key paper-key-full w-[6.5em]">
          {playing ? "Pause" : time >= LENGTH ? "Replay" : "Play"}
        </button>
        <input
          type="range"
          min={0}
          max={LENGTH}
          step={0.01}
          value={time}
          onChange={(event) => setTime(Number(event.target.value))}
          aria-label="Position in the film"
          aria-valuetext={`${Math.round(time)} seconds, ${words(time).name}`}
          className="h-6 min-w-0 flex-1 accent-ink"
        />
        <a href="film.mp4" download="policy-rag-assistant.mp4">
          Save video
        </a>
      </div>
      <figcaption className="caption">
        <b>Figure 1.</b> One question on its way through the assistant, in 50 seconds.
        <details className="mt-1">
          <summary>Read the steps as text</summary>
          <ol className="mt-1 list-decimal pl-[1.6em]">
            {CHAPTERS.map((item) => (
              <li key={item.name}>
                <strong>{item.name}.</strong> {item.text}
              </li>
            ))}
          </ol>
          <p className="mt-2">
            The documents are invented. The bars, the distances, the scores and the order are real
            output from this project’s code. The bars show the first 24 of the 384 numbers. The
            model’s lines are written by hand, to show a line being removed.
          </p>
        </details>
      </figcaption>
    </figure>
  );
}
