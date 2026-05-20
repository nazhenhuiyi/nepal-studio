import { describe, expect, it } from "vitest";
import {
  getPianoSong,
  isPianoSongId,
  updatePianoSongForPage,
} from "../src/renderer/components/mechanisms/piano-songs";
import type { Page } from "../src/shared/types";

describe("piano song helpers", () => {
  it("falls back to two tigers for legacy piano pages", () => {
    expect(getPianoSong(undefined)).toMatchObject({
      id: "two-tigers",
      playHint: "播放两只老虎",
      title: "两只老虎",
    });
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
