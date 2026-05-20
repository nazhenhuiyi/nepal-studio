import { describe, expect, it } from "vitest";
import {
  getPianoSong,
  isPianoSongId,
  pianoSongs,
  updatePianoSongForPage,
} from "../src/renderer/components/mechanisms/piano-songs";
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
    expect(nextPage.mechanism.slots.songTitle).toMatchObject({
      type: "text",
      field: {
        confirmedByUser: false,
        origin: "ai",
        value: "生日快乐",
      },
    });
    expect(nextPage.mechanism.slots.playHint).toMatchObject({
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
    expect(nextPage.mechanism.slots.songTitle).toMatchObject({
      field: { value: "野蜂飞舞" },
    });
    expect(nextPage.mechanism.slots.playHint).toMatchObject({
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
    expect(nextPage.mechanism.slots.songTitle).toMatchObject({
      field: { value: "卡农" },
    });
    expect(nextPage.mechanism.slots.playHint).toMatchObject({
      field: { value: "播放卡农" },
    });
  });

  it("keeps every piano song within the two-row score preview", () => {
    expect(pianoSongs.every((song) => song.melody.length <= 32)).toBe(true);
  });

  it("keeps user-confirmed piano labels when changing songs", () => {
    const page = createPianoPage();
    const nextPage = updatePianoSongForPage(
      {
        ...page,
        mechanism: {
          ...page.mechanism,
          slots: {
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
    expect(nextPage.mechanism.slots.songTitle).toMatchObject({
      field: { value: "最后一首" },
    });
    expect(nextPage.mechanism.slots.playHint).toMatchObject({
      field: { value: "按下最后一首" },
    });
  });
});

function createPianoPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    assetIds: [],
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
      slots: {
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
