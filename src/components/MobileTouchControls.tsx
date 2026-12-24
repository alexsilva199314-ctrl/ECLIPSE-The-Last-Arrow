import { useEffect, useRef, useState } from 'react';
import type { ArrowState } from '../game/types';
import type { Translations } from '../i18n';

interface MobileTouchControlsProps {
  t: Translations;
  arrowState: ArrowState;
  interactTargetKind: 'lore' | 'memorial' | 'throne' | 'journal' | 'boss_rush' | null;
  isPortrait: boolean;
  getDrawCharge: () => number;
  onMove: (x: number, y: number) => void;
  onStartDraw: (angleRad?: number) => void;
  onUpdateAim: (angleRad: number) => void;
  onReleaseDraw: (cancel?: boolean, releaseAngleRad?: number) => void;
  onRecallChange: (held: boolean) => void;
  onDodge: () => void;
  onInteract: () => void;
}

const JOYSTICK_MAX_RADIUS = 44;
const JOYSTICK_DEADZONE = 0.12;
const BOW_AIM_DRAG_THRESHOLD = 6;
const BOW_AIM_RADIUS = 46;

function stripKeyPrefix(label: string): string {
  return label.replace(/^\s*\[[^\]]+\]\s*/, '').trim();
}

export function MobileTouchControls({
  t,
  arrowState,
  interactTargetKind,
  isPortrait,
  getDrawCharge,
  onMove,
  onStartDraw,
  onUpdateAim,
  onReleaseDraw,
  onRecallChange,
  onDodge,
  onInteract,
}: MobileTouchControlsProps) {
  // Left analog joystick visual state
  const joyPointerIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null);
  const joyZoneRef = useRef<HTMLDivElement | null>(null);
  const [joyActive, setJoyActive] = useState(false);
  const [joyAnchor, setJoyAnchor] = useState<{ x: number; y: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Right aim-and-shoot bow pad state
  const bowPointerIdRef = useRef<number | null>(null);
  const bowOriginRef = useRef<{ x: number; y: number } | null>(null);
  const bowDraggedRef = useRef(false);
  const bowLastAimAngleRef = useRef<number | null>(null);
  const [bowActive, setBowActive] = useState(false);
  const [bowKnob, setBowKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [bowAimAngle, setBowAimAngle] = useState<number | null>(null);
  const [drawCharge, setDrawCharge] = useState(0);

  // Recall & Dodge pressed feedback
  const recallPointerIdRef = useRef<number | null>(null);
  const [recallPressed, setRecallPressed] = useState(false);
  const [dodgeFlash, setDodgeFlash] = useState(false);

  // Keep latest callbacks in refs for unmount/blur cleanup
  const callbacksRef = useRef({
    onMove,
    onReleaseDraw,
    onRecallChange,
  });
  callbacksRef.current = { onMove, onReleaseDraw, onRecallChange };

  // Animate golden bow charge ring smoothly only while actively holding bow pad
  useEffect(() => {
    if (!bowActive) {
      setDrawCharge(0);
      return;
    }
    let rafId = 0;
    const poll = () => {
      setDrawCharge(getDrawCharge());
      rafId = requestAnimationFrame(poll);
    };
    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, [bowActive, getDrawCharge]);

  // Safety cleanup on unmount, tab hide, or window blur so inputs never stick
  useEffect(() => {
    const resetAll = () => {
      joyPointerIdRef.current = null;
      joyOriginRef.current = null;
      setJoyActive(false);
      setJoyAnchor(null);
      setJoyKnob({ x: 0, y: 0 });

      bowPointerIdRef.current = null;
      bowOriginRef.current = null;
      bowDraggedRef.current = false;
      bowLastAimAngleRef.current = null;
      setBowActive(false);
      setBowKnob({ x: 0, y: 0 });
      setBowAimAngle(null);

      recallPointerIdRef.current = null;
      setRecallPressed(false);

      callbacksRef.current.onMove(0, 0);
      callbacksRef.current.onReleaseDraw(true);
      callbacksRef.current.onRecallChange(false);
    };

    window.addEventListener('blur', resetAll);
    document.addEventListener('visibilitychange', resetAll);
    return () => {
      window.removeEventListener('blur', resetAll);
      document.removeEventListener('visibilitychange', resetAll);
      resetAll();
    };
  }, []);

  // === LEFT FLOATING ANALOG JOYSTICK ===
  const updateJoystickFromPoint = (clientX: number, clientY: number) => {
    const origin = joyOriginRef.current;
    if (!origin) return;
    const dx = clientX - origin.x;
    const dy = clientY - origin.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, JOYSTICK_MAX_RADIUS);
    const ratio = clampedDist / JOYSTICK_MAX_RADIUS;

    if (dist > 0.001) {
      const nx = dx / dist;
      const ny = dy / dist;
      setJoyKnob({ x: nx * clampedDist, y: ny * clampedDist });
      if (ratio < JOYSTICK_DEADZONE) {
        onMove(0, 0);
      } else {
        const rescaled = (ratio - JOYSTICK_DEADZONE) / (1 - JOYSTICK_DEADZONE);
        onMove(nx * rescaled, ny * rescaled);
      }
    } else {
      setJoyKnob({ x: 0, y: 0 });
      onMove(0, 0);
    }
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== null) return;
    e.preventDefault();
    e.stopPropagation();
    joyPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);

    const rect = joyZoneRef.current?.getBoundingClientRect();
    const localX = rect ? e.clientX - rect.left : 76;
    const localY = rect ? e.clientY - rect.top : 90;
    // Clamp floating anchor inside the zone so the outer ring never clips the screen edge
    const pad = 54;
    const clampedX = rect ? Math.max(pad, Math.min(rect.width - pad, localX)) : localX;
    const clampedY = rect ? Math.max(pad, Math.min(rect.height - pad, localY)) : localY;

    joyOriginRef.current = {
      x: rect ? rect.left + clampedX : e.clientX,
      y: rect ? rect.top + clampedY : e.clientY,
    };
    setJoyAnchor({ x: clampedX, y: clampedY });
    setJoyActive(true);
    updateJoystickFromPoint(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    updateJoystickFromPoint(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    joyPointerIdRef.current = null;
    joyOriginRef.current = null;
    setJoyActive(false);
    setJoyAnchor(null);
    setJoyKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  // === RIGHT AIM & SHOOT BOW PAD ===
  const handleBowDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (bowPointerIdRef.current !== null) return;
    e.preventDefault();
    e.stopPropagation();
    bowPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);

    // Anchor drag origin at the actual touch-down point so dragging in any direction
    // immediately aims in that exact direction regardless of where the thumb landed.
    bowOriginRef.current = { x: e.clientX, y: e.clientY };
    bowDraggedRef.current = false;
    bowLastAimAngleRef.current = null;
    setBowActive(true);
    setBowKnob({ x: 0, y: 0 });
    setBowAimAngle(null);
    onStartDraw();
  };

  const handleBowMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (bowPointerIdRef.current !== e.pointerId || !bowOriginRef.current) return;
    e.preventDefault();
    const dx = e.clientX - bowOriginRef.current.x;
    const dy = e.clientY - bowOriginRef.current.y;
    const dist = Math.hypot(dx, dy);

    if (dist >= BOW_AIM_DRAG_THRESHOLD) {
      bowDraggedRef.current = true;
      const angle = Math.atan2(dy, dx);
      bowLastAimAngleRef.current = angle;
      const clamped = Math.min(dist, BOW_AIM_RADIUS);
      setBowKnob({ x: Math.cos(angle) * clamped, y: Math.sin(angle) * clamped });
      setBowAimAngle(angle);
      onUpdateAim(angle);
    } else {
      setBowKnob({ x: dx * 0.5, y: dy * 0.5 });
    }
  };

  const handleBowEnd = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (bowPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    let finalAngle = bowLastAimAngleRef.current;
    if (!cancelled && bowOriginRef.current) {
      const dx = e.clientX - bowOriginRef.current.x;
      const dy = e.clientY - bowOriginRef.current.y;
      if (Math.hypot(dx, dy) >= BOW_AIM_DRAG_THRESHOLD) {
        finalAngle = Math.atan2(dy, dx);
      }
    }
    bowPointerIdRef.current = null;
    bowOriginRef.current = null;
    bowDraggedRef.current = false;
    bowLastAimAngleRef.current = null;
    setBowActive(false);
    setBowKnob({ x: 0, y: 0 });
    setBowAimAngle(null);
    onReleaseDraw(cancelled, finalAngle ?? undefined);
  };

  // === RECALL RUNE BUTTON (HOLD) ===
  const handleRecallDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (recallPointerIdRef.current !== null) return;
    e.preventDefault();
    e.stopPropagation();
    recallPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setRecallPressed(true);
    onRecallChange(true);
  };

  const handleRecallEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (recallPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    recallPointerIdRef.current = null;
    setRecallPressed(false);
    onRecallChange(false);
  };

  // === DODGE DASH BUTTON (INSTANT TAP) ===
  const handleDodgeDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDodgeFlash(true);
    onDodge();
    window.setTimeout(() => setDodgeFlash(false), 180);
  };

  // === CONTEXTUAL INTERACT BUTTON ===
  const handleInteractDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    onInteract();
  };

  const arrowReady = arrowState === 'held' || arrowState === 'charging';
  const arrowNeedsRecall = arrowState === 'stuck' || arrowState === 'flying';
  const arrowReturning = arrowState === 'returning';

  const interactLabel =
    interactTargetKind === 'throne'
      ? stripKeyPrefix(t.hud.interactSit)
      : interactTargetKind === 'boss_rush'
        ? stripKeyPrefix(t.hud.interactBossRush)
        : interactTargetKind === 'journal'
          ? stripKeyPrefix(t.hud.interactJournal)
          : interactTargetKind === 'memorial'
            ? stripKeyPrefix(t.hud.interactMemorial)
            : stripKeyPrefix(t.hud.interactRead);

  // SVG charge ring geometry
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const chargeDashOffset = ringCircumference * (1 - Math.max(0, Math.min(1, drawCharge)));

  return (
    <div
      data-testid="mobile-touch-controls"
      data-orientation={isPortrait ? 'portrait' : 'landscape'}
      className="pointer-events-none fixed inset-0 z-30 select-none touch-none"
    >
      {/* Contextual INTERACT action button — appears ONLY near Lore / Boss Tomb Memorial / Ancient Throne */}
      {interactTargetKind !== null && (
        <div
          className={`pointer-events-auto fixed left-1/2 -translate-x-1/2 z-40 ${
            isPortrait ? 'bottom-[214px]' : 'bottom-[116px]'
          }`}
        >
          <button
            type="button"
            data-testid="mobile-interact-btn"
            data-ui-interactive="true"
            onPointerDown={handleInteractDown}
            className="min-h-[48px] min-w-[132px] px-5 py-2.5 flex items-center justify-center gap-2.5 border border-[#e6c373]/85 bg-[#0b0f18]/92 text-[#faf1dd] shadow-[0_0_24px_rgba(230,195,115,0.28)] active:scale-95 transition-transform"
          >
            <svg viewBox="0 0 18 18" className="w-4 h-4 text-[#ffe599]" aria-hidden="true">
              <polygon points="9,1.5 16.5,9 9,16.5 1.5,9" fill="currentColor" opacity="0.24" stroke="currentColor" strokeWidth="1.4" />
              <circle cx="9" cy="9" r="2.2" fill="currentColor" />
            </svg>
            <span className="font-display text-xs tracking-[0.22em] uppercase">
              {interactLabel}
            </span>
          </button>
        </div>
      )}

      {/* LOWER DECK: Left Floating Analog Joystick + Right Action Cluster */}
      <div
        className={`fixed inset-x-0 bottom-0 flex items-end justify-between pb-safe px-safe ${
          isPortrait ? 'px-3.5 pb-5' : 'px-4 pb-3'
        }`}
      >
        {/* LEFT FLOATING ANALOG JOYSTICK ZONE */}
        <div
          ref={joyZoneRef}
          data-testid="mobile-joystick"
          data-active={joyActive ? 'true' : 'false'}
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyEnd}
          onPointerCancel={handleJoyEnd}
          onLostPointerCapture={handleJoyEnd}
          className={`pointer-events-auto relative touch-none ${
            isPortrait ? 'w-[152px] h-[156px]' : 'w-[172px] h-[140px]'
          }`}
          role="application"
          aria-label={t.mobile.move}
        >
          {/* Floating or resting joystick base */}
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-opacity duration-150"
            style={{
              left: joyAnchor ? `${joyAnchor.x}px` : '62px',
              top: joyAnchor ? `${joyAnchor.y}px` : isPortrait ? '94px' : '82px',
              opacity: joyActive ? 1 : 0.68,
            }}
          >
            {/* Outer dark-fantasy compass ring */}
            <div className="relative w-[96px] h-[96px] rounded-full border border-[#d6c39c]/42 bg-[#0a0e16]/62 shadow-[inset_0_0_22px_rgba(0,0,0,0.65)] flex items-center justify-center">
              <svg viewBox="0 0 108 108" className="absolute inset-0 w-full h-full" aria-hidden="true">
                <circle
                  cx="54"
                  cy="54"
                  r="46"
                  fill="none"
                  stroke="#e6c373"
                  strokeWidth="0.9"
                  strokeDasharray="3 7"
                  opacity={joyActive ? 0.65 : 0.34}
                />
                {/* Cardinal diamond pips */}
                <polygon points="54,5 56.5,9 54,13 51.5,9" fill="#e6c373" opacity="0.55" />
                <polygon points="54,95 56.5,99 54,103 51.5,99" fill="#e6c373" opacity="0.55" />
                <polygon points="5,54 9,51.5 13,54 9,56.5" fill="#e6c373" opacity="0.55" />
                <polygon points="95,54 99,51.5 103,54 99,56.5" fill="#e6c373" opacity="0.55" />
              </svg>

              {/* Movable thumb diamond-core knob */}
              <div
                className={`w-[46px] h-[46px] rounded-full border flex items-center justify-center transition-colors duration-100 ${
                  joyActive
                    ? 'border-[#ffe599] bg-[#192030]/92 shadow-[0_0_16px_rgba(230,195,115,0.42)]'
                    : 'border-[#d6c39c]/55 bg-[#121722]/84'
                }`}
                style={{
                  transform: `translate3d(${joyKnob.x.toFixed(1)}px, ${joyKnob.y.toFixed(1)}px, 0)`,
                }}
              >
                <span
                  className={`w-3 h-3 rotate-45 border ${
                    joyActive
                      ? 'border-[#fff2c2] bg-[#e6c373]/75'
                      : 'border-[#d6c39c]/70 bg-[#e6c373]/28'
                  }`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COMBAT ACTION CLUSTER: Dodge + Recall + Twin-Stick Aim/Shoot Bow Pad */}
        <div
          className={`pointer-events-none relative flex items-end justify-end ${
            isPortrait ? 'w-[168px] h-[156px]' : 'w-[176px] h-[144px]'
          }`}
        >
          {/* RECALL BUTTON (Top-Right of arc — hold to summon arrow; glows when arrow is away) */}
          <button
            type="button"
            data-testid="mobile-recall-btn"
            data-ui-interactive="true"
            aria-label={t.mobile.recall}
            onPointerDown={handleRecallDown}
            onPointerUp={handleRecallEnd}
            onPointerCancel={handleRecallEnd}
            onLostPointerCapture={handleRecallEnd}
            className={`pointer-events-auto absolute top-0.5 right-2 w-[54px] h-[54px] rounded-full border flex flex-col items-center justify-center gap-0.5 touch-none transition-all duration-150 ${
              recallPressed || arrowReturning
                ? 'border-[#ffe599] bg-[#2a1c22]/94 text-[#fff3cc] scale-95 shadow-[0_0_20px_rgba(230,195,115,0.52)]'
                : arrowNeedsRecall
                  ? 'border-[#e6c373] bg-[#21151b]/90 text-[#ffe599] shadow-[0_0_20px_rgba(201,75,90,0.48)] animate-pulse'
                  : 'border-[#d6c39c]/36 bg-[#0b0f17]/72 text-[#a8a090]'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <path d="M9 14L4 9l5-5" />
              <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
            </svg>
            <span className="font-mono-hud text-[7.5px] tracking-[0.1em] uppercase leading-none">
              {t.mobile.recall}
            </span>
          </button>

          {/* DODGE / DASH BUTTON (Left of bow pad — instant invulnerable roll) */}
          <button
            type="button"
            data-testid="mobile-dodge-btn"
            data-ui-interactive="true"
            aria-label={t.mobile.dodge}
            onPointerDown={handleDodgeDown}
            className={`pointer-events-auto absolute bottom-2 left-2 w-[58px] h-[58px] rounded-full border flex flex-col items-center justify-center gap-0.5 touch-none transition-all duration-100 ${
              dodgeFlash
                ? 'border-[#fff2cc] bg-[#242c3b]/95 text-[#fff6df] scale-90 shadow-[0_0_18px_rgba(230,195,115,0.45)]'
                : 'border-[#d6c39c]/48 bg-[#0c111a]/78 text-[#dfd6c3]'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <path d="M4 17l5-5-3-3" />
              <path d="M13 7l6 5-6 5" />
              <path d="M9 12h10" />
            </svg>
            <span className="font-mono-hud text-[7.5px] tracking-[0.1em] uppercase leading-none">
              {t.mobile.dodge}
            </span>
          </button>

          {/* PRIMARY TWIN-STICK AIM & SHOOT BOW PAD (Bottom-Right) */}
          <div
            data-testid="mobile-shoot-btn"
            data-active={bowActive ? 'true' : 'false'}
            data-arrow-ready={arrowReady ? 'true' : 'false'}
            role="button"
            aria-label={t.mobile.shoot}
            onPointerDown={handleBowDown}
            onPointerMove={handleBowMove}
            onPointerUp={(e) => handleBowEnd(e, false)}
            onPointerCancel={(e) => handleBowEnd(e, true)}
            onLostPointerCapture={(e) => handleBowEnd(e, false)}
            className={`pointer-events-auto absolute bottom-1.5 right-1 w-[80px] h-[80px] rounded-full border flex items-center justify-center touch-none transition-all duration-150 ${
              bowActive
                ? 'border-[#ffe599] bg-[#191d28]/92 shadow-[0_0_26px_rgba(230,195,115,0.42)]'
                : arrowReady
                  ? 'border-[#e6c373]/78 bg-[#0e131e]/84 shadow-[0_0_16px_rgba(230,195,115,0.18)]'
                  : 'border-[#5a606c]/45 bg-[#0a0d14]/64 opacity-72'
            }`}
          >
            {/* Live golden bow draw-charge SVG perimeter ring */}
            <svg
              viewBox="0 0 88 88"
              className="pointer-events-none absolute inset-0 w-full h-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="44"
                cy="44"
                r={ringRadius}
                fill="none"
                stroke="#d6c39c"
                strokeWidth="1.5"
                opacity="0.22"
              />
              {bowActive && drawCharge > 0.02 && (
                <circle
                  cx="44"
                  cy="44"
                  r={ringRadius}
                  fill="none"
                  stroke={drawCharge >= 0.92 ? '#fff4cc' : '#e6c373'}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={chargeDashOffset}
                />
              )}
            </svg>

            {/* Orbiting golden directional aim indicator while dragging */}
            {bowActive && bowAimAngle !== null && (
              <div
                className="pointer-events-none absolute left-1/2 top-1/2"
                style={{
                  transform: `translate(-50%, -50%) rotate(${bowAimAngle}rad) translateX(48px)`,
                }}
              >
                <svg viewBox="0 0 16 14" className="w-4 h-3.5 text-[#fff1bd] drop-shadow-[0_0_6px_rgba(230,195,115,0.9)]" aria-hidden="true">
                  <polygon points="15,7 2,1.5 5,7 2,12.5" fill="currentColor" />
                </svg>
              </div>
            )}

            {/* Inner draggable bow reticle knob */}
            <div
              className="pointer-events-none flex flex-col items-center justify-center gap-0.5"
              style={{
                transform: `translate3d(${(bowKnob.x * 0.48).toFixed(1)}px, ${(bowKnob.y * 0.48).toFixed(1)}px, 0)`,
              }}
            >
              <svg
                viewBox="0 0 28 28"
                className={`w-7 h-7 ${arrowReady ? 'text-[#fff0bd]' : 'text-[#737882]'}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                {/* Stylized dark-fantasy bow & nocked arrow */}
                <path d="M9 5 C17 8, 17 20, 9 23" />
                <line x1="9" y1="5" x2="9" y2="23" strokeWidth="1" opacity="0.55" />
                <line x1="6" y1="14" x2="22" y2="14" strokeWidth="1.9" />
                <polygon points="24,14 19,11 19,17" fill="currentColor" stroke="none" />
              </svg>
              <span
                className={`font-mono-hud text-[8px] tracking-[0.14em] uppercase leading-none ${
                  arrowReady ? 'text-[#e6c373]' : 'text-[#6c717a]'
                }`}
              >
                {t.mobile.shoot}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
