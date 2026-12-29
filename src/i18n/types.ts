import type { KeyboardAction } from '../game/controls/ControlConfig';
import type { AchievementId } from '../game/progression/MasterySeals';
import type { BiomeId, BossId, ElementId } from '../game/types';

export type Locale = 'pt-BR' | 'en' | 'zh-CN';

export type LoreId =
  | 'sanctuary_altar'
  | 'tomb_statue'
  | 'tomb_wall'
  | 'tomb_ceremony'
  | 'temple_inscription'
  | 'forest_whisper'
  | 'cavern_oath'
  | 'ashen_epitaph'
  | 'guardian_quote'
  | 'matriarch_quote'
  | 'worldroot_quote'
  | 'stag_quote'
  | 'choir_quote'
  | 'saint_quote'
  | 'king_quote'
  | 'leviathan_quote'
  | 'tide_quote'
  | 'colossus_quote'
  | 'oracle_quote'
  | 'furnace_quote'
  | 'temple_secret'
  | 'forest_secret'
  | 'cavern_secret'
  | 'ashen_secret'
  | 'throne_inscription';

export interface Translations {
  metaTitle: string;
  gameTitle: string;
  gameSubtitle: string;
  menu: {
    play: string;
    continue: string;
    newGame: string;
    pause: string;
    paused: string;
    resume: string;
    settings: string;
    sound: string;
    soundOn: string;
    soundOff: string;
    music: string;
    musicOn: string;
    musicOff: string;
    sfx: string;
    ambience: string;
    ambienceOn: string;
    ambienceOff: string;
    audioMixer: string;
    watchIntro: string;
    restart: string;
    exit: string;
    tryAgain: string;
    returnToTomb: string;
    playAgain: string;
    title: string;
    muteAudio: string;
    unmuteAudio: string;
    restartRun: string;
    pauseGame: string;
    languageLabel: string;
    enterFullscreen: string;
    exitFullscreen: string;
    narration: string;
    narrationOn: string;
    narrationOff: string;
    replayNarration: string;
    narrating: string;
    noSaveAvailable: string;
    savedProgress: string;
    ranking: string;
    options: string;
    toggleOn: string;
    toggleOff: string;
    showTimerHud: string;
    controlsSummaryTitle: string;
    controlsDesktop: string;
    controlsGamepad: string;
    confirmNewGameTitle: string;
    confirmNewGameBody: string;
    confirmRestartTitle: string;
    confirmRestartBody: string;
    confirmAction: string;
    cancelAction: string;
    bossRush: string;
    encyclopedia: string;
    journeyCompletedHint: string;
    controlsButton: string;
    configureControls: string;
    createdByCredit: string;
    quitGame: string;
    confirmQuitTitle: string;
    confirmQuitBody: string;
    quitScreenTitle: string;
    quitScreenSubtitle: string;
    returnToGame: string;
  };
  ranking: {
    title: string;
    subtitle: string;
    rankCol: string;
    playerCol: string;
    countryCol: string;
    timeCol: string;
    deathsCol: string;
    loading: string;
    empty: string;
    errorLoad: string;
    retry: string;
    close: string;
    registerTitle: string;
    completionTimeLabel: string;
    nameLabel: string;
    namePlaceholder: string;
    countryLabel: string;
    submitButton: string;
    signInAndSubmit: string;
    submitting: string;
    submittedSuccess: string;
    viewRanking: string;
    invalidNameError: string;
    submitError: string;
    authCancelledError: string;
    openRegisterButton: string;
    deathlessBadge: string;
    filterAll: string;
    filterDeathless: string;
    filterBossRush: string;
    emptyDeathless: string;
    emptyBossRush: string;
    bossRushSubtitle: string;
    totalTimeCol: string;
    bossSplitsLabel: string;
    showSplits: string;
    hideSplits: string;
    bossFilterAll: string;
    bossFilterLabel: string;
    registerBossRushTitle: string;
    viewBossRushRanking: string;
    anonymousNote: string;
  };
  intro: {
    lines: [string, string, string, string, string, string];
    skip: string;
  };
  memorial: {
    readHint: string;
    continueHint: string;
    close: string;
    rematch: string;
    monumentLabel: string;
    listen: string;
    stopListening: string;
    loadingNarration: string;
    entries: Record<BossId, { title: string; paragraphs: string[]; finalLine: string }>;
  };
  controls: {
    hint: string;
    tutorialArrow: string;
    tutorialRecall: string;
    tutorialRoll: string;
  };
  controlsConfig: {
    title: string;
    subtitle: string;
    tabKeyboard: string;
    tabGamepad: string;
    keyboardHint: string;
    pressAnyKey: string;
    pressGamepadBtn: string;
    resetDefaults: string;
    done: string;
    gamepadStatusLabel: string;
    gamepadConnected: string;
    gamepadDisconnected: string;
    swapSticks: string;
    stickDeadzone: string;
    mouseLeft: string;
    mouseRight: string;
    mouseMiddle: string;
    spaceKey: string;
    actions: Record<KeyboardAction, string>;
  };
  hud: {
    vitality: string;
    arrowReady: string;
    arrowRecall: string;
    arrowAway: string;
    sealsBrokenLabel: string;
    interactRead: string;
    interactMemorial: string;
    interactSit: string;
    interactReadGamepad: string;
    interactMemorialGamepad: string;
    interactSitGamepad: string;
    interactJournal: string;
    interactJournalGamepad: string;
    interactBossRush: string;
    interactBossRushGamepad: string;
    interactBell: string;
    interactBellGamepad: string;
    bossRushLabel: string;
    weakPointExposed: string;
    watcherEcho: string;
    loreDiscovered: string;
  };
  journal: {
    title: string;
    subtitle: string;
    tabMemorials: string;
    tabLore: string;
    undiscovered: string;
    undefeated: string;
    readMemorial: string;
    hideMemorial: string;
    quickRematch: string;
    emptyMemorials: string;
    emptyLore: string;
  };
  bossRush: {
    title: string;
    subtitle: string;
    warningWindow: string;
    warningSkills: string;
    warningSave: string;
    bestTime: string;
    noBestTime: string;
    startButton: string;
    victoryTitle: string;
    victorySubtitle: string;
    newRecord: string;
    playAgain: string;
    exitBossRush: string;
    nextGuardian: string;
    templeTitle: string;
    templeSubtitle: string;
    templeHudBadge: string;
    templePlaqueTitle: string;
    templePlaqueText: string;
    restartRunButton: string;
    returnToTemple: string;
    difficultyOrderNote: string;
    splitPbBadge: string;
  };
  encyclopedia: {
    title: string;
    subtitle: string;
    tabMemorials: string;
    tabLore: string;
    tabCinematics: string;
    tabAchievements: string;
    introTitle: string;
    introDescription: string;
    endingTitle: string;
    endingDescription: string;
    watchVideo: string;
    returnToEncyclopedia: string;
    achievementsSubtitle: string;
    achievementUnlockedToast: string;
    achievementLocked: string;
    achievements: Record<AchievementId, { title: string; description: string }>;
  };
  elements: Record<ElementId, string>;
  passages: {
    elementOpened: string;
    throneOpened: string;
    elementSealed: string;
    throneSealed: string;
  };
  ending: {
    lines: [string, string, string, string];
    titleCard: string;
    finalPhrase: string;
    returnToTitle: string;
    newJourney: string;
  };
  pwa: {
    installButton: string;
    installMobileButton: string;
    modalTitle: string;
    modalMobileTitle: string;
    modalSubtitle: string;
    modalMobileSubtitle: string;
    desktopSteps: [string, string, string];
    iframeSteps: [string, string, string];
    iosSteps: [string, string];
    androidSteps: [string, string, string];
    offlineReadyNote: string;
    offlineBadge: string;
  };
  status: {
    fallen: string;
    journeyNotOver: string;
    struckBy: string;
    sealBroken: string;
    dawnRestored: string;
    eclipseBroken: string;
    seals: string;
    deaths: string;
    time: string;
    best: string;
  };
  biomes: Record<BiomeId, { name: string; subtitle: string }>;
  bosses: Record<BossId, { name: string; shortName: string; epithet: string; remaining: string; defeated: string }>;
  lore: Record<LoreId, { title: string; text: string }>;
  support: {
    menuButton: string;
    title: string;
    subtitle: string;
    tabKofi: string;
    tabPix: string;
    kofiTitle: string;
    kofiDescription: string;
    openKofiButton: string;
    copyKofiLink: string;
    pixDescription: string;
    pixFreeAmount: string;
    pixKeyLabel: string;
    copyPixKey: string;
    copyPixBrCode: string;
    copied: string;
    thankYouNote: string;
  };
  bugReport: {
    menuButton: string;
    title: string;
    subtitle: string;
    anonymousBadge: string;
    categoryLabel: string;
    categories: {
      gameplay: string;
      controls: string;
      visual: string;
      audio: string;
      ranking: string;
      other: string;
    };
    locationLabel: string;
    locationPlaceholder: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    contextLabel: string;
    submitButton: string;
    submitting: string;
    successTitle: string;
    successBody: string;
    sendAnother: string;
    errorTooShort: string;
    errorRateLimited: string;
    errorFallback: string;
    openEmailButton: string;
    copyReportButton: string;
    copied: string;
  };
  tutorial: {
    kicker: string;
    chamberTitle: string;
    chamberSubtitle: string;
    sentinelName: string;
    skipButton: string;
    returnToTombButton: string;
    stepMoveTitle: string;
    stepMoveDesktop: string;
    stepMoveGamepad: string;
    stepDodgeTitle: string;
    stepDodgeDesktop: string;
    stepDodgeGamepad: string;
    stepShootTitle: string;
    stepShootDesktop: string;
    stepShootGamepad: string;
    stepRecallTitle: string;
    stepRecallDesktop: string;
    stepRecallGamepad: string;
    stepCombatTitle: string;
    stepCombatBody: string;
    stepCompleteTitle: string;
    stepCompleteFirstBody: string;
    stepCompleteReplayBody: string;
    dodgeTip: string;
  };
  languages: Record<Locale, string>;
}
