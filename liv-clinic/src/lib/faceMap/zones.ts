/** 얼굴 지도의 다섯 부위. 시술 이름과 설명은 data/face-zones.csv 가 원본이다. */

export type FaceZoneId = 'forehead' | 'eyes' | 'cheeks' | 'jawline' | 'texture';

export interface FaceZoneTreatment {
  name: string;
  reason: string;
  /** 언어를 뺀 주소 */
  href: string;
}

export interface FaceZoneTreatments {
  zoneId: FaceZoneId;
  treatments: FaceZoneTreatment[];
}

/** 3D 얼굴의 자세. yaw 는 좌우(도, 양수면 얼굴이 화면 오른쪽을 본다), pitch 는 위아래(양수면 위를 본다) */
export interface FacePose {
  yaw: number;
  pitch: number;
  /** 확대 배율. 1이면 분석 영상과 같은 크기다 */
  zoom: number;
  /** 화면 가운데에 둘 얼굴 위의 점. 정면 사진 안의 비율(x 는 왼쪽에서, y 는 위에서)이다 */
  focus: readonly [number, number];
}

export interface FaceZone {
  id: FaceZoneId;
  /** 상담 준비 카드(/consult-prep?concern=)의 고민. 없으면 연결하지 않는다 */
  concern?: 'sagging' | 'elasticity' | 'texture';
  /**
   * PC 첫 화면에서 분석 영상 위에 이름표를 붙일 점. x 는 왼쪽에서, y 는 위에서 잰 영상 안의 비율이다.
   * scripts/face-scan/render.py 가 그리는 정면 얼굴의 기준점에서 읽었다. 사진을 바꾸면 다시 맞춘다.
   */
  label: { x: number; y: number; side: 'left' | 'right' };
  /**
   * 이 부위를 고르면 3D 얼굴이 돌아가는 자세. scripts/face-scan/live.py 가 이 값을 읽어 미리보기를 그린다.
   * 한 줄에 한 부위씩 적는다.
   */
  pose: FacePose;
}

export const FACE_ZONES: readonly FaceZone[] = [
  { id: 'forehead', label: { x: 0.4998, y: 0.2375, side: 'right' }, pose: { yaw: 0, pitch: -8, zoom: 1.5, focus: [0.5, 0.27] } },
  { id: 'eyes', concern: 'elasticity', label: { x: 0.6434, y: 0.3709, side: 'right' }, pose: { yaw: -14, pitch: 0, zoom: 1.75, focus: [0.5, 0.375] } },
  { id: 'cheeks', concern: 'sagging', label: { x: 0.3408, y: 0.4604, side: 'left' }, pose: { yaw: 18, pitch: 0, zoom: 1.5, focus: [0.5, 0.47] } },
  { id: 'jawline', concern: 'sagging', label: { x: 0.6699, y: 0.5727, side: 'right' }, pose: { yaw: -38, pitch: 6, zoom: 1.5, focus: [0.61, 0.6] } },
  { id: 'texture', concern: 'texture', label: { x: 0.385, y: 0.59, side: 'left' }, pose: { yaw: -22, pitch: 0, zoom: 2.4, focus: [0.648, 0.487] } },
];

/** 부위를 고르기 전 첫 화면 */
export const INTRO = -1;

/**
 * PC 화면에서 분석 영상이 놓이는 자리(화면 높이에 대한 비율)와 가로세로 비.
 * FaceMap.module.css 의 .media 와 맞춘다.
 */
export const MEDIA_BOX = { top: 0.04, height: 0.88, ratio: 4 / 5 } as const;

/**
 * 분석 영상에서 얼굴이 3D 로 도는 구간(초). 이 동안은 정면 얼굴에 맞춘 이름표를 감춘다.
 * scripts/face-scan/render.py 의 T_TO3D, T_SIM 과 맞춘다(FaceMap.test.tsx 가 확인한다).
 */
export const TURN_SPAN = [1.0, 7.1] as const;

/**
 * 분석 영상의 네 단계(기준점, 여러 방향, 시뮬레이션, 비교)가 바뀌는 때(초). 영상 위의 단계 표시가 쓴다.
 * 차례로 3D 가 시작하는 때, 가상 조절, 비교, 다시 기준점으로 돌아가는 때다.
 * scripts/face-scan/render.py 의 T_TO3D, T_SIM, T_WIPE, T_CLEAR 와 맞춘다(FaceMap.test.tsx 가 확인한다).
 */
export const CLIP_STEPS = [1.0, 7.1, 10.3, 12.9] as const;

/**
 * 영상 속 얼굴이 3D 로 다 바뀌고 아직 정면을 보는 때(초). 방문자가 얼굴을 돌려 본 뒤에는 영상을 여기서부터 다시 튼다.
 * 브라우저가 그리던 3D 얼굴과 같은 그림이라 이어지는 자리가 보이지 않는다. render.py 의 T_TURN 과 맞춘다.
 */
export const CLIP_3D_FRONT = 1.9;

/** PC 첫 화면의 이름표 자리. x 는 영상 가운데에서 잰 거리, y 는 화면 위에서 잰 거리이고 단위는 화면 높이다. */
export function labelPosition({ label }: FaceZone): { x: number; y: number } {
  return {
    x: (label.x - 0.5) * MEDIA_BOX.ratio * MEDIA_BOX.height,
    y: MEDIA_BOX.top + label.y * MEDIA_BOX.height,
  };
}
