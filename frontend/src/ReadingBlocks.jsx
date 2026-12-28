import { memo, useEffect, useId, useRef, useState } from "react";
import { Check, Copy, Lightbulb } from "lucide-react";
import "./prose.css";

// React escapes all literal text. No HTML is injected, including imported markup.
export function inline(text, marked = false) {
  const token =
    /(<mark>[^\n]+?<\/mark>|==(?!=)[^=\n]+==|\x60[^\x60\n]+\x60|\*\*[^*\n]+\*\*|~~[^~\n]+~~|\*[^*\n]+\*|\[[^\[\]\n]+\]\(https?:\/\/[^\s)]+\))/gi;
  return text.split(token).map((part, i) => {
    if (i % 2 === 0) return part;
    if (!marked && part.toLowerCase().startsWith("<mark>"))
      return <mark key={i}>{inline(part.slice(6, -7), true)}</mark>;
    if (!marked && part.startsWith("=="))
      return <mark key={i}>{inline(part.slice(2, -2), true)}</mark>;
    if (part.startsWith("==") || part.startsWith("<")) return part;
    if (part.startsWith("**"))
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("*")) return <em key={i}>{part.slice(1, -1)}</em>;
    if (part.startsWith("~~")) return <del key={i}>{part.slice(2, -2)}</del>;
    if (part.startsWith("[")) {
      const end = part.indexOf("](");
      return (
        <a
          key={i}
          target="_blank"
          rel="noopener noreferrer"
          href={part.slice(end + 2, -1)}
        >
          {part.slice(1, end)}
        </a>
      );
    }
    return <code key={i}>{part.slice(1, -1)}</code>;
  });
}
const keywords = new Set(
  "abstract as async await boolean break case catch class const continue def default do double else enum export extends false final float for from function if implements import in instanceof int interface let long new null package private protected public record return static string super switch this throw throws true try typeof undefined var void while with yield print none and or not is select insert update delete into values create alter drop table where join left right order by group having limit on distinct count desc asc primary key set varchar truncate database schema index view returning offset rollback commit union exists between like inner outer full cascade references".split(
    " ",
  ),
);
function highlight(code, lang) {
  const hash = /^(py|python|shell|sh|bash|yml|yaml|ruby|rb)$/i.test(lang);
  const sql = /^(sql|postgres|postgresql)$/i.test(lang);
  const comment = hash ? "#[^\\n]*" : sql ? "--[^\\n]*" : "//[^\\n]*";
  const token = new RegExp(
    "(" +
      comment +
      String.raw`|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\x60[^\x60]*\x60|\b\d+(?:\.\d+)?\b|\b[a-zA-Z_]\w*\b)`,
    "g",
  );
  return code.split(token).map((value, i) => {
    if (i % 2 === 0) return value;
    const type = /^['"\x60]/.test(value)
      ? "string"
      : /^\d/.test(value)
        ? "number"
        : /^(?:\/|#|--)/.test(value)
          ? "comment"
          : keywords.has(value.toLowerCase())
            ? "keyword"
            : null;
    return type ? (
      <span key={i} className={"syntax-" + type}>
        {value}
      </span>
    ) : (
      value
    );
  });
}
function FlowDiagram({ flow: { width, height, w, h, nodes, paths } }) {
  const marker = useId();
  return (
    <div style={{ overflowX: "auto", padding: "10px 0" }}>
      <svg
        role="img"
        aria-label="流程图"
        viewBox={"0 0 " + width + " " + height}
        width={width}
        style={{
          display: "block",
          margin: "auto",
          maxWidth: "100%",
          minWidth: width * 0.82,
          height: "auto",
        }}
      >
        <defs>
          <marker
            id={marker}
            markerWidth="7"
            markerHeight="7"
            refX="6"
            refY="3.5"
            orient="auto"
          >
            <path d="M0 0 L7 3.5 L0 7 Z" fill="#3d99c4" />
          </marker>
        </defs>
        {paths.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke="#3d99c4"
            strokeWidth="1.8"
            markerEnd={"url(#" + marker + ")"}
          />
        ))}
        {nodes.map((n) => (
          <g key={n.id}>
            <rect
              x={n.x - w / 2}
              y={n.y - h / 2}
              width={w}
              height={h}
              rx="10"
              fill={n.next.length ? "#e4f6ff" : "#e2f8f1"}
              stroke={n.next.length ? "#53b2df" : "#46ad95"}
            />
            {n.lines.map((line, i) => (
              <text
                key={i}
                x={n.x}
                y={n.y + (i - (n.lines.length - 1) / 2) * 22}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#17435e"
                fontSize="14"
                fontWeight="550"
              >
                {line}
              </text>
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
}
function Snippet({ block }) {
  const [source, setSource] = useState(false);
  const [status, setStatus] = useState("复制");
  const timer = useRef();
  const code = block.lines.join("\n");
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("已复制");
    } catch {
      setStatus("请手动复制");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("复制"), 1800);
  }
  return (
    <div className="snippet">
      <div className="snippetHead">
        <span>{block.flow ? "流程图" : block.language || "代码块"}</span>
        {block.flow && (
          <button type="button" onClick={() => setSource(!source)}>
            {source ? "查看流程图" : "查看源码"}
          </button>
        )}
        <button
          type="button"
          onClick={copy}
          aria-label="复制代码"
          aria-live="polite"
        >
          {status === "已复制" ? <Check /> : <Copy />}
          {status}
        </button>
      </div>
      {block.flow && !source ? (
        <FlowDiagram flow={block.flow} />
      ) : (
        <pre>
          <span className="lineNumbers" aria-hidden="true">
            {block.lines.map((_, i) => i + 1).join("\n")}
          </span>
          <code>{highlight(code, block.language)}</code>
        </pre>
      )}
    </div>
  );
}
export const TextBlocks = memo(function TextBlocks({
  blocks,
  sources,
  locate,
}) {
  function render(text) {
    const parts = inline(text);
    if (!sources?.length) return parts;
    return parts.map((part, i) =>
      typeof part !== "string"
        ? part
        : part.split(/(\[\d+\])/g).map((piece, n) => {
            if (n % 2 === 0) return piece;
            const source = sources.find(
              (s) => s.ordinal === Number(piece.slice(1, -1)),
            );
            return source?.document_id ? (
              <button
                key={i + "-" + n}
                className="ai-inline-ref"
                title={source.title}
                onClick={() => locate(source)}
              >
                {piece}
              </button>
            ) : (
              piece
            );
          }),
    );
  }
  return blocks.map((b, i) => {
    if (b.kind === "heading") {
      const Heading = b.level > 2 ? "h3" : "h2";
      return <Heading key={i}>{render(b.text)}</Heading>;
    }
    if (b.kind === "tip")
      return (
        <div role="note" className="read-tip" key={i} aria-label="重点标注">
          <Lightbulb aria-hidden="true" />
          <div>
            <TextBlocks blocks={b.blocks} sources={sources} locate={locate} />
          </div>
        </div>
      );
    if (b.kind === "rule") return <hr key={i} />;
    if (b.kind === "code") return <Snippet key={i} block={b} />;
    if (b.kind === "table")
      return (
        <div key={i} className="readTable">
          <table>
            <thead>
              <tr>
                {b.header.map((cell, j) => (
                  <th key={j}>{render(cell)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((row, j) => (
                <tr key={j}>
                  {row.map((cell, k) => (
                    <td key={k}>{render(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    if (b.kind === "ordered" || b.kind === "list") {
      const List = b.kind === "ordered" ? "ol" : "ul";
      return (
        <List key={i}>
          {b.items.map((text, j) => (
            <li key={j} value={b.values?.[j]}>
              {render(text)}
            </li>
          ))}
        </List>
      );
    }
    if (b.kind === "quote")
      return <blockquote key={i}>{render(b.text)}</blockquote>;
    return <p key={i}>{render(b.text)}</p>;
  });
});
