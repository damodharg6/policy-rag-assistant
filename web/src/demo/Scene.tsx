import {
  CENTRE,
  CHAPTERS,
  chapterAt,
  distance,
  DOCUMENT,
  documentLeft,
  lines,
  partAt,
  parts,
  progress,
  question,
  questionNumbers,
  scores,
  titles,
  typed,
  wrap,
} from "./timeline";

const BED = "#4b5058";
const BAR = "#2b2f35";
const FIELD = "#22252a";
const LIGHT = "#f4f5f7";
const INK = "#17181b";
const MUTED = "#565a61";
const LINE = "#c8cbd0";
const PEN = "#193aab";
const MARKER = "#ff9ccb";
const SCREEN = "'Public Sans Variable', system-ui, sans-serif";
const HAND = "Kalam, cursive";

const short = (title: string) => title.replace("Practice Rules on ", "");

/** One picture of the film. The same time always gives the same picture. */
export function Scene({ time }: { time: number }) {
  return (
    <svg
      viewBox="0 0 1280 720"
      className="block"
      role="img"
      aria-label="Animated film of the assistant at work. The same steps are written below the film."
      fontFamily="'STIX Two Text Variable', 'Times New Roman', serif"
    >
      <rect width="1280" height="720" fill={BED} />
      <Documents time={time} />
      <Rings time={time} />
      {parts.map((part, index) => (
        <Part key={part.id} time={time} index={index} />
      ))}
      <QuestionMap time={time} />
      <Scores time={time} />
      <Writing time={time} />
      <Ending time={time} />
      <Caption time={time} />
    </svg>
  );
}

function Documents({ time }: { time: number }) {
  const gone = progress(time, 7, 8.4);
  if (gone === 1) return null;
  return (
    <g opacity={1 - gone}>
      {titles.map((title, index) => {
        const enter = progress(time, index * 0.25, 1 + index * 0.25);
        const x = documentLeft(index);
        const scan = DOCUMENT.top + 76 + ((time - 1.4) / 4) * 300;
        return (
          <g key={title} opacity={enter} transform={`translate(0 ${(1 - enter) * 60})`}>
            <rect x={x} y={DOCUMENT.top} width={DOCUMENT.width} height={DOCUMENT.height} fill="#fff" />
            <text x={x + 24} y={DOCUMENT.top + 42} fontSize="27" fontWeight="700" fill={INK}>
              {short(title)}
            </text>
            <text x={x + 24} y={DOCUMENT.top + 70} fontSize="20" fontStyle="italic" fill={MUTED}>
              Practice rules, PDF
            </text>
            {time > 1.4 && time < 5.4 && (
              <rect x={x - 12} y={scan} width={DOCUMENT.width + 24} height="5" fill={PEN} />
            )}
          </g>
        );
      })}
    </g>
  );
}

function Part({ time, index }: { time: number; index: number }) {
  const part = parts[index]!;
  const { box, opacity, numbers, isDot, flag, rank } = partAt(time, index);
  if (opacity === 0) return null;
  const onGrid = progress(time, 7.2, 8.4) * (1 - progress(time, 15.8, 16.4));
  const isBest = time > 20.5 && part.id === parts[0]!.id;
  const textLeft = box.x + 16 + flag * 40;
  const inList = onGrid === 0 && isDot < 0.5 && time > 8;
  return (
    <g opacity={opacity}>
      <rect
        x={box.x}
        y={box.y}
        width={box.width}
        height={box.height}
        fill="#fff"
        stroke={isBest ? PEN : LINE}
        strokeWidth={isBest ? 5 : 1.5}
      />
      <text x={textLeft} y={box.y + 29} fontSize="21" fontWeight="600" fill={INK}>
        {isDot > 0.5 ? part.section.replace(/^\d+\. /, "") : part.section}
      </text>
      <text x={textLeft} y={box.y + 53} fontSize="19" fill={MUTED} opacity={1 - isDot}>
        {inList ? `${short(part.title)}, page ${part.page}` : `Page ${part.page}`}
      </text>
      <g opacity={onGrid * (1 - numbers)}>
        {wrap(part.text, 30)
          .slice(0, 4)
          .map((row, line, rows) => (
            <text key={row} x={box.x + 16} y={box.y + 84 + line * 23} fontSize="19" fill={INK}>
              {line === rows.length - 1 && wrap(part.text, 30).length > 4 ? `${row} …` : row}
            </text>
          ))}
      </g>
      <Numbers
        values={part.numbers}
        x={box.x + 16}
        y={box.y + 118}
        opacity={numbers * onGrid}
        grow={numbers}
      />
      {flag > 0 && (
        <text x={box.x + 22} y={box.y + 43} fontSize="30" fill={INK} opacity={flag}>
          {rank + 1}
        </text>
      )}
    </g>
  );
}

type NumbersProps = { values: number[]; x: number; y: number; opacity: number; grow: number };

/** The first 24 of the 384 numbers: black bars above zero, white bars below. */
function Numbers({ values, x, y, opacity, grow }: NumbersProps) {
  if (opacity === 0) return null;
  return (
    <g opacity={opacity}>
      <line x1={x} x2={x + values.length * 10.2} y1={y} y2={y} stroke={INK} />
      {values.map((value, index) => {
        const height = Math.max(2, Math.min(42, Math.abs(value) * 420)) * grow;
        return (
          <rect
            key={index}
            x={x + index * 10.2 + 1}
            y={value > 0 ? y - height : y}
            width="7"
            height={height}
            fill={value > 0 ? INK : "#fff"}
            stroke={INK}
          />
        );
      })}
    </g>
  );
}

/** Rings of equal closeness around the question. */
function Rings({ time }: { time: number }) {
  const shown = progress(time, 18.6, 19.6) * (1 - progress(time, 23.4, 24));
  if (shown === 0) return null;
  return (
    <g opacity={shown}>
      {[0.8, 0.7, 0.6].map((closeness) => (
        <ellipse
          key={closeness}
          cx={CENTRE.x}
          cy={CENTRE.y}
          rx={distance(closeness) * 1.98}
          ry={distance(closeness) * 0.9}
          fill="none"
          stroke="#aab0b9"
          strokeWidth="2"
          strokeDasharray="4 7"
        />
      ))}
    </g>
  );
}

/** The question looks like the question field of the reader. */
function QuestionMap({ time }: { time: number }) {
  const shown = progress(time, 17.2, 17.7) * (1 - progress(time, 23.4, 23.9));
  if (shown === 0) return null;
  return (
    <g opacity={shown} fontFamily={SCREEN}>
      <rect
        x={CENTRE.x - 172}
        y={CENTRE.y - 48}
        width="344"
        height="96"
        fill={FIELD}
        stroke="#fff"
        strokeWidth="2"
      />
      {wrap(typed(question, time, 17.5, 18.8), 28).map((row, index) => (
        <text
          key={index}
          x={CENTRE.x}
          y={CENTRE.y - 15 + index * 27}
          fontSize="21"
          fontWeight="600"
          fill="#fff"
          textAnchor="middle"
        >
          {row}
        </text>
      ))}
      <g opacity={progress(time, 18.9, 19.5)}>
        {questionNumbers.map((value, index) => (
          <rect
            key={index}
            x={CENTRE.x - 119 + index * 10}
            y={CENTRE.y + 38 - Math.min(11, Math.abs(value) * 100)}
            width="7"
            height={Math.min(11, Math.abs(value) * 100)}
            fill="#fff"
          />
        ))}
      </g>
    </g>
  );
}

/** The re-ranker's real score for each part, next to its row in the list. */
function Scores({ time }: { time: number }) {
  const shown = progress(time, 25.4, 26.2) * (1 - progress(time, 29.9, 30.4));
  if (shown === 0) return null;
  const zero = 880;
  return (
    <g opacity={shown} fontFamily={SCREEN} fill={LIGHT}>
      <text x="620" y="84" fontSize="21" fontWeight="600">
        How well each part answers the question
      </text>
      <line x1={zero} x2={zero} y1="106" y2="496" stroke={LIGHT} strokeWidth="2" />
      {parts.map((part, index) => {
        const score = scores.get(part.id);
        if (score === undefined) return null;
        const row = partAt(time, index).box.y + 33;
        const grow = progress(time, 25.8, 27);
        const width = Math.abs(score) * 44 * grow;
        return (
          <g key={part.id}>
            <rect
              x={score > 0 ? zero : zero - width}
              y={row - 14}
              width={width}
              height="28"
              fill={score > 0 ? LIGHT : BED}
              stroke={LIGHT}
              strokeWidth="2"
            />
            <text
              x={score > 0 ? zero + width + 14 : zero - width - 14}
              y={row + 8}
              fontSize="22"
              fontWeight="600"
              textAnchor={score > 0 ? "start" : "end"}
              opacity={grow}
            >
              {score.toFixed(1)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** The model writes. Then the check goes over it with a pen. */
function Writing({ time }: { time: number }) {
  const shown = progress(time, 30.3, 31) * (1 - progress(time, 43.4, 44.1));
  if (shown === 0) return null;
  return (
    <g opacity={shown}>
      <rect x="610" y="106" width="610" height="390" fill="#fff" />
      <text x="640" y="150" fontSize="22" fontStyle="italic" fill={MUTED}>
        {time < 37.5 ? "The model writes" : "The check"}
      </text>
      {lines.map((line, index) => {
        const start = 31.2 + index * 2;
        const verdict = progress(time, 38.2 + index * 1.4, 38.7 + index * 1.4);
        const y = 194 + index * 102;
        const rows = wrap(typed(line.written, time, start, start + 1.7), 47);
        const good = line.text !== null;
        return (
          <g key={line.written}>
            {rows.map((row, number) => (
              <g key={number}>
                <text x="640" y={y + number * 30} fontSize="26" fill={INK}>
                  {row}
                </text>
                {!good && (
                  <path
                    d={`M634 ${y + number * 30 - 6} l${verdict * (row.length * 10.5 + 12)} -4`}
                    stroke={PEN}
                    strokeWidth="3"
                    strokeLinecap="round"
                    opacity={verdict > 0 ? 1 : 0}
                  />
                )}
              </g>
            ))}
            <text
              x="640"
              y={y + rows.length * 30 + 3}
              fontSize="23"
              fontFamily={HAND}
              fill={PEN}
              opacity={verdict}
            >
              {good ? `Source ${line.sources[0]} is real. Kept.` : "There is no source 8. Removed."}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** The answer on its slip, and the page with the marked line. */
function Ending({ time }: { time: number }) {
  const shown = progress(time, 44, 44.9);
  if (shown === 0) return null;
  const source = parts[0]!;
  const kept = lines.filter((line) => line.text !== null);
  const marker = progress(time, 45.6, 47.6);
  const rows = wrap(source.text, 45);
  return (
    <g opacity={shown}>
      <rect x="684" y="96" width="536" height="376" fill="#fff" />
      <text x="710" y="140" fontSize="21" fontWeight="700" fill={INK}>
        {question}
      </text>
      <line x1="710" x2="1194" y1="158" y2="158" stroke={INK} strokeWidth="1.5" />
      {kept.map((line, index) => (
        <g key={line.written}>
          {wrap(line.text ?? "", 38).map((row, number, all) => (
            <g key={row}>
              <text x="710" y={204 + index * 118 + number * 34} fontSize="27" fill={INK}>
                {row}
              </text>
              {number === all.length - 1 && (
                <Flag
                  x={726 + row.length * 10.6}
                  y={180 + index * 118 + number * 34}
                  page={source.page}
                />
              )}
            </g>
          ))}
        </g>
      ))}

      <rect x="60" y="40" width="580" height="490" fill="#fff" />
      <text x="108" y="98" fontSize="22" fontStyle="italic" fill={MUTED}>
        {source.title}
      </text>
      <text x="108" y="152" fontSize="28" fontWeight="700" fill={INK}>
        {source.section}
      </text>
      {rows.map((row, index) => (
        <g key={row}>
          <rect
            x="104"
            y={178 + index * 36}
            width={Math.max(0, Math.min(1, marker * rows.length - index)) * (row.length * 10.4 + 8)}
            height="31"
            fill={MARKER}
          />
          <text x="108" y={202 + index * 36} fontSize="25" fill={INK}>
            {row}
          </text>
        </g>
      ))}
      <text x="590" y="506" fontSize="20" fill={MUTED} textAnchor="end">
        Page {source.page}
      </text>
    </g>
  );
}

function Flag({ x, y, page }: { x: number; y: number; page: number }) {
  return (
    <g transform={`translate(${x} ${y})`} fontFamily={SCREEN}>
      <path d="M12 0h52v30H12L0 15z" fill={MARKER} />
      <text x="20" y="22" fontSize="19" fontWeight="650" fill={INK}>
        p. {page}
      </text>
    </g>
  );
}

function Caption({ time }: { time: number }) {
  const index = chapterAt(time);
  const chapter = CHAPTERS[index]!;
  const shown = progress(time, chapter.at, chapter.at + 0.5);
  return (
    <g fontFamily={SCREEN}>
      <rect y="560" width="1280" height="160" fill={BAR} />
      {CHAPTERS.map((item, number) => (
        <rect
          key={item.name}
          x={60 + number * 145}
          y="560"
          width="137"
          height="6"
          fill={number <= index ? "#fff" : "#666c75"}
        />
      ))}
      <g opacity={shown}>
        <text x="60" y="618" fontSize="24" fill="#c9cdd4">
          {index + 1}. {chapter.name}
        </text>
        <text x="60" y="666" fontSize="29" fontWeight="600" fill="#fff">
          {chapter.text}
        </text>
      </g>
      <text x="1212" y="618" fontSize="20" fill="#c9cdd4" textAnchor="end">
        Invented practice text
      </text>
    </g>
  );
}
