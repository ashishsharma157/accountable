/**
 * The flowing funnel's geometry (R-DASH-4): one band per stage, as tall as its value
 * (BR-13), each curving down to the next band's height. Bands are centred on one line.
 */
export interface FunnelBand {
  x: number;
  width: number;
  /** the band's own height, in proportion to its value */
  height: number;
  /** the height it curves down to at its right edge (the next band's, or its own for the last) */
  endHeight: number;
  path: string;
}

/** Shortest a band with some value is drawn, so a small stage stays visible. */
export const MIN_BAND = 3;

export function bandHeight(value: number, max: number, height: number): number {
  if (value <= 0 || max <= 0) return 0;
  return Math.max(MIN_BAND, (value / max) * height);
}

export function funnelBands(
  values: number[],
  width: number,
  height: number,
  gap = 4,
): FunnelBand[] {
  const n = values.length;
  if (n === 0) return [];
  const max = Math.max(0, ...values);
  const w = (width - gap * (n - 1)) / n;
  const mid = height / 2;
  const hs = values.map((v) => bandHeight(v, max, height));
  return values.map((_, i) => {
    const x = i * (w + gap);
    const h0 = hs[i];
    const h1 = i < n - 1 ? hs[i + 1] : h0;
    const flat = w * 0.12; // a short flat start, then the curve
    const x0 = x;
    const xf = x + flat;
    const x1 = x + w;
    const cx = xf + (x1 - xf) / 2;
    const r = (v: number) => Math.round(v * 100) / 100;
    const path =
      h0 === 0 && h1 === 0
        ? ""
        : [
            `M${r(x0)},${r(mid - h0 / 2)}`,
            `L${r(xf)},${r(mid - h0 / 2)}`,
            `C${r(cx)},${r(mid - h0 / 2)} ${r(cx)},${r(mid - h1 / 2)} ${r(x1)},${r(mid - h1 / 2)}`,
            `L${r(x1)},${r(mid + h1 / 2)}`,
            `C${r(cx)},${r(mid + h1 / 2)} ${r(cx)},${r(mid + h0 / 2)} ${r(xf)},${r(mid + h0 / 2)}`,
            `L${r(x0)},${r(mid + h0 / 2)}`,
            "Z",
          ].join(" ");
    return { x, width: w, height: h0, endHeight: h1, path };
  });
}

/** "78% of New": the share of the stage before, or null for the first stage or a zero stage before. */
export function shareOfPrevious(values: number[], i: number): number | null {
  if (i === 0 || values[i - 1] <= 0) return null;
  return Math.round((values[i] / values[i - 1]) * 100);
}

/** Won ÷ New, as a whole percentage. */
export function overallConversion(values: number[]): number | null {
  if (values.length < 2 || values[0] <= 0) return null;
  return Math.round((values[values.length - 1] / values[0]) * 100);
}
