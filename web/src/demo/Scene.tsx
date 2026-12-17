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

const FLAGS = ["#f3c63a", "#f4a3bb", "#8cc4ee", "#9fd08a", "#f5aa6a"];
const INK = "#17322f";
const MUTED = "#506461";
const LINE = "#c3d0cd";
const ACCENT = "#0a6255";
const PROBLEM = "#a3261c";

/** One picture of the film. The same time always gives the same picture. */
export function Scene({ time }: { time: number }) {
  return (
    <svg
      viewBox="0 0 1280 720"
      className="block w-full"
      role="img"
      aria-label="Animated film of the assistant at work. The same steps are written below the film."
    >
      <rect width="1280" height="720" fill="#e9efee" />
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
        const scan = DOCUMENT.top + 76 + ((time - 1.4) / 4) * 250;
        return (
          <g key={title} opacity={enter} transform={`translate(0 ${(1 - enter) * 60})`}>
            <rect
              x={x}
              y={DOCUMENT.top}
              width={DOCUMENT.width}
              height={DOCUMENT.height}
              rx="6"
              fill="#fff"
              stroke={LINE}
              strokeWidth="2"
            />
            <text x={x + 24} y={DOCUMENT.top + 38} fontSize="21" fontWeight="700" fill={INK}>
              {title.replace("Practice Rules on ", "")}
            </text>
            <text x={x + 24} y={DOCUMENT.top + 62} fontSize="16" fill={MUTED}>
              Practice rules, PDF
            </text>
            {time > 1.4 && time < 5.4 && (
              <rect
                x={x - 10}
                y={scan}
                width={DOCUMENT.width + 20}
                height="5"
                rx="2.5"
                fill={ACCENT}
              />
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
  const fontSize = 16 + 3 * progress(time, 7, 8);
  const textLeft = box.x + 16 + flag * 46;
  const short = onGrid === 0 && isDot < 0.5 && time > 8;
  return (
    <g opacity={opacity}>
      <rect
        x={box.x}
        y={box.y}
        width={box.width}
        height={box.height}
        rx={8 + isDot * 14}
        fill="#fff"
        stroke={isBest ? ACCENT : LINE}
        strokeWidth={isBest ? 3 : 2}
      />
      <text
        x={textLeft}
        y={box.y + 28}
        fontSize={isDot > 0.5 ? 16 : fontSize}
        fontWeight="600"
        fill={INK}
      >
        {isDot > 0.5 ? part.section.replace(/^\d+\. /, "") : part.section}
      </text>
      <text x={textLeft} y={box.y + 50} fontSize="15" fill={MUTED} opacity={1 - isDot}>
        {short
          ? `${part.title.replace("Practice Rules on ", "")}, page ${part.page}`
          : `Page ${part.page}`}
      </text>
      <g opacity={onGrid * (1 - numbers)}>
        {wrap(part.text, 32)
          .slice(0, 4)
          .map((row, line) => (
            <text
              key={row}
              x={box.x + 16}
              y={box.y + 78 + line * 21}
              fontSize="15"
              fill={INK}
              fontFamily="'Source Serif 4 Variable', Georgia, serif"
            >
              {line === 3 && wrap(part.text, 32).length > 4 ? `${row} …` : row}
            </text>
          ))}
      </g>
      <Numbers
        values={part.numbers}
        x={box.x + 16}
        y={box.y + 110}
        opacity={numbers * onGrid}
        grow={numbers}
      />
      {flag > 0 && <Flag x={box.x + 14} y={box.y + 16} number={rank + 1} scale={flag} />}
    </g>
  );
}

type NumbersProps = { values: number[]; x: number; y: number; opacity: number; grow: number };

/** The first 24 of the 384 numbers, drawn as bars above and below a line. */
function Numbers({ values, x, y, opacity, grow }: NumbersProps) {
  if (opacity === 0) return null;
  return (
    <g opacity={opacity}>
      {values.map((value, index) => {
        const height = Math.max(2, Math.min(42, Math.abs(value) * 420)) * grow;
        return (
          <rect
            key={index}
            x={x + index * 10}
            y={value > 0 ? y - height : y}
            width="7"
            height={height}
            rx="1.5"
            fill={value > 0 ? ACCENT : "#f5aa6a"}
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
          rx={distance(closeness) * 1.85}
          ry={distance(closeness) * 0.88}
          fill="none"
          stroke="#9fb3af"
          strokeWidth="2"
          strokeDasharray="4 7"
        />
      ))}
    </g>
  );
}

function QuestionMap({ time }: { time: number }) {
  const box = progress(time, 17.2, 17.7) * (1 - progress(time, 23.4, 23.9));
  if (box === 0) return null;
  return (
    <g>
      <g opacity={box}>
        <rect x={CENTRE.x - 168} y={CENTRE.y - 44} width="336" height="88" rx="12" fill={INK} />
        {wrap(typed(question, time, 17.5, 18.8), 30).map((row, index) => (
          <text
            key={index}
            x={CENTRE.x}
            y={CENTRE.y - 12 + index * 26}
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
              y={CENTRE.y + 33 - Math.min(9, Math.abs(value) * 90)}
              width="7"
              height={Math.min(9, Math.abs(value) * 90)}
              fill={FLAGS[0]}
            />
          ))}
        </g>
      </g>
    </g>
  );
}

/** The re-ranker's real score for each part, next to its row in the list. */
function Scores({ time }: { time: number }) {
  const shown = progress(time, 25.4, 26.2) * (1 - progress(time, 29.9, 30.4));
  if (shown === 0) return null;
  const zero = 860;
  return (
    <g opacity={shown}>
      <text x="610" y="92" fontSize="19" fontWeight="700" fill={MUTED}>
        How well each part answers the question
      </text>
      <line x1={zero} x2={zero} y1="112" y2="490" stroke={LINE} strokeWidth="2" />
      {parts.map((part, index) => {
        const score = scores.get(part.id);
        if (score === undefined) return null;
        const row = partAt(time, index).box.y + 33;
        const grow = progress(time, 25.8, 27);
        const width = Math.abs(score) * 48 * grow;
        return (
          <g key={part.id}>
            <rect
              x={score > 0 ? zero : zero - width}
              y={row - 13}
              width={width}
              height="26"
              rx="4"
              fill={score > 0 ? ACCENT : "#f5aa6a"}
            />
            <text
              x={score > 0 ? zero + width + 12 : zero - width - 12}
              y={row + 7}
              fontSize="19"
              fontWeight="600"
              fill={INK}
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

function Writing({ time }: { time: number }) {
  const shown = progress(time, 30.3, 31) * (1 - progress(time, 43.4, 44.1));
  if (shown === 0) return null;
  return (
    <g opacity={shown}>
      <rect
        x="610"
        y="112"
        width="594"
        height="378"
        rx="10"
        fill="#fff"
        stroke={LINE}
        strokeWidth="2"
      />
      <text x="636" y="152" fontSize="19" fontWeight="700" fill={MUTED}>
        {time < 37.5 ? "The model writes" : "The check"}
      </text>
      {lines.map((line, index) => {
        const start = 31.2 + index * 2;
        const verdict = progress(time, 38.2 + index * 1.4, 38.7 + index * 1.4);
        const y = 192 + index * 100;
        const rows = wrap(typed(line.written, time, start, start + 1.7), 47);
        const good = line.text !== null;
        return (
          <g key={line.written}>
            {rows.map((row, number) => (
              <text
                key={number}
                x="636"
                y={y + number * 29}
                fontSize="23"
                fontWeight="500"
                fill={verdict > 0.5 && !good ? PROBLEM : INK}
                textDecoration={verdict > 0.5 && !good ? "line-through" : undefined}
              >
                {row}
              </text>
            ))}
            <text
              x="636"
              y={y + rows.length * 29 + 2}
              fontSize="18"
              fontWeight="600"
              fill={good ? ACCENT : PROBLEM}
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

function Ending({ time }: { time: number }) {
  const shown = progress(time, 44, 44.9);
  if (shown === 0) return null;
  const source = parts[0]!;
  const kept = lines.filter((line) => line.text !== null);
  const marker = progress(time, 45.6, 47);
  return (
    <g opacity={shown}>
      <text x="76" y="150" fontSize="30" fontWeight="700" fill={INK}>
        {question}
      </text>
      {kept.map((line, index) => (
        <g key={line.written}>
          {wrap(line.text ?? "", 40).map((row, number, all) => (
            <g key={row}>
              <text x="76" y={214 + index * 100 + number * 34} fontSize="26" fill={INK}>
                {row}
              </text>
              {number === all.length - 1 && (
                <Flag
                  x={84 + row.length * 11.4}
                  y={192 + index * 100 + number * 34}
                  number={1}
                  scale={1}
                />
              )}
            </g>
          ))}
        </g>
      ))}
      <rect
        x="690"
        y="180"
        width="514"
        height="268"
        rx="8"
        fill="#fff"
        stroke={INK}
        strokeWidth="3"
      />
      <Flag x={714} y={202} number={1} scale={1} />
      <text x="764" y="222" fontSize="21" fontWeight="700" fill={INK}>
        {source.title}
      </text>
      <text x="764" y="248" fontSize="17" fill={MUTED}>
        Page {source.page} of the PDF
      </text>
      {wrap(source.text, 48).map((row, index) => (
        <g key={row}>
          <rect
            x="712"
            y={270 + index * 30}
            width={Math.max(0, Math.min(1, marker * 5 - index)) * 468}
            height="27"
            fill={FLAGS[0]}
            opacity="0.45"
          />
          <text
            x="716"
            y={290 + index * 30}
            fontSize="20"
            fill={INK}
            fontFamily="'Source Serif 4 Variable', Georgia, serif"
          >
            {row}
          </text>
        </g>
      ))}
    </g>
  );
}

type FlagProps = { x: number; y: number; number: number; scale: number };

function Flag({ x, y, number, scale }: FlagProps) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M0 0h28l10 13-10 13H0z" fill={FLAGS[number - 1]} />
      <text x="11" y="19" fontSize="17" fontWeight="700" fill={INK}>
        {number}
      </text>
    </g>
  );
}

function Caption({ time }: { time: number }) {
  const index = chapterAt(time);
  const chapter = CHAPTERS[index]!;
  const shown = progress(time, chapter.at, chapter.at + 0.5);
  return (
    <g>
      <rect y="560" width="1280" height="160" fill={INK} />
      {CHAPTERS.map((item, number) => (
        <rect
          key={item.name}
          x={76 + number * 142}
          y="560"
          width="134"
          height="6"
          fill={number <= index ? FLAGS[0] : "#3d5754"}
        />
      ))}
      <g opacity={shown}>
        <text x="76" y="616" fontSize="25" fontWeight="700" fill={FLAGS[0]}>
          {index + 1}. {chapter.name}
        </text>
        <text x="76" y="662" fontSize="32" fontWeight="600" fill="#fff">
          {chapter.text}
        </text>
      </g>
      <text x="1204" y="616" fontSize="16" fill="#b9c9c6" textAnchor="end">
        Invented practice text
      </text>
    </g>
  );
}
