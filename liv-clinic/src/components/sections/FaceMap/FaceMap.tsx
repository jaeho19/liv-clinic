'use client';

// 홈의 첫 화면. 얼굴에서 신경 쓰이는 부위를 고르면 그 부위의 시술을 안내한다.
// PC(가로 821px 이상)는 스크롤하면 부위가 차례로 바뀌고, 휴대폰은 화면 하나 안에서 제자리로 바뀐다.
// 글·버튼·첫 정지 그림은 서버가 HTML로 보낸다. 얼굴 분석 영상은 화면이 뜨고 한가해진 뒤에 받아 첫 그림 위에서 튼다.
// 영상이 뜬 뒤에 3D 얼굴(faceGl.ts)을 받는다. 방문자가 끌어서 돌려 볼 수 있고, 부위를 고르면 그 부위 쪽으로 돌아간다.
// 3D 를 못 쓰는 기기는 영상과 부위별 그림으로 본다. 영상과 그림은 scripts/face-scan 이 가상 인물 사진으로 만든 것이다.

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { useLocale } from 'next-intl';
import { Link } from '@/i18n/routing';
import { trackConcernClick, trackFaceMapMode, trackFaceRotate, trackFaceZone } from '@/lib/analytics-events';
import type { FaceMapCopy } from '@/lib/faceMap/copy';
import { FACE_PHOTO_URL, FACE_SIDE_URL, loadFaceModel, surfacePoint, type FaceModel } from '@/lib/faceMap/faceModel';
import { probeSupport, stillReason, type StillReason } from '@/lib/faceMap/support';
import { CLIP_3D_FRONT, CLIP_STEPS, FACE_ZONES, INTRO, TURN_SPAN, labelPosition, type FaceZoneTreatments } from '@/lib/faceMap/zones';
import type { FaceColors, FaceGl } from './faceGl';
import styles from './FaceMap.module.css';

/** FaceMap.module.css 의 @media 조건과 같아야 한다 */
const WIDE = '(min-width: 821px) and (min-height: 560px)';
const CALM = '(prefers-reduced-motion: reduce)';

/** 방문자가 돌릴 수 있는 각도(도). 옆모습 사진을 입혀 귀와 머리 옆까지 보인다. 더 돌리면 사진에 없는 뒤통수가 나온다 */
const YAW_LIMIT = 45;
const PITCH_LIMIT = 14;
/** 버튼을 누르면 좌우로 이만큼 돌려 보인다 */
const SHOW_YAW = 36;
/** 휴대폰은 화면 아래쪽을 글이 덮는다. 부위를 볼 때 얼굴을 이만큼(화면 높이에 대한 비율) 올려 그린다. 부위별 그림(render.py 의 lifted)과 같다 */
const COMPACT_LIFT = 0.17;
/** 영상이 이 시간 안에 뜨지 않아도 3D 얼굴을 받기 시작한다 */
const LIVE_WAIT_MS = 4000;
/** 3D 얼굴이 제자리로 돌아가는 데 걸리는 시간. 그 뒤에 영상으로 넘긴다 */
const SETTLE_MS = 520;
/** 손을 뗀 뒤 이만큼 지나면 제자리로 돌아간다 */
const HOLD_MS = 2200;

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    useCallback(
      (onChange) => {
        const list = window.matchMedia(query);
        list.addEventListener('change', onChange);
        return () => list.removeEventListener('change', onChange);
      },
      [query],
    ),
    () => window.matchMedia(query).matches,
    () => false,
  );
}

const STILL_NAMES = ['intro', ...FACE_ZONES.map((zone) => zone.id)];

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/** globals.css 의 색 변수(#rrggbb)를 0~1 세 값으로 */
function cssColor(element: Element, name: string): [number, number, number] {
  const hex = getComputedStyle(element).getPropertyValue(name).trim().replace('#', '');
  const value = Number.parseInt(hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex, 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

/** 영상의 시각이 네 단계(기준점, 여러 방향, 시뮬레이션, 비교) 가운데 어디인가 */
function stepAt(time: number): number {
  if (time < CLIP_STEPS[0] || time >= CLIP_STEPS[3]) return 0;
  return time < CLIP_STEPS[1] ? 1 : time < CLIP_STEPS[2] ? 2 : 3;
}

interface FaceMapProps {
  copy: FaceMapCopy;
  treatments: FaceZoneTreatments[];
  heading: string;
  /** 첫 화면 바로 아래에 둘 구역(페이스 스튜디오). PC에서는 첫 칸과 부위 칸 사이, 휴대폰에서는 얼굴 지도 다음이다 */
  studio?: ReactNode;
}

export default function FaceMap({ copy, treatments, heading, studio }: FaceMapProps) {
  const locale = useLocale();
  const treatmentsOf = (zoneId: string) => treatments.find((entry) => entry.zoneId === zoneId)?.treatments ?? [];

  const wide = useMedia(WIDE);
  const calm = useMedia(CALM);
  const rootRef = useRef<HTMLElement>(null);
  const clipRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const studioRef = useRef<HTMLDivElement>(null);
  const faceRef = useRef<FaceGl | null>(null);
  const modelRef = useRef<FaceModel | null>(null);
  const [active, setActive] = useState(INTRO);
  const [announced, setAnnounced] = useState('');
  const [visible, setVisible] = useState(true);
  const [loadClip, setLoadClip] = useState(false);
  const [clipReady, setClipReady] = useState(false);
  /** 영상 속 얼굴이 3D 로 돌고 있는가 */
  const [turning, setTurning] = useState(false);
  /** 영상이 네 단계 가운데 어디인가 */
  const [step, setStep] = useState(0);
  /** 이 브라우저가 3D 얼굴을 그릴 수 있는가 */
  const [can3d, setCan3d] = useState(false);
  /** 3D 얼굴을 받을 때가 됐는가: 영상이 떴거나, 부위를 골랐거나, 오래 기다렸다 */
  const [asked3d, setAsked3d] = useState(false);
  const load3d = can3d && asked3d;
  /** 3D 얼굴이 준비됐는가 */
  const [live, setLive] = useState(false);
  /** 방문자가 얼굴을 돌리고 있는가. 손을 뗀 뒤 잠깐도 포함한다 */
  const [holding, setHolding] = useState(false);
  /** 한 번이라도 고른 부위의 그림만 받는다. 다음 부위 것은 미리 받아 둔다 */
  const [wanted, setWanted] = useState<readonly number[]>([]);
  const seen = useRef(new Set<number>());
  const modeSent = useRef(false);
  const rotated = useRef(false);
  /** 방문자가 돌려 둔 각도 */
  const turned = useRef({ yaw: 0, pitch: 0 });
  const drag = useRef<{ id: number; x: number; y: number; yaw: number; pitch: number; on: boolean; touch: boolean } | null>(null);
  const timers = useRef<number[]>([]);
  const marks = useRef(new Map<number, HTMLImageElement>());

  /** 부위를 보고 있으면 그 부위의 자세가 기준이다 */
  const zonePose = active !== INTRO ? FACE_ZONES[active].pose : null;
  const lift = wide ? 0 : COMPACT_LIFT;

  const sendMode = useCallback((mode: 'video' | 'still', reason?: StillReason) => {
    if (modeSent.current) return;
    modeSent.current = true;
    trackFaceMapMode(mode, reason);
  }, []);

  const goTo = useCallback((index: number, method: 'button' | 'scroll') => {
    setActive(index);
    if (index === INTRO) return;
    setAsked3d(true);
    // 3D 얼굴이 준비됐으면 부위 그림은 받지 않는다. 그 전에 보여 준 그림은 다른 부위로 갈 때 걷는다
    const ready = faceRef.current !== null;
    setWanted((before) => {
      if (ready) return before.length ? [] : before;
      const more = [index, index + 1].filter((i) => i < FACE_ZONES.length && !before.includes(i));
      return more.length ? [...before, ...more] : before;
    });
    if (seen.current.has(index)) return;
    seen.current.add(index);
    trackFaceZone(FACE_ZONES[index].id, method);
  }, []);

  // 화면이 다 뜨고 한가해지면 영상과 3D 얼굴을 부른다. 데이터 절약, 느린 통신, 움직임 줄이기에서는 정지 그림만 쓴다
  useEffect(() => {
    let idle = 0;
    const start = () => {
      const reason = stillReason(probeSupport());
      if (reason) {
        sendMode('still', reason);
        return;
      }
      setLoadClip(true);
      setCan3d('WebGL2RenderingContext' in window && 'DecompressionStream' in window);
    };
    const whenIdle = () => {
      if ('requestIdleCallback' in window) idle = window.requestIdleCallback(start, { timeout: 2500 });
      else idle = globalThis.setTimeout(start, 600) as unknown as number;
    };
    if (document.readyState === 'complete') whenIdle();
    else window.addEventListener('load', whenIdle, { once: true });
    return () => {
      window.removeEventListener('load', whenIdle);
      if ('cancelIdleCallback' in window) window.cancelIdleCallback(idle);
      else globalThis.clearTimeout(idle);
    };
  }, [sendMode]);

  // 3D 얼굴은 영상이 뜬 뒤에 받는다(첫 화면의 영상이 먼저 보이게). 영상이 늦어도 얼마 뒤에는 받는다
  useEffect(() => {
    if (!can3d || asked3d) return;
    const id = window.setTimeout(() => setAsked3d(true), LIVE_WAIT_MS);
    return () => window.clearTimeout(id);
  }, [can3d, asked3d]);

  // 3D 얼굴: 모형 파일과 얼굴에 입힐 사진 두 장(정면, 옆모습)을 받아 그릴 준비를 한다. 실패하면 영상과 그림으로 둔다
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!load3d || !canvas) return;
    let face: FaceGl | null = null;
    let stopped = false;
    const abort = new AbortController();
    (async () => {
      try {
        const [photo, side] = [FACE_PHOTO_URL, FACE_SIDE_URL].map((url) => {
          const image = new Image();
          image.decoding = 'async';
          image.src = url;
          return image;
        });
        const [model, { createFaceGl }] = await Promise.all([loadFaceModel(abort.signal), import('./faceGl'), photo.decode(), side.decode()]);
        if (stopped) return;
        const colors: FaceColors = {
          walnut: cssColor(canvas, '--color-walnut'),
          linen: cssColor(canvas, '--color-linen'),
          lamp: cssColor(canvas, '--color-lamp'),
        };
        face = createFaceGl(canvas, model, photo, side, colors, () => {
          // 그리던 화면을 잃으면 부위별 그림으로 돌아간다
          faceRef.current = null;
          setLive(false);
        });
        if (!face) return;
        modelRef.current = model;
        faceRef.current = face;
        setLive(true);
      } catch {
        // 3D 없이 영상과 그림으로 본다
      }
    })();
    const resize = () => faceRef.current?.resize();
    window.addEventListener('resize', resize);
    return () => {
      stopped = true;
      abort.abort();
      window.removeEventListener('resize', resize);
      face?.dispose();
      faceRef.current = null;
      modelRef.current = null;
    };
  }, [load3d]);

  useEffect(() => {
    // 첫 칸이 화면에 있을 때만 영상을 튼다. PC에서는 그 아래 페이스 스튜디오 구역이 영상을 덮는다
    const intro = introRef.current;
    if (!intro) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(intro);
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  // 영상은 첫 화면이 보일 때만 돈다. 부위를 보는 동안, 화면 밖, 방문자가 얼굴을 돌리는 동안에는 멈춘다
  const playing = loadClip && !calm && visible && active === INTRO && !holding;
  useEffect(() => {
    const clip = clipRef.current;
    if (!clip) return;
    if (playing) clip.play().catch(() => {});
    else clip.pause();
  }, [playing, clipReady, wide]);

  // 3D 얼굴의 기준 자세: 부위를 보면 그 부위 쪽으로 돌아가고, 아니면 정면이다
  useEffect(() => {
    const face = faceRef.current;
    const model = modelRef.current;
    if (!live || !face || !model) return;
    face.resize();
    if (holding) return;
    turned.current = zonePose ? { yaw: zonePose.yaw, pitch: zonePose.pitch } : { yaw: 0, pitch: 0 };
    if (zonePose) {
      face.aim({ ...turned.current, zoom: zonePose.zoom, focus: surfacePoint(model, zonePose.focus[0], zonePose.focus[1]), lines: 0.55, lift });
    } else face.aim({ yaw: 0, pitch: 0, zoom: 1, focus: null, lines: 1 });
  }, [live, holding, zonePose, lift]);

  // 부위 표시: 부위를 보는 동안 얼굴 위에 겹친다
  useEffect(() => {
    const face = faceRef.current;
    if (!live || !face) return;
    if (active === INTRO) {
      face.mark(null);
      return;
    }
    const ready = marks.current.get(active);
    if (ready) {
      face.mark(ready);
      return;
    }
    let current = true;
    const image = new Image();
    image.decoding = 'async';
    image.src = `/images/face-scan/overlay-${FACE_ZONES[active].id}.webp`;
    image
      .decode()
      .then(() => {
        marks.current.set(active, image);
        if (current) faceRef.current?.mark(image);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [live, active]);

  // PC: 화면 가운데를 지나는 칸이 지금 부위
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !wide) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) goTo(Number((entry.target as HTMLElement).dataset.panel), 'scroll');
        }
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    root.querySelectorAll('[data-panel]').forEach((panel) => observer.observe(panel));
    return () => observer.disconnect();
  }, [wide, goTo]);

  // 짧은 휴대폰에서 부위 버튼이 하단 막대에 가려지면 화면이 그려지기 전에 얼굴 화면을 위로 붙인다.
  // 늘어난 높이와 올라간 만큼이 같아 버튼은 손가락 밑에 그대로 있다
  const picksRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = rootRef.current;
    const button = picksRef.current?.firstElementChild;
    if (wide || active === INTRO || !root || !button) return;
    const { left, top, width, height } = button.getBoundingClientRect();
    const front = document.elementFromPoint(left + width / 2, top + height / 2);
    if (!front || !root.contains(front)) root.scrollIntoView({ behavior: 'instant', block: 'start' });
  }, [active, wide]);

  // ── 방문자가 얼굴을 돌린다 ──
  const canTurn = live;
  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };
  const later = (run: () => void, ms: number) => timers.current.push(window.setTimeout(run, ms));

  const turnTo = (yaw: number, pitch: number, quick: boolean) => {
    const face = faceRef.current;
    const model = modelRef.current;
    if (!face || !model) return;
    turned.current = { yaw: clamp(yaw, YAW_LIMIT), pitch: clamp(pitch, PITCH_LIMIT) };
    face.aim(
      {
        ...turned.current,
        zoom: zonePose?.zoom ?? 1,
        focus: zonePose ? surfacePoint(model, zonePose.focus[0], zonePose.focus[1]) : null,
        lines: zonePose ? 0.55 : 1,
        lift,
      },
      quick,
    );
  };

  const hold = (method: 'drag' | 'button' | 'key') => {
    clearTimers();
    setHolding(true);
    if (rotated.current) return;
    rotated.current = true;
    trackFaceRotate(method);
  };

  /** 제자리로 돌아간 뒤에 영상으로 넘긴다. 영상은 3D 얼굴이 정면을 보는 때부터 이어서 튼다 */
  const letGo = (ms: number) =>
    later(() => {
      const clip = clipRef.current;
      if (clip) clip.currentTime = CLIP_3D_FRONT;
      turnTo(zonePose?.yaw ?? 0, zonePose?.pitch ?? 0, false);
      later(() => setHolding(false), SETTLE_MS);
    }, ms);

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!canTurn || (event.pointerType === 'mouse' && event.button !== 0)) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, ...turned.current, on: false, touch: event.pointerType !== 'mouse' };
  };
  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.on) {
      // 손가락을 위아래로 움직이면 화면을 넘기는 것이다
      if (Math.abs(dx) < 6 || (start.touch && Math.abs(dx) < Math.abs(dy))) return;
      start.on = true;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // 붙잡지 못해도 캔버스 위에서는 그대로 돌릴 수 있다
      }
      hold('drag');
    }
    turnTo(start.yaw + dx * 0.32, start.touch ? start.pitch : start.pitch - dy * 0.14, true);
  };
  const onPointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    drag.current = null;
    if (start.on) letGo(HOLD_MS);
  };

  /** 버튼을 누르면 좌우로 한 번 돌려 보인다 */
  const showTurn = () => {
    if (!canTurn) return;
    hold('button');
    if (calm) {
      turnTo(SHOW_YAW, 0, true);
      letGo(HOLD_MS);
      return;
    }
    turnTo(SHOW_YAW, 0, false);
    later(() => turnTo(-SHOW_YAW, 0, false), 1000);
    letGo(2100);
  };
  const onTurnKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!canTurn || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    event.preventDefault();
    hold('key');
    turnTo(turned.current.yaw + (event.key === 'ArrowRight' ? 8 : -8), turned.current.pitch, false);
    letGo(HOLD_MS);
  };

  const pick = (index: number) => {
    setAnnounced(index === INTRO ? '' : copy.selected.replace('{name}', copy.zones[FACE_ZONES[index].id].name));
    const behavior = calm ? 'auto' : 'smooth';
    const panel = rootRef.current?.querySelector<HTMLElement>(`[data-panel="${index}"]`);
    if (wide) {
      panel?.scrollIntoView({ behavior, block: 'start' });
      panel?.focus({ preventScroll: true });
    } else if (panel && panel.getBoundingClientRect().top < 72) {
      // 작은 휴대폰에서 아래로 내린 채 누르면 바뀐 글이 헤더에 가린다
      rootRef.current?.scrollIntoView({ behavior, block: 'start' });
    }
    // 휴대폰에서 고른 부위를 다시 누르면 첫 화면으로
    goTo(!wide && index === active ? INTRO : index, 'button');
  };

  /** 첫 칸에서는 바로 아래 구역으로, 부위 칸에서는 얼굴 지도 다음 구역으로 */
  const leave = () => {
    const next = (active === INTRO && studioRef.current) || rootRef.current?.nextElementSibling;
    next?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  };

  const buttons = (short: boolean) =>
    FACE_ZONES.map((zone, index) => (
      <button key={zone.id} type="button" aria-pressed={active === index} onClick={() => pick(index)}>
        {short ? copy.zones[zone.id].short : copy.zones[zone.id].name}
      </button>
    ));

  const size = wide ? 'wide' : 'compact';
  const badge = (
    <>
      {copy.badge}
      {copy.badgeNote && <span>{copy.badgeNote}</span>}
    </>
  );
  /** 3D 얼굴이 보이는 때: 방문자가 돌리는 동안, 그리고 부위를 보는 동안 */
  const showLive = live && (holding || zonePose !== null);

  const map = (
    <section
      ref={rootRef}
      id="face-map"
      className={styles.root}
      data-zone={active === INTRO ? 'intro' : FACE_ZONES[active].id}
      data-turning={turning || holding}
      aria-label={copy.pickLabel}
    >
      <div className={styles.stage}>
        <div className={styles.visual} aria-hidden="true">
          {STILL_NAMES.map((name, index) => {
            // 크기별로 만들어 둔 그림이라 next/image 를 거치지 않는다. 첫 그림은 처음부터, 부위 그림은 고른 뒤에 받는다.
            // 3D 얼굴을 그릴 수 있으면 부위 그림은 받지 않는다(goTo 가 wanted 를 비운다)
            if (index > 0 && !wanted.includes(index - 1) && (live || active !== index - 1)) return null;
            return (
              <picture key={name}>
                <source media={WIDE} srcSet={`/images/face-scan/wide-${name}.webp`} />
                <img
                  src={`/images/face-scan/compact-${name}.webp`}
                  alt=""
                  fetchPriority={index === 0 ? 'high' : 'auto'}
                  className={styles.media}
                  data-on={active === index - 1}
                />
              </picture>
            );
          })}
          {loadClip && !calm && (
            <video
              key={size}
              ref={clipRef}
              className={`${styles.media} ${styles.clip}`}
              data-on={clipReady && active === INTRO}
              muted
              loop
              playsInline
              preload="auto"
              onLoadedData={() => {
                setClipReady(true);
                setAsked3d(true);
                sendMode('video');
              }}
              onTimeUpdate={(event) => {
                // 얼굴이 돌기 조금 전에 이름표를 거두고, 정면으로 돌아온 뒤에 다시 보인다
                const time = event.currentTarget.currentTime;
                setTurning(time > TURN_SPAN[0] - 0.3 && time < TURN_SPAN[1]);
                setStep(stepAt(time));
              }}
            >
              <source src={`/videos/face-scan-${size}-av1.webm`} type='video/webm; codecs="av01.0.08M.08"' />
              <source src={`/videos/face-scan-${size}.mp4`} type="video/mp4" onError={() => sendMode('still', 'load_failed')} />
            </video>
          )}
          {load3d && (
            <canvas
              ref={canvasRef}
              className={`${styles.media} ${styles.live}`}
              data-on={showLive}
              data-ready={canTurn}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            />
          )}
        </div>
        {/* 휴대폰에서는 표시를 영상 왼쪽 위에 둔다. 같은 글이 첫 칸에도 있어 낭독기에서는 뺀다 */}
        {copy.badge && (
          <p className={`${styles.badge} ${styles.badgeStage}`} aria-hidden="true">
            {badge}
          </p>
        )}
        {/* 영상이 지금 어느 단계인지. 방문자가 얼굴을 돌리는 동안은 '여러 방향'이다 */}
        {copy.steps && (
          <ol className={styles.steps} data-on={clipReady || holding} aria-hidden="true">
            {copy.steps.map((name, index) => (
              <li key={name} data-on={(holding ? 1 : step) === index}>
                {name}
              </li>
            ))}
          </ol>
        )}
        {copy.turn && canTurn && (
          <button type="button" className={styles.turn} onClick={showTurn} onKeyDown={onTurnKey} aria-label={copy.turnHelp ?? copy.turn}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M4 12c0-2.2 3.6-4 8-4s8 1.8 8 4-3.6 4-8 4" />
              <path d="m9 13 3 3-3 3" />
            </svg>
            <span>{copy.turn}</span>
          </button>
        )}
        {/* 영상 위 이름표(PC). 왼쪽 버튼과 하는 일이 같아 키보드와 낭독기에서는 뺀다 */}
        <div className={styles.labels} aria-hidden="true">
          {FACE_ZONES.map((zone, index) => {
            const { x, y } = labelPosition(zone);
            return (
              <button
                key={zone.id}
                type="button"
                tabIndex={-1}
                data-side={zone.label.side}
                style={{ '--x': x.toFixed(4), '--y': y.toFixed(4) } as CSSProperties}
                onClick={() => pick(index)}
              >
                <span>{copy.zones[zone.id].name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.flow}>
        <div className={styles.panels}>
          <div ref={introRef} className={`${styles.panel} ${styles.intro}`} data-panel={INTRO} data-on={active === INTRO} tabIndex={-1}>
            {copy.badge && <p className={styles.badge}>{badge}</p>}
            <h1 className={styles.h1}>{heading}</h1>
            <p className={styles.title}>
              {copy.title.map((line, index) => (
                <span key={line} style={{ '--i': index } as CSSProperties}>
                  <i>{line}</i>
                </span>
              ))}
            </p>
            <p className={styles.lead}>{copy.lead}</p>
            {copy.credit && <p className={styles.credit}>{copy.credit}</p>}
            <div className={styles.pickWide}>
              <p className={styles.pickLabel}>{copy.pickLabel}</p>
              {/* 외국어는 이름이 길어 짧은 이름을 쓴다. 긴 이름은 영상 위 이름표에 있다 */}
              <div>{buttons(locale !== 'ko')}</div>
              <button type="button" className={styles.skip} onClick={leave}>
                {copy.skip}
              </button>
            </div>
            <p className={`${styles.pickLabel} ${styles.pickLabelCompact}`}>{copy.pickLabel}</p>
          </div>

          {wide && studio && (
            <div ref={studioRef} className={styles.studio}>
              {studio}
            </div>
          )}

          {FACE_ZONES.map((zone, index) => {
            const { name, ask } = copy.zones[zone.id];
            const next = FACE_ZONES[index + 1];
            return (
              <article
                key={zone.id}
                className={styles.panel}
                data-panel={index}
                data-on={active === index}
                tabIndex={-1}
                aria-labelledby={`face-zone-${zone.id}`}
              >
                <p className={styles.step} aria-hidden="true">
                  {String(index + 1).padStart(2, '0')} / {String(FACE_ZONES.length).padStart(2, '0')}
                </p>
                <h2 id={`face-zone-${zone.id}`} className={styles.zoneName}>
                  {name}
                </h2>
                <p className={styles.ask}>{ask}</p>
                <ul className={styles.treatments}>
                  {treatmentsOf(zone.id).map((treatment) => (
                    <li key={treatment.name}>
                      <Link href={treatment.href} onClick={() => trackConcernClick(`face_${zone.id}`, treatment.href)}>
                        <b>{treatment.name}</b>
                        <span>{treatment.reason}</span>
                        <svg className="rtl-flip" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                          <path d="M5 12h14m-6-6 6 6-6 6" />
                        </svg>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className={styles.actions}>
                  {copy.prepLink && zone.concern && (
                    <Link
                      href={`/consult-prep?concern=${zone.concern}`}
                      className={styles.prep}
                      onClick={() => trackConcernClick(`face_${zone.id}`, `/consult-prep?concern=${zone.concern}`)}
                    >
                      {copy.prepLink}
                    </Link>
                  )}
                  <button type="button" className={styles.next} onClick={() => (next ? pick(index + 1) : leave())}>
                    {next ? copy.next.replace('{name}', copy.zones[next.id].name) : copy.toDoctor}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
        <div ref={picksRef} className={styles.pickCompact} role="group" aria-label={copy.pickLabel}>
          {buttons(true)}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {announced}
      </p>
    </section>
  );

  // 휴대폰은 화면 하나 안에서 부위가 바뀌므로 그 다음에 둔다. 서버가 보내는 HTML도 이 순서다
  return (
    <>
      {map}
      {!wide && studio}
    </>
  );
}
