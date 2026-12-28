// Parse only plain nodes and directed links. Never interpret HTML or directives.
const clean = (s) =>
  s
    .replace(/&#(?:x20|32);|&nbsp;/gi, " ")
    .replace(/\\\s*$/, "")
    .trim();
export const flowHeader = (s) =>
  /^(?:flowchart|graph)\s+(TB|TD|BT|LR|RL);?$/i.exec(clean(s));
export const flowLink = (s) => /^[\w\u4e00-\u9fff-]+.*-->/.test(clean(s));

export function layoutFlow(lines) {
  const rows = lines.map(clean).filter((s) => s && !s.startsWith("%%"));
  const dir = flowHeader(rows.shift() || "")?.[1].toUpperCase();
  if (!dir || rows.length > 100) return null;
  const nodes = new Map(),
    edges = [];
  for (const row of rows) {
    let previous;
    for (const part of row.replace(/;$/, "").split("-->")) {
      const match =
        /^\s*([\w\u4e00-\u9fff-]+)\s*(?:\[\s*"?([^\[\]"]+?)"?\s*\])?\s*$/.exec(
          part,
        );
      if (!match) return null;
      const [, id, label] = match;
      if (!nodes.has(id))
        nodes.set(id, { id, label: id, level: 0, incoming: 0, next: [] });
      const node = nodes.get(id);
      if (label) node.label = label;
      if (previous) {
        previous.next.push(node);
        node.incoming++;
        edges.push([previous, node]);
      }
      previous = node;
    }
  }
  if (!edges.length || nodes.size > 60 || edges.length > 120) return null;
  const queue = [...nodes.values()].filter((n) => !n.incoming);
  const levels = [];
  for (const n of queue) {
    for (const child of n.next) {
      child.level = Math.max(child.level, n.level + 1);
      if (!--child.incoming) queue.push(child);
    }
  }
  if (queue.length !== nodes.size) return null;
  // Align shorter branches with their merge point.
  for (const n of [...queue].reverse()) {
    if (n.next.length) n.level = Math.min(...n.next.map(c => c.level)) - 1;
  }
  for (const n of nodes.values()) (levels[n.level] ??= []).push(n);
  const horizontal = dir === "LR" || dir === "RL",
    reverse = dir === "BT" || dir === "RL";
  const breadth = Math.max(...levels.map((l) => l.length));
  const w = Math.min(
    258,
    Math.max(116, ...queue.map((n) => Array.from(n.label).length * 15 + 30)),
  );
  for (const n of queue) {
    n.lines = Array.from(n.label)
      .join("")
      .match(new RegExp(".{1," + Math.floor((w - 24) / 15) + "}", "gu"));
    if (!n.lines || n.lines.length > 10) return null;
  }
  const h = 26 + Math.max(...queue.map((n) => n.lines.length)) * 22;
  const dx = w + (horizontal ? 48 : 18),
    dy = h + (horizontal ? 18 : 38);
  const width = (horizontal ? levels.length : breadth) * dx,
    height = (horizontal ? breadth : levels.length) * dy;
  levels.forEach((group, i) =>
    group.forEach((n, j) => {
      const a = (reverse ? levels.length - 1 - i : i) + 0.5,
        b = (breadth - group.length) / 2 + j + 0.5;
      n.x = (horizontal ? a : b) * dx;
      n.y = (horizontal ? b : a) * dy;
    }),
  );
  const sx = horizontal ? (reverse ? -1 : 1) : 0,
    sy = horizontal ? 0 : reverse ? -1 : 1;
  const paths = edges.map(([a, b]) => {
    const x = a.x + (sx * w) / 2,
      y = a.y + (sy * h) / 2,
      X = b.x - sx * (w / 2 + 3) + (horizontal ? 0 : Math.sign(a.x-b.x)*w/4),
      Y = b.y - sy * (h / 2 + 3) + (horizontal ? Math.sign(a.y-b.y)*h/4 : 0);
    return (
      "M" +
      x +
      " " +
      y +
      " C" +
      (x + sx * 24) +
      " " +
      (y + sy * 20) +
      " " +
      (X - sx * 24) +
      " " +
      (Y - sy * 20) +
      " " +
      X +
      " " +
      Y
    );
  });
  return { nodes: queue, paths, width, height, w, h };
}
