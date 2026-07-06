import { Fragment } from "react";

/**
 * Parse **bold** segments for inline rendering (no raw ** in UI).
 */
function splitBoldSegments(line) {
  const out = [];
  if (!line) return out;
  const re = /\*\*([^*]+)\*\*/g;
  let last = 0;
  let m;
  while ((m = re.exec(line)) !== null) {
    if (m.index > last) {
      out.push({ bold: false, text: line.slice(last, m.index) });
    }
    out.push({ bold: true, text: m[1] });
    last = m.index + m[0].length;
  }
  if (last < line.length) {
    out.push({ bold: false, text: line.slice(last) });
  }
  return out.length ? out : [{ bold: false, text: line }];
}

function InlineText({ children }) {
  const raw = String(children ?? "");
  const segs = splitBoldSegments(raw);
  return (
    <>
      {segs.map((seg, i) =>
        seg.bold ? (
          <strong key={i} className="font-semibold text-cx-fg">
            {seg.text.replace(/\*\*/g, "")}
          </strong>
        ) : (
          <Fragment key={i}>{seg.text.replace(/\*\*/g, "")}</Fragment>
        ),
      )}
    </>
  );
}

/**
 * Renders assistant answer: paragraphs, bullet lists, Label: lines — no raw **.
 */
export function CopilotAnswerBody({ text }) {
  if (!text?.trim()) return null;

  const normalized = text.replace(/\r\n/g, "\n").trim();
  const blocks = normalized.split(/\n{2,}/);

  return (
    <div className="space-y-3 text-[13px] leading-relaxed text-cx-fgMuted">
      {blocks.map((block, bi) => {
        const lines = block.split("\n");
        const nonEmpty = lines.map((l) => l.trimEnd());
        const bulletLines = nonEmpty.filter((l) => /^-\s+/.test(l));
        const isBulletBlock = bulletLines.length >= 1 && bulletLines.length === nonEmpty.filter((l) => l.trim()).length;

        if (isBulletBlock) {
          return (
            <ul key={bi} className="list-none space-y-2 pl-0">
              {bulletLines.map((line, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cx-accent/80" aria-hidden />
                  <span className="min-w-0">
                    <InlineText>{line.replace(/^-\s+/, "")}</InlineText>
                  </span>
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={bi} className="whitespace-pre-wrap">
            {nonEmpty.map((line, li) => (
              <Fragment key={li}>
                {li > 0 ? <br /> : null}
                <InlineText>{line}</InlineText>
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
