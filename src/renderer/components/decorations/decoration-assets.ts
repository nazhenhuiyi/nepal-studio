import postmark01 from "@/assets/decorations/postmarks/postmark-01.png";
import postmark02 from "@/assets/decorations/postmarks/postmark-02.png";
import postmark03 from "@/assets/decorations/postmarks/postmark-03.png";
import postmark04 from "@/assets/decorations/postmarks/postmark-04.png";
import postmark05 from "@/assets/decorations/postmarks/postmark-05.png";
import postmark06 from "@/assets/decorations/postmarks/postmark-06.png";
import postageStamp01 from "@/assets/decorations/postage-stamps/postage-stamp-01.png";
import postageStamp02 from "@/assets/decorations/postage-stamps/postage-stamp-02.png";
import postageStamp03 from "@/assets/decorations/postage-stamps/postage-stamp-03.png";
import postageStamp04 from "@/assets/decorations/postage-stamps/postage-stamp-04.png";
import postageStamp05 from "@/assets/decorations/postage-stamps/postage-stamp-05.png";
import postageStamp06 from "@/assets/decorations/postage-stamps/postage-stamp-06.png";
import postageStamp07 from "@/assets/decorations/postage-stamps/postage-stamp-07.png";
import postageStamp08 from "@/assets/decorations/postage-stamps/postage-stamp-08.png";
import sticker01 from "@/assets/decorations/stickers/sticker-01.png";
import sticker02 from "@/assets/decorations/stickers/sticker-02.png";
import sticker03 from "@/assets/decorations/stickers/sticker-03.png";
import sticker04 from "@/assets/decorations/stickers/sticker-04.png";
import sticker05 from "@/assets/decorations/stickers/sticker-05.png";
import sticker06 from "@/assets/decorations/stickers/sticker-06.png";
import sticker07 from "@/assets/decorations/stickers/sticker-07.png";
import sticker08 from "@/assets/decorations/stickers/sticker-08.png";
import sticker09 from "@/assets/decorations/stickers/sticker-09.png";
import sticker10 from "@/assets/decorations/stickers/sticker-10.png";
import sticker11 from "@/assets/decorations/stickers/sticker-11.png";
import sticker12 from "@/assets/decorations/stickers/sticker-12.png";
import tapeMask01 from "@/assets/decorations/tape-masks/tape-mask-01.png";
import tapeMask02 from "@/assets/decorations/tape-masks/tape-mask-02.png";
import tapeMask03 from "@/assets/decorations/tape-masks/tape-mask-03.png";
import tapeMask04 from "@/assets/decorations/tape-masks/tape-mask-04.png";
import tapeMask05 from "@/assets/decorations/tape-masks/tape-mask-05.png";
import tapeMask06 from "@/assets/decorations/tape-masks/tape-mask-06.png";
import tapeMask07 from "@/assets/decorations/tape-masks/tape-mask-07.png";
import tapeMask08 from "@/assets/decorations/tape-masks/tape-mask-08.png";
import tapeMask09 from "@/assets/decorations/tape-masks/tape-mask-09.png";
import tapeMask10 from "@/assets/decorations/tape-masks/tape-mask-10.png";
import tapeMask11 from "@/assets/decorations/tape-masks/tape-mask-11.png";
import tapeMask12 from "@/assets/decorations/tape-masks/tape-mask-12.png";
import tapePattern01 from "@/assets/decorations/tape-patterns/tape-pattern-01.png";
import tapePattern02 from "@/assets/decorations/tape-patterns/tape-pattern-02.png";
import tapePattern03 from "@/assets/decorations/tape-patterns/tape-pattern-03.png";
import tapePattern04 from "@/assets/decorations/tape-patterns/tape-pattern-04.png";
import tapePattern05 from "@/assets/decorations/tape-patterns/tape-pattern-05.png";
import tapePattern06 from "@/assets/decorations/tape-patterns/tape-pattern-06.png";
import tapePattern07 from "@/assets/decorations/tape-patterns/tape-pattern-07.png";
import tapePattern08 from "@/assets/decorations/tape-patterns/tape-pattern-08.png";
import type { PageDecorationKind } from "@shared/types";

export type DecorationAsset = {
  defaultHeight: number;
  defaultWidth: number;
  id: string;
  kind: Exclude<PageDecorationKind, "tape">;
  source: string;
  title: string;
};

export type TapePatternAsset = {
  defaultHeight: number;
  defaultWidth: number;
  id: string;
  kind: "tape";
  source: string;
  title: string;
};

export type TapeMaskAsset = {
  id: string;
  source: string;
  title: string;
};

export const postmarkAssets: DecorationAsset[] = [
  asset("postmark-01", "postmark", "蓝色航空邮戳", postmark01, 128, 128),
  asset("postmark-02", "postmark", "红棕旧城邮戳", postmark02, 128, 128),
  asset("postmark-03", "postmark", "绿色纪念邮戳", postmark03, 128, 128),
  asset("postmark-04", "postmark", "紫色私藏邮戳", postmark04, 128, 128),
  asset("postmark-05", "postmark", "暖棕手作邮戳", postmark05, 128, 128),
  asset("postmark-06", "postmark", "灰蓝归档邮戳", postmark06, 128, 128),
];

export const postageStampAssets: DecorationAsset[] = [
  asset("postage-stamp-01", "postage-stamp", "金色星星邮票", postageStamp01, 116, 144),
  asset("postage-stamp-02", "postage-stamp", "粉色爱心邮票", postageStamp02, 116, 144),
  asset("postage-stamp-03", "postage-stamp", "绿色彩虹邮票", postageStamp03, 116, 144),
  asset("postage-stamp-04", "postage-stamp", "橙色花朵邮票", postageStamp04, 116, 144),
  asset("postage-stamp-05", "postage-stamp", "蓝色星星邮票", postageStamp05, 116, 144),
  asset("postage-stamp-06", "postage-stamp", "紫粉爱心邮票", postageStamp06, 116, 144),
  asset("postage-stamp-07", "postage-stamp", "草绿彩虹邮票", postageStamp07, 116, 144),
  asset("postage-stamp-08", "postage-stamp", "复古花朵邮票", postageStamp08, 116, 144),
];

export const stickerAssets: DecorationAsset[] = [
  asset("sticker-01", "sticker", "粉色爱心贴纸", sticker01, 96, 96),
  asset("sticker-02", "sticker", "黄色星星贴纸", sticker02, 96, 96),
  asset("sticker-03", "sticker", "蓝色云朵贴纸", sticker03, 96, 96),
  asset("sticker-04", "sticker", "绿色叶子贴纸", sticker04, 96, 96),
  asset("sticker-05", "sticker", "橙色太阳贴纸", sticker05, 96, 96),
  asset("sticker-06", "sticker", "紫色闪光贴纸", sticker06, 96, 96),
  asset("sticker-07", "sticker", "微笑圆脸贴纸", sticker07, 96, 96),
  asset("sticker-08", "sticker", "小花贴纸", sticker08, 96, 96),
  asset("sticker-09", "sticker", "月亮贴纸", sticker09, 96, 96),
  asset("sticker-10", "sticker", "蓝色箭头贴纸", sticker10, 104, 104),
  asset("sticker-11", "sticker", "气泡贴纸", sticker11, 108, 108),
  asset("sticker-12", "sticker", "标签贴纸", sticker12, 104, 104),
];

export const tapePatternAssets: TapePatternAsset[] = [
  tapePattern("tape-pattern-01", "粉色圆点胶带", tapePattern01),
  tapePattern("tape-pattern-02", "蓝色方格胶带", tapePattern02),
  tapePattern("tape-pattern-03", "黄色斜纹胶带", tapePattern03),
  tapePattern("tape-pattern-04", "绿色叶子胶带", tapePattern04),
  tapePattern("tape-pattern-05", "紫色星星胶带", tapePattern05),
  tapePattern("tape-pattern-06", "橙色短线胶带", tapePattern06),
  tapePattern("tape-pattern-07", "青色波浪胶带", tapePattern07),
  tapePattern("tape-pattern-08", "牛皮纸纹胶带", tapePattern08),
];

export const tapeMaskAssets: TapeMaskAsset[] = [
  { id: "tape-mask-01", source: tapeMask01, title: "撕边 01" },
  { id: "tape-mask-02", source: tapeMask02, title: "撕边 02" },
  { id: "tape-mask-03", source: tapeMask03, title: "撕边 03" },
  { id: "tape-mask-04", source: tapeMask04, title: "撕边 04" },
  { id: "tape-mask-05", source: tapeMask05, title: "撕边 05" },
  { id: "tape-mask-06", source: tapeMask06, title: "撕边 06" },
  { id: "tape-mask-07", source: tapeMask07, title: "撕边 07" },
  { id: "tape-mask-08", source: tapeMask08, title: "撕边 08" },
  { id: "tape-mask-09", source: tapeMask09, title: "撕边 09" },
  { id: "tape-mask-10", source: tapeMask10, title: "撕边 10" },
  { id: "tape-mask-11", source: tapeMask11, title: "撕边 11" },
  { id: "tape-mask-12", source: tapeMask12, title: "撕边 12" },
];

export const decorationAssetsByKind = {
  postmark: postmarkAssets,
  "postage-stamp": postageStampAssets,
  sticker: stickerAssets,
  tape: tapePatternAssets,
} satisfies Record<PageDecorationKind, Array<DecorationAsset | TapePatternAsset>>;

export function getDecorationAsset(
  kind: PageDecorationKind,
  decorationAssetId: string
) {
  return decorationAssetsByKind[kind].find(
    (asset) => asset.id === decorationAssetId
  );
}

export function getTapeMaskAsset(maskId: string | undefined) {
  return tapeMaskAssets.find((mask) => mask.id === maskId) ?? tapeMaskAssets[0];
}

function asset(
  id: string,
  kind: DecorationAsset["kind"],
  title: string,
  source: string,
  defaultWidth: number,
  defaultHeight: number
): DecorationAsset {
  return { defaultHeight, defaultWidth, id, kind, source, title };
}

function tapePattern(id: string, title: string, source: string): TapePatternAsset {
  return {
    defaultHeight: 46,
    defaultWidth: 240,
    id,
    kind: "tape",
    source,
    title,
  };
}
