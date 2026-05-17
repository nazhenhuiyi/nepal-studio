import type { ComponentType } from "react";
import { Badge } from "@/components/ui/badge";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type { Asset, MechanismTemplateId, Page } from "@shared/types";
import { MechanismCanvasFrame } from "./MechanismCanvasFrame";
import { LightRevealMechanism } from "./LightRevealMechanism";
import { hasPageFieldDoodle } from "@/components/doodles/doodle-utils";
import { fieldText, findAsset } from "./mechanism-data";

export type MechanismRendererProps = {
  assets: Asset[];
  canvasOuterClassName?: string;
  page: Page;
};

type MechanismPreviewProps = MechanismRendererProps;

const mechanismRenderers: Partial<
  Record<MechanismTemplateId, ComponentType<MechanismRendererProps>>
> = {
  "light-reveal": LightRevealMechanism,
};

export function MechanismPreview({
  assets,
  canvasOuterClassName,
  page,
}: MechanismPreviewProps) {
  const Renderer = mechanismRenderers[page.mechanism.templateId];

  if (Renderer) {
    return (
      <Renderer
        assets={assets}
        canvasOuterClassName={canvasOuterClassName}
        page={page}
      />
    );
  }

  return (
    <GenericMechanismPreview
      assets={assets}
      canvasOuterClassName={canvasOuterClassName}
      page={page}
    />
  );
}

function GenericMechanismPreview({
  assets,
  canvasOuterClassName,
  page,
}: MechanismRendererProps) {
  const template = getMechanismTemplate(page.mechanism.templateId);
  const title = fieldText(page.title) || "未命名页面";
  const caption = fieldText(page.caption);
  const hiddenNote = fieldText(page.hiddenNote);
  const boundAssets = page.assetIds
    .map((assetId) => findAsset(assets, assetId))
    .filter((asset): asset is Asset => Boolean(asset));

  const hasTitleDoodle = hasPageFieldDoodle(page, "title");
  const hasCaptionDoodle = hasPageFieldDoodle(page, "caption");
  const hasHiddenNoteDoodle = hasPageFieldDoodle(page, "hiddenNote");
  const bodyText = caption || hiddenNote || "这个机关还没有专属画布渲染器。";
  const bodyField = caption ? "caption" : hiddenNote ? "hiddenNote" : null;
  const hasBodyDoodle =
    bodyField === "caption"
      ? hasCaptionDoodle
      : bodyField === "hiddenNote"
        ? hasHiddenNoteDoodle
        : false;

  return (
    <MechanismCanvasFrame
      doodles={page.doodles}
      outerClassName={canvasOuterClassName}
    >
      <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.72),rgba(245,238,221,0.86)),repeating-linear-gradient(0deg,rgba(23,23,23,0.035)_0_1px,transparent_1px_18px)]" />
      <div className="relative z-10 grid size-full place-items-center p-8">
        <div className="grid w-full max-w-[560px] gap-5 text-center">
          <div className="flex justify-center">
            <Badge variant="secondary">
              {template?.name ?? page.mechanism.templateId}
            </Badge>
          </div>
          <div className="grid gap-2">
            <p className="m-0 text-xs font-medium text-muted-foreground">
              画布预览占位
            </p>
            <h3
              className={`m-0 text-2xl font-semibold tracking-normal text-foreground ${
                hasTitleDoodle ? "opacity-0" : ""
              }`}
            >
              {title}
            </h3>
            <p
              className={`m-0 text-sm leading-6 text-muted-foreground ${
                hasBodyDoodle ? "opacity-0" : ""
              }`}
            >
              {bodyText}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-left">
            {(boundAssets.length > 0 ? boundAssets.slice(0, 3) : [null, null, null]).map(
              (asset, index) => (
                <div
                  key={asset?.id ?? `empty-${index}`}
                  className="min-h-24 rounded-md border border-border/80 bg-card/[0.78] p-3 shadow-sm"
                >
                  <p className="m-0 truncate text-xs font-medium text-foreground">
                    {asset ? fieldText(asset.title) || asset.id : "待绑定素材"}
                  </p>
                  <p className="m-0 mt-1 line-clamp-3 text-[0.6875rem] leading-4 text-muted-foreground">
                    {asset
                      ? fieldText(asset.description) || fieldText(asset.text) || asset.type
                      : "后续接入专属机关后，会用同一份页面数据驱动画布。"}
                  </p>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </MechanismCanvasFrame>
  );
}
