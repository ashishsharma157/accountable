import { Check } from "lucide-react";
import { useRef } from "react";
import { STAGES, stageInfo, type Stage } from "../../lib/stages";
import s from "../../pages/pages.module.css";

/** R-DEAL-3: the deal's stage as a stepper; click or use the keyboard to change stage. */
export function StageStepper({
  stage,
  onChange,
  disabled,
}: {
  stage: Stage;
  onChange: (s: Stage) => void;
  disabled?: boolean;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = STAGES.findIndex((x) => x.key === stage);
  return (
    <ol className={s.stepper} aria-label="Stage">
      {STAGES.map((st, i) => {
        const on = st.key === stage;
        const passed = stageInfo(stage).open
          ? i < current
          : st.key !== "lost" && stage === "won" && i < current;
        return (
          <li key={st.key}>
            <button
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              className={s.step}
              disabled={disabled}
              aria-current={on ? "step" : undefined}
              aria-label={on ? `${st.label}, current stage` : `Move to ${st.label}`}
              style={
                on ? { background: st.tint, boxShadow: `inset 0 -3px 0 ${st.color}` } : undefined
              }
              onClick={() => !on && onChange(st.key)}
              onKeyDown={(e) => {
                const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                if (d) {
                  e.preventDefault();
                  refs.current[(i + d + STAGES.length) % STAGES.length]?.focus();
                }
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  background: on || passed ? st.color : "var(--line)",
                  flex: "none",
                }}
                aria-hidden="true"
              />
              {st.label}
              {passed && (
                <Check
                  size={14}
                  aria-hidden="true"
                  style={{ marginLeft: "auto", color: "var(--sea-text)" }}
                />
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
