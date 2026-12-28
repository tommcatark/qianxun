import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useApp } from "./common";
import "./mastery.css";

const levels = ["未学习", "初步了解", "基本理解", "能够独立应用", "熟练掌握"];
const label = (value) => (value == null ? "未评价" : levels[value / 25]);

export function Mastery({ doc, expanded = false }) {
  const { mutate, notify } = useApp();
  const [saving, setSaving] = useState(false);
  const value = doc.mastery;
  async function save(next) {
    if (saving || next === value) return;
    setSaving(true);
    await mutate(
      "/documents/" + doc.id + "/mastery",
      "PUT",
      { mastery: next },
      () => notify("掌握程度已更新 · " + label(next)),
    );
    setSaving(false);
  }
  if (expanded)
    return (
      <section className="mastery-panel" aria-label="知识掌握程度">
        <strong>知识掌握程度</strong>
        <div className="mastery-options" role="group" aria-label="自评掌握程度">
          {levels.map((name, i) => (
            <button
              key={name}
              disabled={saving}
              aria-pressed={value === i * 25}
              onClick={() => save(i * 25)}
            >
              <b>{i * 25}%</b>
              {name}
            </button>
          ))}
        </div>
        <small>
          可随时自评。复习关联卡片时，“独立答出”升一档，“看提示才会”保持原档，“没想起”降一档。评分后最低为
          25%。
        </small>
      </section>
    );
  return (
    <span
      className="mastery-badge"
      data-complete={value === 100}
      title={"知识掌握程度 · " + label(value) + "（点击自评）"}
    >
      <span
        className="mastery-ring"
        aria-hidden="true"
        style={{ "--progress": (value ?? 0) + "%" }}
      />
      {saving
        ? "保存中…"
        : value == null
          ? "掌握度未评"
          : "掌握 " + value + "%"}
      <ChevronDown aria-hidden="true" />
      <select
        aria-label={"知识掌握程度 · " + doc.title}
        disabled={saving}
        value={value ?? ""}
        onChange={(e) => save(Number(e.target.value))}
      >
        {value == null && (
          <option value="" disabled>
            未评价
          </option>
        )}
        {levels.map((name, i) => (
          <option key={name} value={i * 25}>
            {i * 25}% · {name}
          </option>
        ))}
      </select>
    </span>
  );
}
