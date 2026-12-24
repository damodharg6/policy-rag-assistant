import { type RefObject, useEffect, useRef } from "react";
import { CONTENTS } from "./contents";

type Props = { sheets: RefObject<HTMLElement | null>; current: number; opened: HTMLElement | null };

/** Small pictures of the real pages. They are copies of the sheets, so they always show what is on them. */
export function Strip({ sheets, current, opened }: Props) {
  const strip = useRef<HTMLOListElement>(null);

  useEffect(() => {
    for (const { id } of CONTENTS) {
      const picture = sheets.current!.querySelector(`#${id}`)!.cloneNode(true) as HTMLElement;
      for (const item of [picture, ...picture.querySelectorAll("[id]")]) item.removeAttribute("id");
      picture.removeAttribute("data-page"); // so that the search reads each line once
      strip.current!.querySelector(`[data-picture="${id}"]`)!.replaceChildren(picture);
    }
  }, [sheets]);

  // The same line is marked on the small page.
  useEffect(() => {
    if (!opened || !strip.current) return;
    const sheet = opened.closest("section")!;
    const place = [...sheet.querySelectorAll(".line")].indexOf(opened);
    const line = strip.current.querySelectorAll(`[data-picture="${sheet.id}"] .line`)[place];
    line?.setAttribute("data-marked", "");
    return () => line?.removeAttribute("data-marked");
  }, [opened]);

  useEffect(() => {
    strip.current?.children[current - 1]?.scrollIntoView({ block: "nearest" });
  }, [current]);

  return (
    <ol ref={strip}>
      {CONTENTS.map(({ number, id, title }) => (
        <li key={id}>
          <div className="thumb">
            <div className="thumb-paper" aria-hidden="true" inert>
              <div className="thumb-scale" data-picture={id} />
            </div>
            <a
              href={`#${id}`}
              className="thumb-open"
              aria-current={number === current ? "page" : undefined}
            >
              {number}
              <span className="sr-only">. {title}</span>
            </a>
          </div>
        </li>
      ))}
    </ol>
  );
}
