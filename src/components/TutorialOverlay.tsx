import type { ControlConfig } from '../game/controls/ControlConfig';
import { formatGamepadButtonLabel, formatKeyCodeLabel } from '../game/controls/ControlConfig';
import type { TutorialHudSummary } from '../game/tutorial/CombatTutorial';
import type { Translations } from '../i18n/types';

interface TutorialOverlayProps {
  t: Translations;
  isCJK: boolean;
  tutorial: TutorialHudSummary;
  gamepadActive: boolean;
  controlConfig: ControlConfig;
  onSkipOrExit: () => void;
}

export function TutorialOverlay({
  t,
  isCJK,
  tutorial,
  gamepadActive,
  controlConfig,
  onSkipOrExit,
}: TutorialOverlayProps) {
  if (!tutorial.active) return null;

  const fmtLabels = {
    mouseLeft: t.controlsConfig.mouseLeft,
    mouseRight: t.controlsConfig.mouseRight,
    mouseMiddle: t.controlsConfig.mouseMiddle,
    space: t.controlsConfig.spaceKey,
  };

  const kbMove = `${formatKeyCodeLabel(controlConfig.keyboard.moveUp, fmtLabels)}/${formatKeyCodeLabel(controlConfig.keyboard.moveLeft, fmtLabels)}/${formatKeyCodeLabel(controlConfig.keyboard.moveDown, fmtLabels)}/${formatKeyCodeLabel(controlConfig.keyboard.moveRight, fmtLabels)}`;
  const kbDodge = formatKeyCodeLabel(controlConfig.keyboard.roll, fmtLabels);
  const kbShoot = formatKeyCodeLabel(controlConfig.keyboard.shoot, fmtLabels);
  const kbRecallBase = formatKeyCodeLabel(controlConfig.keyboard.recall, fmtLabels);
  const kbRecall = controlConfig.keyboard.recall === 'Mouse2' ? `${kbRecallBase} / Q` : kbRecallBase;

  const gpDodge = formatGamepadButtonLabel(controlConfig.gamepad.roll);
  const gpShoot = formatGamepadButtonLabel(controlConfig.gamepad.shoot);
  const gpRecall = formatGamepadButtonLabel(controlConfig.gamepad.recall);

  const stepMeta = (() => {
    switch (tutorial.step) {
      case 'move':
        return {
          title: t.tutorial.stepMoveTitle,
          instruction: (gamepadActive
            ? t.tutorial.stepMoveGamepad
            : t.tutorial.stepMoveDesktop
          ).replace('{keys}', kbMove),
        };
      case 'dodge':
        return {
          title: t.tutorial.stepDodgeTitle,
          instruction: (gamepadActive
            ? t.tutorial.stepDodgeGamepad
            : t.tutorial.stepDodgeDesktop
          ).replace('{key}', gamepadActive ? gpDodge : kbDodge),
        };
      case 'shoot':
        return {
          title: t.tutorial.stepShootTitle,
          instruction: (gamepadActive
            ? t.tutorial.stepShootGamepad
            : t.tutorial.stepShootDesktop
          ).replace('{key}', gamepadActive ? gpShoot : kbShoot),
        };
      case 'recall':
        return {
          title: t.tutorial.stepRecallTitle,
          instruction: (gamepadActive
            ? t.tutorial.stepRecallGamepad
            : t.tutorial.stepRecallDesktop
          ).replace('{key}', gamepadActive ? gpRecall : kbRecall),
        };
      case 'combat':
        return {
          title: t.tutorial.stepCombatTitle,
          instruction: t.tutorial.stepCombatBody,
        };
      case 'complete':
        return {
          title: t.tutorial.stepCompleteTitle,
          instruction:
            tutorial.mode === 'bell-replay'
              ? t.tutorial.stepCompleteReplayBody
              : t.tutorial.stepCompleteFirstBody,
        };
    }
  })();

  const skipLabel =
    tutorial.mode === 'bell-replay' ? t.tutorial.returnToTombButton : t.tutorial.skipButton;

  return (
    <div
      data-testid="tutorial-hud"
      data-tutorial-step={tutorial.step}
      data-tutorial-mode={tutorial.mode}
      className="fixed inset-x-0 top-2.5 sm:top-3 z-30 pointer-events-none flex flex-col items-center px-4"
    >
      <div className="pointer-events-auto w-full max-w-[27rem] bg-[#0b0e14]/86 backdrop-blur-sm border-t border-b border-[#e6c373]/48 px-5 py-2.5 shadow-[0_10px_32px_rgba(0,0,0,0.62)] text-center">
        {/* Clean unboxed typographic header row */}
        <div className="flex items-center justify-between gap-4 mb-1.5">
          <div className="flex items-center gap-2 text-[0.6875rem] font-display uppercase tracking-[0.18em] text-[#e6c373]/90">
            <span>{t.tutorial.kicker}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-hud tabular-nums">
              {tutorial.stepIndex}/{tutorial.totalSteps}
            </span>
          </div>

          {tutorial.step !== 'complete' && (
            <button
              type="button"
              data-testid="tutorial-skip-btn"
              onClick={onSkipOrExit}
              className="text-[0.6875rem] font-display uppercase tracking-[0.14em] text-[#c7bfb0]/85 hover:text-[#fff3cf] border-b border-transparent hover:border-[#e6c373]/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {skipLabel}
            </button>
          )}
        </div>

        {/* Step Title */}
        <h2
          data-testid="tutorial-step-title"
          className={`font-display text-sm sm:text-base ${isCJK ? 'tracking-[0.2em]' : 'tracking-[0.18em]'} text-[#f5efe0] uppercase`}
        >
          {stepMeta.title}
        </h2>

        {/* Step Instruction */}
        <p
          data-testid="tutorial-step-instruction"
          className="mt-1 text-xs sm:text-[0.8125rem] leading-relaxed text-[#d7cfbe]"
        >
          {stepMeta.instruction}
        </p>

        {/* Stage 5 Combat Sentinel Vitality Diamonds */}
        {tutorial.step === 'combat' && (
          <div className="mt-2.5 flex items-center justify-center gap-3">
            <span className="text-[0.6875rem] font-display uppercase tracking-[0.16em] text-[#e6c373]/85">
              {t.tutorial.sentinelName}
            </span>
            <div className="flex items-center gap-1.5" aria-label="Sentinel HP">
              {Array.from({ length: tutorial.sentinelMaxHp }).map((_, idx) => {
                const filled = idx < tutorial.sentinelHp;
                return (
                  <span
                    key={idx}
                    className={`inline-block w-2.5 h-2.5 rotate-45 border transition-all duration-200 ${
                      filled
                        ? 'bg-[#ffe599] border-[#fff6d6] shadow-[0_0_8px_rgba(255,229,153,0.75)]'
                        : 'bg-transparent border-[#6e6a60]/60'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Non-lethal safety shield coaching tip when hit during training */}
        {tutorial.hitFeedbackActive && tutorial.step !== 'complete' && (
          <p
            data-testid="tutorial-hit-tip"
            className="mt-2 text-xs italic text-[#f2a68d] tracking-[0.06em]"
          >
            {t.tutorial.dodgeTip}
          </p>
        )}
      </div>
    </div>
  );
}
