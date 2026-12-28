import { test } from "node:test";
import assert from "node:assert/strict";
import { parseReading } from "../src/reading.mjs";
const source =
  'flowchart TB\\\n&#x20;   A["原始资料"] --> B["切分文档并建立索引"]\\\n&#x20;   C["用户提问"] --> D["检索相关片段"]\\\n&#x20;   B --> D\\\n&#x20;   D --> E["把问题和资料片段交给模型"]\\\n&#x20;   E --> F["生成回答，可附上出处"]';
test("直接粘贴和 Mermaid 代码块均能显示 RAG 流程", () => {
  for (const text of [source, "~~~mermaid\n" + source + "\n~~~"]) {
    const [block, end] = parseReading(text + "\n下一段").blocks;
    assert.equal(block.lines.join("\n"), source);
    assert.equal(block.flow.nodes.length, 6);
    assert.equal(block.flow.paths.length, 5);
    assert.equal(block.flow.nodes.at(-1).label, "生成回答，可附上出处");
    assert.equal(end.text, "下一段");
  }
});
test("循环和不支持的语法保留源码", () => {
  for (const line of ["A --> B --> A", "A --> B{test}"]) {
    const block = parseReading("~~~mermaid\nflowchart LR\n" + line + "\n~~~")
      .blocks[0];
    assert.equal(block.flow, null);
    assert.equal(block.lines[1], line);
  }
});
