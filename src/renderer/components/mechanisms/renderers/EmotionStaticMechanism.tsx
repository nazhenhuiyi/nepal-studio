import { hasMechanismSlotDoodle } from "@/components/doodles/doodle-utils";
import { cn } from "@/lib/utils";
import {
  emotionStaticTextSlots,
  resolveEmotionStaticVariantId,
} from "@shared/mechanisms/emotion-static";
import type { PageTextBinding } from "@shared/types";
import { MechanismCanvasFrame } from "../canvas/MechanismCanvasFrame";
import type { MechanismRendererProps } from "../registry/mechanism-renderer-types";
import { MechanismCanvasEditLayer } from "../canvas/MechanismCanvasEditLayer";
import { PageTextLayer, type PageTextLayerNode } from "../canvas/PageTextLayer";
import {
  assetImageSource,
  fieldText,
  resolvedMechanismSlots,
  slotAsset,
  slotText,
} from "../data/mechanism-data";
import {
  defaultEmotionStaticTextExpression,
  defaultEmotionStaticTextStyle,
  defaultPageTextPlacement,
  resolvePageTextExpression,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "../canvas/page-layout";

export function EmotionStaticMechanism({
  assets,
  canvasOuterClassName,
  editController,
  page,
  paperPreset,
}: MechanismRendererProps) {
  const variantId = resolveEmotionStaticVariantId(page.mechanism.settings);
  const textNodes = createEmotionStaticTextNodes(page);
  const slots = resolvedMechanismSlots(page.mechanism);
  const featureAsset = slotAsset(assets, slots, "featureAsset");

  return (
    <MechanismCanvasFrame
      page={page}
      className="bg-[#fbf7ee]"
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      data-emotion-static-variant={variantId}
    >
      <StaticPaperBase variantId={variantId} />
      {variantId === "material-note" ? (
        <MaterialFeatureCard asset={featureAsset} />
      ) : null}
      <PageTextLayer layerName="emotion-static" nodes={textNodes} />
      <MechanismCanvasEditLayer
        editController={editController}
        page={page}
        showEmptyTextHandles
        textNodes={textNodes}
      />
    </MechanismCanvasFrame>
  );
}

function StaticPaperBase({ variantId }: { variantId: string }) {
  return (
    <>
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,253,0.86),rgba(245,235,216,0.38))]"
        data-emotion-static-layer="paper"
      />
      <div
        aria-hidden="true"
        className="absolute inset-[70px] rounded-[4px] border border-[#d7b985]/72 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.45)]"
        data-emotion-static-layer="frame"
      />
      <div
        aria-hidden="true"
        className="absolute left-[126px] top-[190px] h-[1px] w-[468px] bg-[#d8c4a3]/70"
      />
      <div
        aria-hidden="true"
        className="absolute left-[126px] top-[348px] h-[1px] w-[468px] bg-[#d8c4a3]/62"
      />
      {variantId === "letter" ? <LetterLines /> : null}
      {variantId === "quote" ? <QuoteMarks /> : null}
      {variantId === "material-note" ? <MaterialNoteGuides /> : null}
      <SharedCornerMarks />
    </>
  );
}

function LetterLines() {
  return (
    <div
      aria-hidden="true"
      className="absolute left-[124px] top-[432px] grid w-[472px] gap-[58px]"
      data-emotion-static-layer="letter-lines"
    >
      {Array.from({ length: 4 }, (_, index) => (
        <span
          className="block h-[1px] bg-[#d8c4a3]/62"
          key={index}
        />
      ))}
    </div>
  );
}

function QuoteMarks() {
  return (
    <>
      <span
        aria-hidden="true"
        className="absolute left-[136px] top-[242px] text-[88px] leading-none text-[#e7cf9c]/42"
      >
        “
      </span>
      <span
        aria-hidden="true"
        className="absolute bottom-[230px] right-[136px] text-[88px] leading-none text-[#e7cf9c]/42"
      >
        ”
      </span>
      <div
        aria-hidden="true"
        className="absolute left-[222px] top-[684px] h-[1px] w-[276px] bg-[#d8c4a3]/60"
      />
    </>
  );
}

function MaterialNoteGuides() {
  return (
    <>
      <span
        aria-hidden="true"
        className="absolute left-[118px] top-[704px] h-[18px] w-[84px] rotate-[-4deg] rounded-[2px] bg-[#e9cf8b]/28 shadow-[0_1px_2px_rgba(82,58,30,0.08)]"
      />
      <span
        aria-hidden="true"
        className="absolute right-[128px] top-[590px] h-[18px] w-[86px] rotate-[6deg] rounded-[2px] bg-[#9fc7d9]/22 shadow-[0_1px_2px_rgba(82,58,30,0.08)]"
      />
    </>
  );
}

function SharedCornerMarks() {
  return (
    <>
      <span
        aria-hidden="true"
        className="absolute left-[134px] top-[226px] h-[34px] w-[34px] rotate-45 border border-[#79a983]/70"
      />
      <span
        aria-hidden="true"
        className="absolute right-[134px] top-[226px] h-[34px] w-[34px] rotate-45 border border-[#d9899c]/70"
      />
      <span
        aria-hidden="true"
        className="absolute bottom-[114px] left-[132px] h-[28px] w-[68px] rounded-[50%] border-t-[5px] border-[#85b980]/70"
      />
    </>
  );
}

function MaterialFeatureCard({
  asset,
}: {
  asset: ReturnType<typeof slotAsset>;
}) {
  const source = assetImageSource(asset);
  const title = fieldText(asset?.title) || "素材卡片";
  const detail =
    fieldText(asset?.description) ||
    fieldText(asset?.text) ||
    fieldText(asset?.dateHint) ||
    (asset ? "已选素材" : "");

  return (
    <div
      aria-hidden="true"
      className={cn(
        "absolute left-[430px] top-[612px] z-[43] h-[172px] w-[155px] rotate-[-3deg] overflow-hidden rounded-[5px]",
        "border border-[#d4b985]/58 bg-[#fffaf0] p-[10px] shadow-[0_12px_18px_rgba(91,66,36,0.13),inset_0_0_0_5px_rgba(255,255,255,0.35)]"
      )}
      data-emotion-static-layer="feature-card"
    >
      <div className="relative size-full overflow-hidden rounded-[3px] bg-[#efe5d2]">
        {source ? (
          <img
            alt={title}
            className="size-full object-cover sepia-[0.08] saturate-[0.9]"
            draggable={false}
            src={source}
          />
        ) : asset ? (
          <div className="grid size-full content-center gap-2 px-3 py-4 text-center">
            <p className="m-0 line-clamp-2 text-[0.94rem] font-bold leading-[1.28] text-[#4a3324]">
              {title}
            </p>
            {detail ? (
              <p className="m-0 line-clamp-4 text-[0.72rem] font-semibold leading-[1.42] text-[#7a624b]">
                {detail}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="grid size-full place-items-center">
            <span className="h-[48px] w-[72px] rotate-[-5deg] rounded-[4px] border border-dashed border-[#b99b68]/58 bg-[#fbf4e7]" />
          </div>
        )}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.18),rgba(122,87,46,0.1))]"
        />
      </div>
    </div>
  );
}

function createEmotionStaticTextNodes(
  page: MechanismRendererProps["page"]
): PageTextLayerNode[] {
  const slots = resolvedMechanismSlots(page.mechanism);

  return emotionStaticTextSlots.map((slot) => {
    const binding: PageTextBinding = {
      type: "mechanismSlot",
      slotId: slot.id,
    };

    return {
      binding,
      hidden: hasMechanismSlotDoodle(page, slot.id),
      label: slot.label,
      placement: resolvePageTextPlacement(
        page,
        binding,
        defaultPageTextPlacement(page, binding)
      ),
      style: resolvePageTextStyle(
        page,
        binding,
        defaultEmotionStaticTextStyle(page, binding)
      ),
      expression: resolvePageTextExpression(
        page,
        binding,
        defaultEmotionStaticTextExpression(page, binding)
      ),
      text: slotText(slots, slot.id),
      variant: slot.textLayerVariant,
    };
  });
}
