import { describe, expect, it } from "vitest";
import {
  createPianoPlaybackSteps,
  getPianoSong,
  isPianoSongId,
  pianoSongs,
  updatePianoSongForPage,
} from "../src/renderer/components/mechanisms/presets/piano-songs";
import type { Page } from "../src/shared/types";

describe("piano song helpers", () => {
  it("does not invent a song for pages without song settings", () => {
    expect(getPianoSong(undefined)).toBeUndefined();
    expect(getPianoSong("unknown")).toBeUndefined();
  });

  it("updates the selected song and syncs default text slots", () => {
    const nextPage = updatePianoSongForPage(
      createPianoPage(),
      "birthday",
      "2026-05-17T00:00:01.000Z"
    );

    expect(nextPage.updatedAt).toBe("2026-05-17T00:00:01.000Z");
    expect(nextPage.mechanism.settings).toEqual({ songId: "birthday" });
    expect(nextPage.mechanism.content.songTitle).toMatchObject({
      type: "text",
      field: {
        confirmedByUser: false,
        origin: "ai",
        value: "生日快乐",
      },
    });
    expect(nextPage.mechanism.content.playHint).toMatchObject({
      type: "text",
      field: {
        confirmedByUser: false,
        origin: "ai",
        value: "播放生日快乐",
      },
    });
  });

  it("supports flight of the bumblebee as a selectable piano song", () => {
    expect(isPianoSongId("bumblebee")).toBe(true);
    expect(getPianoSong("bumblebee")).toMatchObject({
      id: "bumblebee",
      playHint: "播放野蜂飞舞",
      title: "野蜂飞舞",
    });

    const nextPage = updatePianoSongForPage(
      createPianoPage(),
      "bumblebee",
      "2026-05-17T00:00:01.000Z"
    );

    expect(nextPage.mechanism.settings).toEqual({ songId: "bumblebee" });
    expect(nextPage.mechanism.content.songTitle).toMatchObject({
      field: { value: "野蜂飞舞" },
    });
    expect(nextPage.mechanism.content.playHint).toMatchObject({
      field: { value: "播放野蜂飞舞" },
    });
  });

  it("supports romantic piano songs as selectable options", () => {
    expect(isPianoSongId("canon-in-d")).toBe(true);
    expect(getPianoSong("canon-in-d")).toMatchObject({
      id: "canon-in-d",
      playHint: "播放卡农",
      title: "卡农",
    });
    expect(isPianoSongId("greensleeves")).toBe(true);
    expect(getPianoSong("greensleeves")).toMatchObject({
      id: "greensleeves",
      playHint: "播放绿袖子",
      title: "绿袖子",
    });

    const nextPage = updatePianoSongForPage(
      createPianoPage(),
      "canon-in-d",
      "2026-05-17T00:00:01.000Z"
    );

    expect(nextPage.mechanism.settings).toEqual({ songId: "canon-in-d" });
    expect(nextPage.mechanism.content.songTitle).toMatchObject({
      field: { value: "卡农" },
    });
    expect(nextPage.mechanism.content.playHint).toMatchObject({
      field: { value: "播放卡农" },
    });
  });

  it("keeps every piano song within the three-row score preview", () => {
    expect(
      pianoSongs.every(
        (song) => createPianoPlaybackSteps(song.melody).length <= 48
      )
    ).toBe(true);
  });

  it("extends playback by reprising the ending without slowing notes down", () => {
    const song = getPianoSong("greensleeves");

    expect(song).toBeDefined();

    const playbackSteps = createPianoPlaybackSteps(song?.melody ?? []);
    const baseDuration = song?.melody.reduce(
      (total, step) => total + step.duration,
      0
    );
    const playbackDuration = playbackSteps.reduce(
      (total, playbackStep) =>
        total + playbackStep.delayBefore + playbackStep.step.duration,
      0
    );

    expect(playbackSteps.length).toBeGreaterThan(song?.melody.length ?? 0);
    expect(playbackSteps[0]?.step.duration).toBe(song?.melody[0]?.duration);
    expect(playbackDuration).toBeGreaterThan(baseDuration ?? 0);
    expect(playbackSteps[playbackSteps.length - 1]?.scoreIndex).toBe(
      playbackSteps.length - 1
    );
  });

  it("keeps user-confirmed piano labels when changing songs", () => {
    const page = createPianoPage();
    const nextPage = updatePianoSongForPage(
      {
        ...page,
        mechanism: {
          ...page.mechanism,
          content: {
            playHint: {
              type: "text",
              field: {
                confirmedByUser: true,
                origin: "user",
                value: "按下最后一首",
              },
            },
            songTitle: {
              type: "text",
              field: {
                confirmedByUser: true,
                origin: "user",
                value: "最后一首",
              },
            },
          },
        },
      },
      "twinkle"
    );

    expect(nextPage.mechanism.settings).toEqual({ songId: "twinkle" });
    expect(nextPage.mechanism.content.songTitle).toMatchObject({
      field: { value: "最后一首" },
    });
    expect(nextPage.mechanism.content.playHint).toMatchObject({
      field: { value: "按下最后一首" },
    });
  });
});

function createPianoPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    chapter: {
      confirmedByUser: false,
      origin: "ai",
      value: "下课铃前",
    },
    createdAt: now,
    id: "page-piano",
    mechanism: {
      id: "mechanism-piano",
      templateId: "piano",
      skin: { id: "default" },
content: {
        captionText: {
          type: "text",
          field: {
            confirmedByUser: false,
            origin: "ai",
            value: "听完这首，我们就先下课。",
          },
        },
        playHint: {
          type: "text",
          field: {
            confirmedByUser: false,
            origin: "ai",
            value: "播放两只老虎",
          },
        },
        songTitle: {
          type: "text",
          field: {
            confirmedByUser: false,
            origin: "ai",
            value: "两只老虎",
          },
        },
      },
    },
    order: 10,
    story: {
      confirmedByUser: false,
      origin: "ai",
      value: "最后一首歌。",
    },
    title: {
      confirmedByUser: false,
      origin: "ai",
      value: "最后弹一遍",
    },
    updatedAt: now,
  };
}
