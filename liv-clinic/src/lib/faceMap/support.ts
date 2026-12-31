/** 분석 영상을 틀지 정한다. 안 트는 이유를 돌려주고, 틀어도 되면 null. 이유는 통계(face_map_mode)에 남긴다. */
export type StillReason = 'save_data' | 'slow_network' | 'reduced_motion' | 'load_failed';

interface NetworkInfo {
  saveData?: boolean;
  effectiveType?: string;
}

export interface SupportProbe {
  connection?: NetworkInfo;
  reducedMotion: boolean;
}

export function stillReason({ connection, reducedMotion }: SupportProbe): StillReason | null {
  if (reducedMotion) return 'reduced_motion';
  if (connection?.saveData) return 'save_data';
  if (connection?.effectiveType && connection.effectiveType !== '4g') return 'slow_network';
  return null;
}

export function probeSupport(): SupportProbe {
  const nav = navigator as Navigator & { connection?: NetworkInfo };
  return {
    connection: nav.connection,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
}
