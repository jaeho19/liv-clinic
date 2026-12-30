// scripts/iso-figures/build.mjs 가 만든다. 직접 고치지 않는다.

/** 그림의 좌표계 */
export const VIEW = { width: 640, height: 570 } as const;

/** 이 행렬을 건 그룹 안에 (x, 깊이)로 그리면 블록 앞면에 붙는다 */
export const FRONT = 'matrix(2.1142 0.5542 0 2.1752 265.8221 242.4069)';

/** 이 행렬을 건 그룹 안에 (x, y)로 그리면 살갗(블록 윗면)에 붙는다 */
export const TOP = 'matrix(2.1142 0.5542 -1.2206 0.9598 300 215.5317)';

/** 가로대를 따라 x 로 1 옮길 때 화면에서 움직이는 거리(그림 크기에 대한 %) */
export const RAIL = [0.3303, 0.0972] as const;
/** 깊이 1 이 화면에서 차지하는 높이(좌표) */
export const DEPTH = 2.1752;
/** 기구를 다 들어 올렸을 때의 높이(그림 높이에 대한 %)와 쉬는 자리(x) */
export const LIFT = 2.6713;
export const PARKED = 39;

export const BENCH = '/images/lifting/figures/bench-2.svg';
export const ARM = '/images/lifting/figures/arm-2.svg';
