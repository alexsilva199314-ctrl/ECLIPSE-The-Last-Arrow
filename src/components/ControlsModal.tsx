import { useEffect, useRef, useState } from 'react';
import {
  formatGamepadButtonLabel,
  formatKeyCodeLabel,
  GAMEPAD_ACTION_ORDER,
  KEYBOARD_ACTION_ORDER,
  mouseButtonToCode,
  rebindGamepadAction,
  rebindKeyboardAction,
  resetGamepadBindings,
  resetKeyboardBindings,
  resetTouchLayout,
  TOUCH_CONTROL_ORDER,
  updateTouchControlPlacement,
  type ControlConfig,
  type GamepadAction,
  type KeyboardAction,
  type TouchControlId,
} from '../game/controls/ControlConfig';
import type { Translations } from '../i18n';

export type ControlsModalTab = 'keyboard' | 'gamepad' | 'touch';

interface ControlsModalProps {
  t: Translations;
  isCJK: boolean;
  isMobile: boolean;
  isPortrait: boolean;
  config: ControlConfig;
  touchControlsEnabled: boolean;
  initialTab?: ControlsModalTab;
  onChangeConfig: (next: ControlConfig) => void;
  onToggleTouchControls: () => void;
  onOpenTouchEditor: () => void;
  onClose: () => void;
}

export function ControlsModal({
  t,
  isCJK,
  isMobile,
  isPortrait,
  config,
  touchControlsEnabled,
  initialTab,
  onChangeConfig,
  onToggleTouchControls,
  onOpenTouchEditor,
  onClose,
}: ControlsModalProps) {
  const [tab, setTab] = useState<ControlsModalTab>(
    initialTab ?? (isMobile || touchControlsEnabled ? 'touch' : 'keyboard')
  );
  const [listeningKeyboard, setListeningKeyboard] = useState<KeyboardAction | null>(null);
  const [listeningGamepad, setListeningGamepad] = useState<GamepadAction | null>(null);
  const [connectedGamepadName, setConnectedGamepadName] = useState<string | null>(null);

  const orientation: 'portrait' | 'landscape' = isPortrait ? 'portrait' : 'landscape';
  const touchLayout = config.touch[orientation];
  const prevGamepadButtonsRef = useRef<boolean[]>([]);
  const configRef = useRef(config);
  configRef.current = config;

  // Close on Escape when not actively listening for a rebind
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (listeningKeyboard !== null) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        if (listeningGamepad !== null) {
          setListeningGamepad(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [listeningKeyboard, listeningGamepad, onClose]);

  // Capture keyboard OR mouse button while listening for a PC rebind
  useEffect(() => {
    if (listeningKeyboard === null) return;

    const handleKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningKeyboard(null);
        return;
      }
      onChangeConfig(rebindKeyboardAction(configRef.current, listeningKeyboard, e.code));
      setListeningKeyboard(null);
    };

    const handleMouse = (e: MouseEvent) => {
      // Ignore clicks on cancel button itself
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-cancel-rebind="true"]')) return;
      const mCode = mouseButtonToCode(e.button);
      if (!mCode) return;
      e.preventDefault();
      e.stopPropagation();
      onChangeConfig(rebindKeyboardAction(configRef.current, listeningKeyboard, mCode));
      setListeningKeyboard(null);
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    // Defer attaching mouse listener by 1 tick so the click that started listening isn't immediately captured
    const timer = window.setTimeout(() => {
      window.addEventListener('mousedown', handleMouse, true);
      window.addEventListener('contextmenu', handleContextMenu, true);
    }, 60);
    window.addEventListener('keydown', handleKey, true);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKey, true);
      window.removeEventListener('mousedown', handleMouse, true);
      window.removeEventListener('contextmenu', handleContextMenu, true);
    };
  }, [listeningKeyboard, onChangeConfig]);

  // Poll connected gamepad status & capture button presses while listening for Gamepad rebind
  useEffect(() => {
    if (tab !== 'gamepad') return;
    let rafId = 0;

    const readActivePad = (): Gamepad | null => {
      if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
        return null;
      }
      const pads = navigator.getGamepads();
      for (let i = 0; i < pads.length; i++) {
        if (pads[i] && pads[i]!.connected) return pads[i]!;
      }
      return null;
    };

    // Snapshot currently held buttons so we only capture a fresh press
    const initialPad = readActivePad();
    prevGamepadButtonsRef.current = initialPad
      ? initialPad.buttons.map((b) => Boolean(b && (b.pressed || b.value > 0.55)))
      : [];

    const poll = () => {
      const pad = readActivePad();
      setConnectedGamepadName((prev) => {
        const nextName = pad ? pad.id : null;
        return prev === nextName ? prev : nextName;
      });

      if (pad && listeningGamepad !== null) {
        const prevButtons = prevGamepadButtonsRef.current;
        for (let i = 0; i < pad.buttons.length; i++) {
          const b = pad.buttons[i];
          const pressed = Boolean(b && (b.pressed || b.value > 0.55));
          if (pressed && !prevButtons[i]) {
            onChangeConfig(rebindGamepadAction(configRef.current, listeningGamepad, i));
            setListeningGamepad(null);
            prevGamepadButtonsRef.current = pad.buttons.map((btn) =>
              Boolean(btn && (btn.pressed || btn.value > 0.55))
            );
            break;
          }
        }
        prevGamepadButtonsRef.current = pad.buttons.map((btn) =>
          Boolean(btn && (btn.pressed || btn.value > 0.55))
        );
      }

      rafId = requestAnimationFrame(poll);
    };

    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, [tab, listeningGamepad, onChangeConfig]);

  const keyLabels = {
    mouseLeft: t.controlsConfig.mouseLeft,
    mouseRight: t.controlsConfig.mouseRight,
    mouseMiddle: t.controlsConfig.mouseMiddle,
    space: t.controlsConfig.spaceKey,
  };

  const getTouchLabel = (id: TouchControlId): string => {
    return t.controlsConfig.touchControls[id];
  };

  return (
    <div
      data-testid="controls-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#05070d]/84 px-3 sm:px-6 py-4"
    >
      <div className="relative w-full max-w-2xl max-h-[92dvh] flex flex-col border border-[#e6c373]/48 bg-[#0c1018] shadow-[0_24px_64px_rgba(0,0,0,0.88)] overflow-hidden">
        {/* Corner ornaments */}
        <span className="pointer-events-none absolute top-1.5 left-1.5 w-2.5 h-2.5 border-t border-l border-[#e6c373]/60" aria-hidden="true" />
        <span className="pointer-events-none absolute top-1.5 right-1.5 w-2.5 h-2.5 border-t border-r border-[#e6c373]/60" aria-hidden="true" />
        <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-2.5 h-2.5 border-b border-l border-[#e6c373]/60" aria-hidden="true" />
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-2.5 h-2.5 border-b border-r border-[#e6c373]/60" aria-hidden="true" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 pt-4 pb-3 border-b border-[#d6c39c]/22">
          <div className="min-w-0">
            <h2
              className={`font-display text-lg sm:text-xl uppercase text-[#f6eedb] truncate ${
                isCJK ? 'tracking-[0.24em]' : 'tracking-[0.2em]'
              }`}
            >
              {t.controlsConfig.title}
            </h2>
            <p className="text-xs text-[#b5ac99] mt-0.5 truncate">{t.controlsConfig.subtitle}</p>
          </div>
          <button
            type="button"
            data-testid="controls-modal-close"
            onClick={onClose}
            aria-label={t.ranking.close}
            className="w-9 h-9 shrink-0 flex items-center justify-center border border-[#d6c39c]/35 text-[#cfc6b4] hover:border-[#e6c373] hover:text-[#fff4d4] transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 px-5 sm:px-6 py-2.5 border-b border-[#d6c39c]/18 bg-[#090c13]">
          {(
            [
              { id: 'keyboard' as const, label: t.controlsConfig.tabKeyboard },
              { id: 'gamepad' as const, label: t.controlsConfig.tabGamepad },
              { id: 'touch' as const, label: t.controlsConfig.tabTouch },
            ]
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`controls-tab-${item.id}`}
                onClick={() => {
                  setListeningKeyboard(null);
                  setListeningGamepad(null);
                  setTab(item.id);
                }}
                className={`flex-1 py-2 px-3 font-display text-[11px] sm:text-xs tracking-[0.16em] uppercase border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'border-[#e6c373]/85 bg-[#e6c373]/18 text-[#fff3cc]'
                    : 'border-[#4a4f5c]/45 bg-[#0e131d] text-[#a8a090] hover:border-[#d6c39c]/60 hover:text-[#ece3d0]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-4 flex flex-col gap-3">
          {/* KEYBOARD & MOUSE TAB */}
          {tab === 'keyboard' && (
            <>
              <div className="flex items-center justify-between gap-3 text-xs text-[#b8af9c]">
                <p>{t.controlsConfig.keyboardHint}</p>
                <button
                  type="button"
                  data-testid="controls-reset-keyboard"
                  onClick={() => {
                    setListeningKeyboard(null);
                    onChangeConfig(resetKeyboardBindings(config));
                  }}
                  className="px-2.5 py-1 font-mono-hud text-[10px] tracking-[0.12em] uppercase border border-[#6e737b]/55 text-[#d4cbb8] hover:border-[#e6c373]/75 hover:text-[#fff3cc] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t.controlsConfig.resetDefaults}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {KEYBOARD_ACTION_ORDER.map((action) => {
                  const isListening = listeningKeyboard === action;
                  const code = config.keyboard[action];
                  return (
                    <div
                      key={action}
                      className={`flex items-center justify-between gap-2 px-3 py-2 border transition-colors ${
                        isListening
                          ? 'border-[#ffe599] bg-[#e6c373]/16'
                          : 'border-[#d6c39c]/22 bg-[#101520]/85'
                      }`}
                    >
                      <span className="text-xs text-[#e8dfcd] truncate">
                        {t.controlsConfig.actions[action]}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          data-testid={`rebind-kb-${action}`}
                          onClick={() => setListeningKeyboard(isListening ? null : action)}
                          className={`min-w-[86px] px-2.5 py-1.5 font-mono-hud text-[11px] tracking-[0.1em] uppercase border transition-colors cursor-pointer whitespace-nowrap ${
                            isListening
                              ? 'border-[#ffe599] bg-[#2a2214] text-[#fff3c4]'
                              : 'border-[#d6c39c]/42 bg-[#0a0e16] text-[#f4ecdc] hover:border-[#e6c373]'
                          }`}
                        >
                          {isListening
                            ? t.controlsConfig.pressAnyKey
                            : formatKeyCodeLabel(code, keyLabels)}
                        </button>
                        {isListening && (
                          <button
                            type="button"
                            data-cancel-rebind="true"
                            onClick={() => setListeningKeyboard(null)}
                            className="px-2 py-1.5 font-mono-hud text-[10px] border border-[#6e737b]/55 text-[#b8b09e] hover:text-[#fff] cursor-pointer"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* GAMEPAD / JOYSTICK TAB */}
          {tab === 'gamepad' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border border-[#d6c39c]/22 bg-[#101520]/75 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="font-mono-hud text-[10px] tracking-[0.16em] uppercase text-[#a89f8d]">
                    {t.controlsConfig.gamepadStatusLabel}
                  </p>
                  <p
                    data-testid="gamepad-connection-status"
                    className={`text-xs truncate mt-0.5 ${
                      connectedGamepadName ? 'text-[#ffe599]' : 'text-[#9e9789]'
                    }`}
                  >
                    {connectedGamepadName
                      ? `${t.controlsConfig.gamepadConnected}: ${connectedGamepadName}`
                      : t.controlsConfig.gamepadDisconnected}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="controls-reset-gamepad"
                  onClick={() => {
                    setListeningGamepad(null);
                    onChangeConfig(resetGamepadBindings(config));
                  }}
                  className="px-2.5 py-1 font-mono-hud text-[10px] tracking-[0.12em] uppercase border border-[#6e737b]/55 text-[#d4cbb8] hover:border-[#e6c373]/75 hover:text-[#fff3cc] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t.controlsConfig.resetDefaults}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {GAMEPAD_ACTION_ORDER.map((action) => {
                  const isListening = listeningGamepad === action;
                  const btnIndex = config.gamepad[action];
                  return (
                    <div
                      key={action}
                      className={`flex items-center justify-between gap-2 px-3 py-2 border transition-colors ${
                        isListening
                          ? 'border-[#ffe599] bg-[#e6c373]/16'
                          : 'border-[#d6c39c]/22 bg-[#101520]/85'
                      }`}
                    >
                      <span className="text-xs text-[#e8dfcd] truncate">
                        {t.controlsConfig.actions[action]}
                      </span>
                      <button
                        type="button"
                        data-testid={`rebind-gp-${action}`}
                        onClick={() => setListeningGamepad(isListening ? null : action)}
                        className={`min-w-[96px] px-2.5 py-1.5 font-mono-hud text-[11px] tracking-[0.1em] uppercase border transition-colors cursor-pointer whitespace-nowrap ${
                          isListening
                            ? 'border-[#ffe599] bg-[#2a2214] text-[#fff3c4]'
                            : 'border-[#d6c39c]/42 bg-[#0a0e16] text-[#f4ecdc] hover:border-[#e6c373]'
                        }`}
                      >
                        {isListening
                          ? t.controlsConfig.pressGamepadBtn
                          : formatGamepadButtonLabel(btnIndex)}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Stick swap + Deadzone tuning */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.gamepad.swapSticks}
                  data-testid="gamepad-swap-sticks"
                  onClick={() =>
                    onChangeConfig({
                      ...config,
                      gamepad: { ...config.gamepad, swapSticks: !config.gamepad.swapSticks },
                    })
                  }
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 border border-[#d6c39c]/24 bg-[#101520]/85 cursor-pointer hover:border-[#e6c373]/60 transition-colors"
                >
                  <span className="text-xs text-[#e8dfcd] text-left">
                    {t.controlsConfig.swapSticks}
                  </span>
                  <span
                    className={`font-mono-hud text-[10px] tracking-[0.1em] uppercase px-2 py-0.5 border shrink-0 ${
                      config.gamepad.swapSticks
                        ? 'border-[#e6c373]/85 bg-[#e6c373]/18 text-[#ffe9a6]'
                        : 'border-[#5a606c]/55 bg-[#0a0e16] text-[#8d887e]'
                    }`}
                  >
                    {config.gamepad.swapSticks ? t.menu.toggleOn : t.menu.toggleOff}
                  </span>
                </button>

                <div className="flex flex-col justify-center gap-1 px-3.5 py-2 border border-[#d6c39c]/24 bg-[#101520]/85">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#e8dfcd]">{t.controlsConfig.stickDeadzone}</span>
                    <span className="font-mono-hud tabular-nums text-[11px] text-[#e6c373]">
                      {Math.round(config.gamepad.deadzone * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={40}
                    step={2}
                    data-testid="gamepad-deadzone-slider"
                    aria-label={t.controlsConfig.stickDeadzone}
                    value={Math.round(config.gamepad.deadzone * 100)}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        gamepad: {
                          ...config.gamepad,
                          deadzone: Number(e.target.value) / 100,
                        },
                      })
                    }
                    className="w-full h-1.5 accent-[#e6c373] bg-[#252b38] cursor-pointer"
                  />
                </div>
              </div>
            </>
          )}

          {/* TOUCH LAYOUT TAB */}
          {tab === 'touch' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2.5 border border-[#e6c373]/38 bg-[#121723]/92 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-xs tracking-[0.14em] uppercase text-[#f6eedb]">
                    {t.controlsConfig.touchVisualEditorCardTitle}
                  </p>
                  <p className="text-xs text-[#b8af9c] mt-0.5">
                    {t.controlsConfig.touchVisualEditorCardDesc}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="open-touch-layout-editor-btn"
                  onClick={onOpenTouchEditor}
                  className="px-4 py-2.5 font-display text-xs tracking-[0.18em] uppercase border border-[#e6c373]/88 bg-[#e6c373]/20 text-[#fff4d0] hover:bg-[#e6c373]/34 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t.controlsConfig.openTouchEditor}
                </button>
              </div>

              {/* Quick Toggle + Opacity + Reset */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={touchControlsEnabled}
                  data-testid="controls-toggle-touch-enabled"
                  onClick={onToggleTouchControls}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 border border-[#d6c39c]/24 bg-[#101520]/85 cursor-pointer hover:border-[#e6c373]/60 transition-colors"
                >
                  <span className="text-xs text-[#e8dfcd]">{t.menu.touchControls}</span>
                  <span
                    className={`font-mono-hud text-[10px] tracking-[0.1em] uppercase px-2 py-0.5 border shrink-0 ${
                      touchControlsEnabled
                        ? 'border-[#e6c373]/85 bg-[#e6c373]/18 text-[#ffe9a6]'
                        : 'border-[#5a606c]/55 bg-[#0a0e16] text-[#8d887e]'
                    }`}
                  >
                    {touchControlsEnabled ? t.menu.toggleOn : t.menu.toggleOff}
                  </span>
                </button>

                <div className="flex flex-col justify-center gap-1 px-3.5 py-2 border border-[#d6c39c]/24 bg-[#101520]/85">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#e8dfcd]">{t.controlsConfig.opacityLabel}</span>
                    <span className="font-mono-hud tabular-nums text-[11px] text-[#e6c373]">
                      {Math.round(config.touch.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={45}
                    max={100}
                    step={5}
                    aria-label={t.controlsConfig.opacityLabel}
                    value={Math.round(config.touch.opacity * 100)}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        touch: { ...config.touch, opacity: Number(e.target.value) / 100 },
                      })
                    }
                    className="w-full h-1.5 accent-[#e6c373] bg-[#252b38] cursor-pointer"
                  />
                </div>
              </div>

              {/* Individual Scale Quick Sliders */}
              <div className="flex items-center justify-between pt-1">
                <span className="font-mono-hud text-[10px] tracking-[0.18em] uppercase text-[#a89f8d]">
                  {t.controlsConfig.touchScaleSummary} ({isPortrait ? t.controlsConfig.orientationPortrait : t.controlsConfig.orientationLandscape})
                </span>
                <button
                  type="button"
                  data-testid="controls-reset-touch"
                  onClick={() => onChangeConfig(resetTouchLayout(config, orientation))}
                  className="px-2.5 py-1 font-mono-hud text-[10px] tracking-[0.12em] uppercase border border-[#6e737b]/55 text-[#d4cbb8] hover:border-[#e6c373]/75 hover:text-[#fff3cc] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {t.controlsConfig.resetDefaults}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {TOUCH_CONTROL_ORDER.map((id) => {
                  const placement = touchLayout[id];
                  return (
                    <div
                      key={id}
                      className="flex flex-col gap-1 px-3 py-2 border border-[#d6c39c]/22 bg-[#101520]/85"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#e8dfcd]">{getTouchLabel(id)}</span>
                        <span className="font-mono-hud tabular-nums text-[10.5px] text-[#e6c373]">
                          {Math.round(placement.scale * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={70}
                        max={150}
                        step={5}
                        aria-label={`${getTouchLabel(id)} ${t.controlsConfig.sizeLabel}`}
                        value={Math.round(placement.scale * 100)}
                        onChange={(e) =>
                          onChangeConfig(
                            updateTouchControlPlacement(config, orientation, id, {
                              scale: Number(e.target.value) / 100,
                            })
                          )
                        }
                        className="w-full h-1.5 accent-[#e6c373] bg-[#252b38] cursor-pointer"
                      />
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 sm:px-6 py-3 border-t border-[#d6c39c]/20 bg-[#090c13]">
          <button
            type="button"
            data-testid="controls-modal-done"
            onClick={onClose}
            className="px-5 py-2 font-display text-xs tracking-[0.2em] uppercase border border-[#e6c373]/80 bg-[#e6c373]/14 text-[#fff3cc] hover:bg-[#e6c373]/28 transition-colors cursor-pointer whitespace-nowrap"
          >
            {t.controlsConfig.done}
          </button>
        </div>
      </div>
    </div>
  );
}
