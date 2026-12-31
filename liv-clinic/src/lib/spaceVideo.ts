/**
 * 병원 공간 영상: 병원 4K 홍보 영상에서 로비, 대기실, 복도, VIP 케어룸을 이은 8초. 끝이 처음으로 겹쳐 넘어가 이음매가 없다.
 * AV1 은 1920×1080 490KB. 못 읽는 기기(예전 아이폰 등)는 뒤의 두 영상(1280×720)으로 넘어간다.
 * 영상 첫 화면(Hero)과 홈의 공간 영상 띠(SpaceBand)가 함께 쓴다.
 */
export const SPACE_VIDEO_AV1 = '/videos/hero-space-av1.webm';
export const SPACE_VIDEO_WEBM = '/videos/hero-space.webm';
export const SPACE_VIDEO_MP4 = '/videos/hero-space.mp4';
/** 영상의 첫 장면. 영상이 오기 전과 영상을 틀지 않을 때 보인다 */
export const SPACE_POSTER = '/images/hero/hero-space.jpg';
