// scripts/iso-figures/build.mjs 가 만든다. 직접 고치지 않는다.

/** 그림 파일 */
export const FILES = {
  "bench": "/images/lifting/figures/filler-bench-2.svg",
  "tool": "/images/lifting/figures/filler-weight-2.svg"
} as const;

export const VIEW = {"width":640,"height":566} as const;

export const NAMES = [
  {"label":[41.689,15.275]},
  {"label":[57.95,20.094]},
  {"label":[74.21,24.913]},
] as const;

export const GELS = [
  {"floor":{"cx":227.28,"cy":329.98,"rx":36.68,"ry":16.65},"mouth":{"cx":227.28,"cy":234.19,"rx":36.68,"ry":16.65}},
  {"floor":{"cx":331.35,"cy":357.26,"rx":36.68,"ry":16.65},"mouth":{"cx":331.35,"cy":261.46,"rx":36.68,"ry":16.65}},
  {"floor":{"cx":435.42,"cy":384.54,"rx":36.68,"ry":16.65},"mouth":{"cx":435.42,"cy":288.74,"rx":36.68,"ry":16.65}},
] as const;

export const ACROSS = [
  [-16.261,-4.819],
  [0,0],
  [16.261,4.819],
] as const;
