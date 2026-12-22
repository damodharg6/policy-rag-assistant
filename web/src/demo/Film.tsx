import { useEffect, useRef, useState } from "react";
import { CHAPTERS, chapterAt, LENGTH } from "./timeline";
import { Scene } from "./Scene";

const POSTER = 44; // seconds: a full picture to show before the film starts

export function Film() {
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const touched = useRef(false); // after the reader uses a control, never start by ourselves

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

  useEffect(() => {
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true;
    if (calm || !frame.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && !touched.current) setPlaying(true);
      },
      { threshold: 0.6 },
    );
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  function toggle() {
    touched.current = true;
    if (time >= LENGTH) setTime(0);
    setPlaying(!playing);
  }

  function jump(to: number) {
    touched.current = true;
    setTime(to);
  }

  const chapter = CHAPTERS[chapterAt(time)]!;
  return (
    <section id="film" aria-labelledby="film-title" className="mb-14 scroll-mt-6">
      <h2 id="film-title" className="text-3xl font-bold">
        Watch it work, in 50 seconds
      </h2>
      <div ref={frame} className="mt-5 overflow-hidden rounded-xl shadow-lift">
        <Scene time={time === 0 && !playing ? POSTER : time} />
      </div>
      <p className="mt-3 min-h-14 text-lg font-medium sm:hidden" aria-hidden="true">
        {chapter.text}
      </p>
      <div className="mt-3 flex items-center gap-4">
        <button type="button" onClick={toggle} className="button w-28 shrink-0">
          {playing ? "Pause" : time >= LENGTH ? "Replay" : "Play"}
        </button>
        <input
          type="range"
          min={0}
          max={LENGTH}
          step={0.01}
          value={time}
          onChange={(event) => jump(Number(event.target.value))}
          aria-label="Position in the film"
          aria-valuetext={`${Math.round(time)} seconds, ${chapter.name}`}
          className="h-6 min-w-0 flex-1 accent-accent"
        />
        <a href="film.mp4" download="policy-rag-assistant.mp4" className="link shrink-0">
          Save video
        </a>
      </div>
      <details className="mt-3">
        <summary className="w-fit cursor-pointer font-medium text-accent">
          Read the steps as text
        </summary>
        <ol className="mt-2 list-decimal space-y-1 pl-6">
          {CHAPTERS.map((item) => (
            <li key={item.name}>
              <strong>{item.name}.</strong> {item.text}
            </li>
          ))}
        </ol>
        <p className="mt-3 max-w-prose text-muted">
          The documents are invented. The bars, the distances, the scores and the order are real
          output from this project’s code. The bars show the first 24 of the 384 numbers. The
          model’s lines are written by hand, to show a line being removed.
        </p>
      </details>
    </section>
  );
}
