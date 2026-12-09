import { bandHeight, funnelBands, MIN_BAND, overallConversion, shareOfPrevious } from "./funnel";

test("each band's height is in proportion to its value, and bands fill the width with gaps", () => {
  const values = [400, 300, 200, 100, 50];
  const bands = funnelBands(values, 1000, 200, 4);
  expect(bands.map((b) => b.height)).toEqual([200, 150, 100, 50, 25]);
  for (let i = 0; i < bands.length; i++) {
    expect(bands[i].height / bands[0].height).toBeCloseTo(values[i] / values[0], 6);
    expect(bands[i].endHeight).toBe(i < 4 ? bands[i + 1].height : bands[i].height);
  }
  const last = bands[4];
  expect(last.x + last.width).toBeCloseTo(1000, 6);
  expect(bands[1].x - (bands[0].x + bands[0].width)).toBeCloseTo(4, 6);
  // Centred: the first band spans the full height.
  expect(bands[0].path.startsWith("M0,0 ")).toBe(true);
  expect(bands[0].path).toContain("L0,200");
});

test("a zero stage has no height and no shape, and the band before it curves down to nothing", () => {
  const bands = funnelBands([500, 0, 0, 0, 0], 500, 100, 0);
  expect(bands[0].height).toBe(100);
  expect(bands[0].endHeight).toBe(0);
  expect(bands[1].height).toBe(0);
  expect(bands[1].path).toBe("");
  expect(bands[0].path).not.toBe("");
});

test("all zero: nothing is drawn and nothing divides by zero", () => {
  const bands = funnelBands([0, 0, 0], 300, 100);
  expect(bands.every((b) => b.height === 0 && b.path === "")).toBe(true);
  expect(overallConversion([0, 0, 0])).toBeNull();
  expect(shareOfPrevious([0, 0, 0], 1)).toBeNull();
});

test("a tiny stage is still visible", () => {
  expect(bandHeight(1, 1_000_000, 200)).toBe(MIN_BAND);
  expect(bandHeight(0, 1_000_000, 200)).toBe(0);
});

test("shares and the overall conversion", () => {
  const v = [3_480_000, 2_710_000, 2_050_000, 1_540_000, 1_168_000];
  expect(shareOfPrevious(v, 0)).toBeNull();
  expect(shareOfPrevious(v, 1)).toBe(78);
  expect(shareOfPrevious(v, 4)).toBe(76);
  expect(overallConversion(v)).toBe(34);
});
