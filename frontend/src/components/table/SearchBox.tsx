import { Search, X } from "lucide-react";
import { forwardRef, useEffect, useRef, useState } from "react";
import s from "./table.module.css";

/** Filters as you type, debounced 200 ms (R-TABLE-1). */
export const SearchBox = forwardRef<HTMLInputElement, { value: string; onChange: (q: string) => void; label: string; placeholder?: string; delay?: number }>(
  function SearchBox({ value, onChange, label, placeholder, delay = 200 }, ref) {
    const [text, setText] = useState(value);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const last = useRef(value);
    useEffect(() => {
      if (value !== last.current) {
        last.current = value;
        setText(value);
      }
    }, [value]);
    const push = (v: string) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        last.current = v;
        onChange(v);
      }, delay);
    };
    useEffect(() => () => clearTimeout(timer.current), []);
    return (
      <label className={s.searchBox}>
        <Search size={16} aria-hidden="true" />
        <span className="visually-hidden">{label}</span>
        <input
          ref={ref}
          type="search"
          value={text}
          placeholder={placeholder ?? label}
          onChange={(e) => {
            setText(e.target.value);
            push(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && text) {
              e.stopPropagation();
              setText("");
              clearTimeout(timer.current);
              last.current = "";
              onChange("");
            }
          }}
        />
        {!text && (
          <kbd className={s.hint} aria-hidden="true">
            F
          </kbd>
        )}
        {text && (
          <button
            type="button"
            className={s.clear}
            aria-label="Clear search text"
            onClick={() => {
              setText("");
              clearTimeout(timer.current);
              last.current = "";
              onChange("");
            }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </label>
    );
  },
);
