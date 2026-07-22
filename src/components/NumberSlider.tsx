import React, { useEffect, useRef, useState } from 'react';

interface NumberSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  /** Decimal places shown in the editable box. */
  decimals?: number;
  /** Small unit suffix shown after the number box (e.g. "°"). */
  suffix?: string;
  /** Tailwind accent class for the slider thumb. */
  accent?: string;
}

/**
 * A range slider paired with an editable numeric box for precise control.
 *  • Drag the slider for quick changes (snaps to `step`).
 *  • Type an exact value in the box for fine control (clamped to min/max).
 * The box uses a free-text buffer while focused so partial input like "0."
 * isn't clobbered, then normalises on blur.
 */
const NumberSlider: React.FC<NumberSliderProps> = ({
  label, value, min, max, step, onChange, decimals = 2, suffix, accent = 'accent-white',
}) => {
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  const fmt = (v: number) => v.toFixed(decimals);

  const [text, setText] = useState(fmt(value));
  const focused = useRef(false);

  // Keep the box in sync with external changes (slider drag, import, save load)
  useEffect(() => {
    if (!focused.current) setText(fmt(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, decimals]);

  const commit = (raw: string) => {
    const v = parseFloat(raw);
    if (!isNaN(v)) onChange(clamp(v));
  };

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label className="text-xs text-gray-300">{label}</label>
        <div className="flex items-center gap-1">
          <input
            type="text"
            inputMode="decimal"
            value={text}
            onFocus={() => { focused.current = true; }}
            onChange={(e) => { setText(e.target.value); commit(e.target.value); }}
            onBlur={() => {
              focused.current = false;
              const v = parseFloat(text);
              setText(fmt(isNaN(v) ? value : clamp(v)));
            }}
            className="w-16 rounded border border-gray-600 bg-gray-800 px-1.5 py-0.5 text-right text-xs tabular-nums text-white focus:border-cyan-400 focus:outline-none"
          />
          {suffix && <span className="w-2 text-xs text-gray-500">{suffix}</span>}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={`h-1 w-full cursor-pointer appearance-none rounded-lg bg-gray-600 ${accent}`}
      />
    </div>
  );
};

export default NumberSlider;
