import type { Page, SlotValue } from "@shared/types";

export type PianoNoteId =
  | "C4"
  | "C#4"
  | "D4"
  | "D#4"
  | "E4"
  | "F4"
  | "F#4"
  | "G4"
  | "G#4"
  | "A4"
  | "A#4"
  | "B4"
  | "C5";

export type PianoSongId =
  | "birthday"
  | "bumblebee"
  | "canon-in-d"
  | "farewell"
  | "greensleeves"
  | "ode-to-joy"
  | "twinkle"
  | "two-tigers";

export type MelodyStep = {
  duration: number;
  label: string;
  noteId: PianoNoteId;
};

export type PianoPlaybackStep = {
  delayBefore: number;
  scoreIndex: number;
  step: MelodyStep;
};

export type PianoSong = {
  activeColor: string;
  id: PianoSongId;
  mood: string;
  particleColors: string[];
  playHint: string;
  title: string;
  melody: MelodyStep[];
};

const noteLabels: Record<PianoNoteId, string> = {
  A4: "6",
  "A#4": "b7",
  B4: "7",
  C4: "1",
  "C#4": "#1",
  C5: "1",
  D4: "2",
  "D#4": "#2",
  E4: "3",
  F4: "4",
  "F#4": "#4",
  G4: "5",
  "G#4": "#5",
};
const pianoPlaybackRepriseDelay = 220;
const pianoPlaybackRepriseMaxStepCount = 12;

export const pianoSongs: PianoSong[] = [
  {
    activeColor: "#147d83",
    id: "two-tigers",
    mood: "童年最后一遍",
    particleColors: ["#147d83", "#d6a53c", "#d45b4e", "#3668a4", "#6c4fa3"],
    playHint: "播放两只老虎",
    title: "两只老虎",
    melody: [
      n("C4", 300),
      n("D4", 300),
      n("E4", 300),
      n("C4", 300),
      n("C4", 300),
      n("D4", 300),
      n("E4", 300),
      n("C4", 300),
      n("E4", 300),
      n("F4", 300),
      n("G4", 600),
      n("E4", 300),
      n("F4", 300),
      n("G4", 600),
      n("G4", 220),
      n("A4", 220),
      n("G4", 220),
      n("F4", 220),
      n("E4", 300),
      n("C4", 300),
      n("G4", 220),
      n("A4", 220),
      n("G4", 220),
      n("F4", 220),
      n("E4", 300),
      n("C4", 300),
      n("D4", 300),
      n("G4", 300),
      n("C4", 700),
    ],
  },
  {
    activeColor: "#4f7fbf",
    id: "twinkle",
    mood: "星星和晚自习",
    particleColors: ["#7cb7d8", "#f2cc6b", "#fff0a8", "#8da6e8", "#e4c7ff"],
    playHint: "播放小星星",
    title: "小星星",
    melody: [
      n("C4", 300),
      n("C4", 300),
      n("G4", 300),
      n("G4", 300),
      n("A4", 300),
      n("A4", 300),
      n("G4", 650),
      n("F4", 300),
      n("F4", 300),
      n("E4", 300),
      n("E4", 300),
      n("D4", 300),
      n("D4", 300),
      n("C4", 650),
      n("G4", 300),
      n("G4", 300),
      n("F4", 300),
      n("F4", 300),
      n("E4", 300),
      n("E4", 300),
      n("D4", 650),
      n("G4", 300),
      n("G4", 300),
      n("F4", 300),
      n("F4", 300),
      n("E4", 300),
      n("E4", 300),
      n("D4", 700),
    ],
  },
  {
    activeColor: "#c47a2b",
    id: "birthday",
    mood: "十八岁的生日蜡烛",
    particleColors: ["#f0b94e", "#d45b4e", "#f7df8a", "#c77b48", "#f6a0a4"],
    playHint: "播放生日快乐",
    title: "生日快乐",
    melody: [
      n("C4", 260),
      n("C4", 220),
      n("D4", 460),
      n("C4", 460),
      n("F4", 460),
      n("E4", 700),
      n("C4", 260),
      n("C4", 220),
      n("D4", 460),
      n("C4", 460),
      n("G4", 460),
      n("F4", 700),
      n("C4", 260),
      n("C4", 220),
      n("C5", 460),
      n("A4", 460),
      n("F4", 460),
      n("E4", 460),
      n("D4", 700),
      n("A#4", 260),
      n("A#4", 220),
      n("A4", 460),
      n("F4", 460),
      n("G4", 460),
      n("F4", 760),
    ],
  },
  {
    activeColor: "#b75f7d",
    id: "canon-in-d",
    mood: "婚礼灯光下的承诺感",
    particleColors: ["#f3a6bb", "#f7d4dd", "#d9b66f", "#7aa9a1", "#f7efd7"],
    playHint: "播放卡农",
    title: "卡农",
    melody: [
      n("D4", 360),
      n("A4", 360),
      n("B4", 360),
      n("F#4", 360),
      n("G4", 360),
      n("D4", 360),
      n("G4", 360),
      n("A4", 560),
      n("D4", 360),
      n("A4", 360),
      n("B4", 360),
      n("F#4", 360),
      n("G4", 360),
      n("D4", 360),
      n("G4", 360),
      n("A4", 620),
      n("A4", 320),
      n("F#4", 320),
      n("G4", 320),
      n("D4", 440),
      n("E4", 320),
      n("C#4", 320),
      n("D4", 320),
      n("A4", 560),
      n("G4", 360),
      n("B4", 360),
      n("A4", 360),
      n("F#4", 360),
      n("G4", 360),
      n("D4", 360),
      n("E4", 360),
      n("D4", 760),
    ],
  },
  {
    activeColor: "#7c8f55",
    id: "greensleeves",
    mood: "写在旧信纸边上的情歌",
    particleColors: ["#a8b879", "#e0c98d", "#c86f76", "#6f9d9b", "#f2e7c4"],
    playHint: "播放绿袖子",
    title: "绿袖子",
    melody: [
      n("A4", 360),
      n("C5", 520),
      n("D4", 360),
      n("E4", 360),
      n("F4", 520),
      n("E4", 360),
      n("D4", 360),
      n("B4", 620),
      n("G4", 360),
      n("A4", 360),
      n("B4", 360),
      n("C5", 520),
      n("A4", 360),
      n("A4", 360),
      n("G4", 360),
      n("A4", 620),
      n("B4", 360),
      n("G4", 360),
      n("E4", 360),
      n("F4", 520),
      n("G4", 360),
      n("E4", 360),
      n("D4", 360),
      n("C4", 620),
      n("A4", 360),
      n("C5", 360),
      n("B4", 360),
      n("A4", 460),
      n("G4", 360),
      n("F4", 360),
      n("E4", 360),
      n("F4", 760),
    ],
  },
  {
    activeColor: "#a88935",
    id: "ode-to-joy",
    mood: "把青春点亮",
    particleColors: ["#e2b94c", "#f5df8f", "#5da0a6", "#d47a51", "#8da36b"],
    playHint: "播放欢乐颂",
    title: "欢乐颂",
    melody: [
      n("E4", 300),
      n("E4", 300),
      n("F4", 300),
      n("G4", 300),
      n("G4", 300),
      n("F4", 300),
      n("E4", 300),
      n("D4", 300),
      n("C4", 300),
      n("C4", 300),
      n("D4", 300),
      n("E4", 300),
      n("E4", 450),
      n("D4", 150),
      n("D4", 650),
      n("E4", 300),
      n("E4", 300),
      n("F4", 300),
      n("G4", 300),
      n("G4", 300),
      n("F4", 300),
      n("E4", 300),
      n("D4", 300),
      n("C4", 300),
      n("C4", 300),
      n("D4", 300),
      n("E4", 300),
      n("D4", 450),
      n("C4", 150),
      n("C4", 700),
    ],
  },
  {
    activeColor: "#756b58",
    id: "farewell",
    mood: "长亭外的告别",
    particleColors: ["#c8b37a", "#7da6a1", "#a98965", "#d6c7a4", "#66838a"],
    playHint: "播放送别",
    title: "送别",
    melody: [
      n("G4", 360),
      n("E4", 360),
      n("G4", 360),
      n("C5", 620),
      n("A4", 360),
      n("C5", 360),
      n("G4", 720),
      n("E4", 360),
      n("G4", 360),
      n("A4", 360),
      n("G4", 360),
      n("E4", 360),
      n("D4", 720),
      n("G4", 360),
      n("E4", 360),
      n("G4", 360),
      n("C5", 620),
      n("B4", 360),
      n("A4", 360),
      n("C5", 720),
      n("A4", 360),
      n("C5", 360),
      n("B4", 360),
      n("A4", 360),
      n("G4", 360),
      n("E4", 360),
      n("D4", 720),
      n("C4", 820),
    ],
  },
  {
    activeColor: "#d6a53c",
    id: "bumblebee",
    mood: "一口气冲到毕业",
    particleColors: ["#f3c44f", "#2b241c", "#f7df8a", "#d86f3f", "#ffffff"],
    playHint: "播放野蜂飞舞",
    title: "野蜂飞舞",
    melody: [
      n("C5", 110),
      n("B4", 110),
      n("A#4", 110),
      n("A4", 110),
      n("G#4", 110),
      n("G4", 110),
      n("F#4", 110),
      n("F4", 110),
      n("E4", 110),
      n("F4", 110),
      n("F#4", 110),
      n("G4", 110),
      n("G#4", 110),
      n("A4", 110),
      n("A#4", 110),
      n("B4", 110),
      n("C5", 110),
      n("B4", 110),
      n("A#4", 110),
      n("A4", 110),
      n("G#4", 110),
      n("G4", 110),
      n("F#4", 110),
      n("F4", 110),
      n("E4", 110),
      n("D#4", 110),
      n("E4", 110),
      n("F4", 110),
      n("F#4", 110),
      n("G4", 110),
      n("C5", 260),
    ],
  },
];

export function getPianoSong(songId?: string) {
  return pianoSongs.find((song) => song.id === songId);
}

export function isPianoSongId(songId: string): songId is PianoSongId {
  return pianoSongs.some((song) => song.id === songId);
}

export function updatePianoSongForPage(
  page: Page,
  songId: PianoSongId,
  updatedAt = new Date().toISOString()
): Page {
  const previousSong = getPianoSong(page.mechanism.settings?.songId);
  const nextSong = requirePianoSong(songId);
  const nextContent = { ...page.mechanism.content };

  if (shouldSyncDefaultSlot(nextContent.songTitle, previousSong?.title, "title")) {
    nextContent.songTitle = createDefaultTextSlot(nextSong.title);
  }

  if (
    shouldSyncDefaultSlot(nextContent.playHint, previousSong?.playHint, "playHint")
  ) {
    nextContent.playHint = createDefaultTextSlot(nextSong.playHint);
  }

  return {
    ...page,
    mechanism: {
      ...page.mechanism,
      settings: {
        ...(page.mechanism.settings ?? {}),
        songId: nextSong.id,
      },
      content: nextContent,
    },
    updatedAt,
  };
}

export function createPianoPlaybackSteps(
  melody: MelodyStep[]
): PianoPlaybackStep[] {
  const baseSteps = melody.map((step, scoreIndex) => ({
    delayBefore: 0,
    scoreIndex,
    step,
  }));

  if (melody.length === 0) {
    return baseSteps;
  }

  const repriseStepCount = Math.min(
    pianoPlaybackRepriseMaxStepCount,
    Math.max(4, Math.ceil(melody.length / 3))
  );
  const repriseStartIndex = Math.max(0, melody.length - repriseStepCount);
  const repriseSteps = melody.slice(repriseStartIndex).map((step, index) => ({
    delayBefore: index === 0 ? pianoPlaybackRepriseDelay : 0,
    scoreIndex: melody.length + index,
    step,
  }));

  return [...baseSteps, ...repriseSteps];
}

function n(noteId: PianoNoteId, duration: number, label = noteLabels[noteId]) {
  return { duration, label, noteId };
}

function createDefaultTextSlot(value: string): SlotValue {
  return {
    type: "text",
    field: {
      confirmedByUser: false,
      origin: "ai",
      value,
    },
  };
}

function requirePianoSong(songId: PianoSongId) {
  const song = getPianoSong(songId);

  if (!song) {
    throw new Error(`Unknown piano song: ${songId}`);
  }

  return song;
}

function shouldSyncDefaultSlot(
  slot: SlotValue | undefined,
  previousDefault: string | undefined,
  kind: "playHint" | "title"
) {
  if (!slot) {
    return true;
  }

  if (slot.type !== "text" || slot.field.confirmedByUser) {
    return false;
  }

  const currentValue = slot.field.value.trim();
  const knownDefaults =
    kind === "title"
      ? pianoSongs.map((song) => song.title)
      : pianoSongs.map((song) => song.playHint);

  return (
    currentValue.length === 0 ||
    (previousDefault ? currentValue === previousDefault : false) ||
    knownDefaults.includes(currentValue)
  );
}
