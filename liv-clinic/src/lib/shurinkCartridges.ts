/** 카트리지 네 가지. stops 는 모형이 보여 주는 깊이(mm), 이름과 쓰임은 번역 파일(ui)에 있다. */
export const CARTRIDGES = [
  { depth: '1.5mm', stops: [1.5], name: 'layerEpidermisBox', use: 'fineWrinklesPores' },
  { depth: '3.0mm', stops: [3], name: 'layerDermisBox', use: 'collagenRegen' },
  { depth: '4.5mm', stops: [4.5], name: 'layerSmasBox', use: 'liftingEffect' },
  { depth: '6.0/9.0mm', stops: [6, 9], name: 'layerDeepBox', use: 'bodyDoubleChin' },
] as const;
