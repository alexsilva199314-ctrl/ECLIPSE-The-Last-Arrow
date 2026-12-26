import { useEffect, useRef, useState } from 'react';
import {
  resetTouchLayout,
  TOUCH_CONTROL_ORDER,
  updateTouchControlPlacement,
  type ControlConfig,
  type TouchControlId,
} from '../game/controls/ControlConfig';
import type { Translations } from '../i18n';

interface TouchLayoutEditorProps {
  t: Translations;
  config: ControlConfig;
  isPortrait: boolean;
  onChange: (next: ControlConfig) => void;
  onClose: () => void;
}

export function TouchLayoutEditor({
  t,
  config,
  isPortrait,
  onChange,
  onClose,
}: TouchLayoutEditorProps) {
  const orientation: 'portrait' | 'landscape' = isPortrait ? 'portrait' : 'landscape';
  const layout = config.touch[orientation];
  const [selectedId, setSelectedId] = useState<TouchControlId>('joystick');
  const draggingRef = useRef<{
    id: TouchControlId;
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const selectedPlacement = layout[selectedId];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const getControlName = (id: TouchControlId): string => {
    switch (id) {
      case 'joystick':
        return t.controlsConfig.touchControls.joystick;
      case 'shoot':
        return t.controlsConfig.touchControls.shoot;
      case 'dodge':
        return t.controlsConfig.touchControls.dodge;
      case 'recall':
        return t.controlsConfig.touchControls.recall;
      case 'interact':
        return t.controlsConfig.touchControls.interact;
    }
  };

  const handleControlPointerDown = (
    id: TouchControlId,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedId(id);
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const current = layout[id];
    const centerPxX = (current.xPct / 100) * vw;
    const centerPxY = (current.yPct / 100) * vh;

    draggingRef.current = {
      id,
      pointerId: e.pointerId,
      offsetX: e.clientX - centerPxX,
      offsetY: e.clientY - centerPxY,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleControlPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = draggingRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.preventDefault();
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const xPct = ((e.clientX - drag.offsetX) / vw) * 100;
    const yPct = ((e.clientY - drag.offsetY) / vh) * 100;
    onChange(updateTouchControlPlacement(config, orientation, drag.id, { xPct, yPct }));
  };

  const handleControlPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = draggingRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.preventDefault();
    draggingRef.current = null;
  };

  const setScale = (nextScale: number) => {
    onChange(updateTouchControlPlacement(config, orientation, selectedId, { scale: nextScale }));
  };

  const setOpacity = (nextOpacity: number) => {
    const clamped = Math.max(0.45, Math.min(1.0, Math.round(nextOpacity * 20) / 20));
    onChange({
      ...config,
      touch: {
        ...config.touch,
        opacity: clamped,
      },
    });
  };

  return (
    <div
      data-testid="touch-layout-editor"
      className="fixed inset-0 z-50 bg-[#05070c]/82 select-none touch-none overflow-hidden"
    >
      {/* Subtle architectural placement grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(230,195,115,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(230,195,115,0.22) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
        aria-hidden="true"
      />

      {/* TOP FLOATING INSPECTOR BAR */}
      <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[min(94vw,560px)] border border-[#e6c373]/55 bg-[#0b0f18]/96 px-3.5 py-2.5 shadow-[0_16px_48px_rgba(0,0,0,0.85)] flex flex-col gap-2 pt-safe">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-display text-xs sm:text-sm tracking-[0.18em] uppercase text-[#f6eedb] truncate">
              {t.controlsConfig.touchEditorTitle}
            </h3>
            <p className="text-[10.5px] text-[#bdb4a0] truncate">
              {t.controlsConfig.touchEditorHint}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="touch-editor-reset"
              onClick={() => onChange(resetTouchLayout(config, orientation))}
              className="px-2.5 py-1.5 font-mono-hud text-[10px] tracking-[0.12em] uppercase border border-[#6e737b]/55 text-[#d4cbb8] hover:border-[#e6c373]/75 hover:text-[#fff3cc] transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.controlsConfig.resetDefaults}
            </button>
            <button
              type="button"
              data-testid="touch-editor-done"
              onClick={onClose}
              className="px-3 py-1.5 font-display text-[10px] tracking-[0.16em] uppercase border border-[#e6c373]/85 bg-[#e6c373]/18 text-[#fff3cc] hover:bg-[#e6c373]/32 transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.controlsConfig.done}
            </button>
          </div>
        </div>

        {/* Selected element scale + global opacity controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-t border-[#d6c39c]/20 pt-2">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="font-display tracking-[0.12em] uppercase text-[#ffe599] truncate">
                {getControlName(selectedId)} · {t.controlsConfig.sizeLabel}
              </span>
              <span className="font-mono-hud tabular-nums text-[#f2ead8]">
                {Math.round(selectedPlacement.scale * 100)}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="-"
                onClick={() => setScale(selectedPlacement.scale - 0.1)}
                className="w-7 h-7 flex items-center justify-center border border-[#d6c39c]/40 bg-[#121824] text-[#f2ead8] hover:border-[#e6c373] cursor-pointer text-xs"
              >
                −
              </button>
              <input
                type="range"
                min={70}
                max={150}
                step={5}
                data-testid="touch-editor-scale-slider"
                aria-label={t.controlsConfig.sizeLabel}
                value={Math.round(selectedPlacement.scale * 100)}
                onChange={(e) => setScale(Number(e.target.value) / 100)}
                className="flex-1 h-1.5 accent-[#e6c373] bg-[#252b38] cursor-pointer"
              />
              <button
                type="button"
                aria-label="+"
                onClick={() => setScale(selectedPlacement.scale + 0.1)}
                className="w-7 h-7 flex items-center justify-center border border-[#d6c39c]/40 bg-[#121824] text-[#f2ead8] hover:border-[#e6c373] cursor-pointer text-xs"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="font-display tracking-[0.12em] uppercase text-[#d8cfbc]">
                {t.controlsConfig.opacityLabel}
              </span>
              <span className="font-mono-hud tabular-nums text-[#f2ead8]">
                {Math.round(config.touch.opacity * 100)}%
              </span>
            </div>
            <div className="flex items-center h-7">
              <input
                type="range"
                min={45}
                max={100}
                step={5}
                data-testid="touch-editor-opacity-slider"
                aria-label={t.controlsConfig.opacityLabel}
                value={Math.round(config.touch.opacity * 100)}
                onChange={(e) => setOpacity(Number(e.target.value) / 100)}
                className="w-full h-1.5 accent-[#e6c373] bg-[#252b38] cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>

      {/* DRAGGABLE LIVE TOUCH CONTROLS */}
      {TOUCH_CONTROL_ORDER.map((id) => {
        const placement = layout[id];
        const isSelected = selectedId === id;

        return (
          <div
            key={id}
            data-testid={`touch-editor-item-${id}`}
            onPointerDown={(e) => handleControlPointerDown(id, e)}
            onPointerMove={handleControlPointerMove}
            onPointerUp={handleControlPointerEnd}
            onPointerCancel={handleControlPointerEnd}
            style={{
              left: `${placement.xPct}%`,
              top: `${placement.yPct}%`,
              transform: `translate(-50%, -50%) scale(${placement.scale})`,
              opacity: isSelected ? 1 : config.touch.opacity,
            }}
            className={`fixed cursor-grab active:cursor-grabbing touch-none flex items-center justify-center ${
              isSelected
                ? 'ring-2 ring-dashed ring-[#ffe599] ring-offset-4 ring-offset-transparent z-40'
                : 'z-30'
            }`}
          >
            {id === 'joystick' && (
              <div className="w-[96px] h-[96px] rounded-full border border-[#e6c373]/75 bg-[#0b1019]/82 flex items-center justify-center relative">
                <div className="w-[44px] h-[44px] rounded-full border border-[#ffe599]/80 bg-[#182030]/92 flex items-center justify-center">
                  <span className="w-3 h-3 rotate-45 border border-[#ffe599] bg-[#e6c373]/55" />
                </div>
                <span className="pointer-events-none absolute -bottom-5 font-mono-hud text-[9px] tracking-[0.12em] uppercase text-[#ffe599] whitespace-nowrap text-shadow-eclipse">
                  {t.controlsConfig.touchControls.joystick}
                </span>
              </div>
            )}

            {id === 'shoot' && (
              <div className="w-[82px] h-[82px] rounded-full border border-[#e6c373]/85 bg-[#0e131e]/88 flex flex-col items-center justify-center gap-0.5">
                <svg viewBox="0 0 28 28" className="w-7 h-7 text-[#fff0bd]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M9 5 C17 8, 17 20, 9 23" />
                  <line x1="6" y1="14" x2="22" y2="14" strokeWidth="1.9" />
                  <polygon points="24,14 19,11 19,17" fill="currentColor" stroke="none" />
                </svg>
                <span className="font-mono-hud text-[8px] tracking-[0.14em] uppercase text-[#e6c373]">
                  {t.mobile.shoot}
                </span>
              </div>
            )}

            {id === 'dodge' && (
              <div className="w-[58px] h-[58px] rounded-full border border-[#d6c39c]/70 bg-[#0c111a]/88 flex flex-col items-center justify-center gap-0.5 text-[#dfd6c3]">
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                  <path d="M4 17l5-5-3-3" />
                  <path d="M13 7l6 5-6 5" />
                  <path d="M9 12h10" />
                </svg>
                <span className="font-mono-hud text-[7.5px] tracking-[0.1em] uppercase leading-none">
                  {t.mobile.dodge}
                </span>
              </div>
            )}

            {id === 'recall' && (
              <div className="w-[56px] h-[56px] rounded-full border border-[#e6c373]/70 bg-[#21151b]/88 flex flex-col items-center justify-center gap-0.5 text-[#ffe599]">
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                  <path d="M9 14L4 9l5-5" />
                  <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
                </svg>
                <span className="font-mono-hud text-[7.5px] tracking-[0.1em] uppercase leading-none">
                  {t.mobile.recall}
                </span>
              </div>
            )}

            {id === 'interact' && (
              <div className="min-h-[48px] min-w-[132px] px-5 py-2.5 flex items-center justify-center gap-2 border border-[#e6c373]/85 bg-[#0b0f18]/92 text-[#faf1dd]">
                <svg viewBox="0 0 18 18" className="w-4 h-4 text-[#ffe599]" aria-hidden="true">
                  <polygon points="9,1.5 16.5,9 9,16.5 1.5,9" fill="currentColor" opacity="0.24" stroke="currentColor" strokeWidth="1.4" />
                  <circle cx="9" cy="9" r="2.2" fill="currentColor" />
                </svg>
                <span className="font-display text-xs tracking-[0.2em] uppercase whitespace-nowrap">
                  {t.mobile.interact}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
