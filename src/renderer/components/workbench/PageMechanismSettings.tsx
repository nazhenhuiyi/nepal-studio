import { Check } from "lucide-react";
import {
  getMechanismMaterialPreset,
  resolveMechanismMaterialPresetId,
} from "@/components/mechanisms/materials/mechanism-materials";
import { getAccordionSkinConfig } from "@/components/mechanisms/presets/accordion-skins";
import { updateEmotionStaticVariantForPage } from "@/components/mechanisms/canvas/page-layout";
import {
  getPianoSong,
  pianoSongs,
  updatePianoSongForPage,
} from "@/components/mechanisms/presets/piano-songs";
import { setMechanismSkin } from "@shared/mechanisms/asset-slots";
import {
  emotionStaticVariants,
  getEmotionStaticVariant,
  resolveEmotionStaticVariantId,
} from "@shared/mechanisms/emotion-static";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type { Page } from "@shared/types";

export function PageMechanismSettings({
  onPageChange,
  page,
}: {
  onPageChange: (page: Page) => void;
  page: Page;
}) {
  if (page.mechanism.templateId === "emotion-static") {
    const selectedVariantId = resolveEmotionStaticVariantId(page.mechanism.settings);
    const selectedVariant = getEmotionStaticVariant(selectedVariantId);

    return (
      <section className="flex h-full min-h-0 flex-col bg-card">
        <header className="grid gap-1 border-b border-border px-5 py-4 pr-14">
          <p className="m-0 text-xs font-medium text-muted-foreground">
            情绪静态页
          </p>
          <h4 className="m-0 text-base font-semibold tracking-normal">
            {selectedVariant.label}
          </h4>
        </header>
        <div className="grid gap-2 overflow-y-auto px-5 py-4">
          {emotionStaticVariants.map((variant) => {
            const isSelected = variant.id === selectedVariantId;

            return (
              <button
                key={variant.id}
                aria-pressed={isSelected}
                className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-md border px-3 py-3 text-left transition-colors ${
                  isSelected
                    ? "border-primary/35 bg-primary/5"
                    : "border-border bg-background/75 hover:bg-muted/40"
                }`}
                type="button"
                onClick={() => {
                  if (isSelected) {
                    return;
                  }

                  onPageChange(
                    updateEmotionStaticVariantForPage(
                      page,
                      variant.id,
                      new Date().toISOString()
                    )
                  );
                }}
              >
                <span
                  aria-hidden="true"
                  className="size-8 rounded border border-border shadow-sm"
                  style={{ backgroundColor: variant.swatch }}
                />
                <span className="grid min-w-0 gap-0.5">
                  <span className="text-sm font-medium text-foreground">
                    {variant.label}
                  </span>
                  <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                    {variant.description}
                  </span>
                </span>
                {isSelected ? (
                  <Check className="size-4 text-primary" aria-hidden="true" />
                ) : (
                  <span className="size-4" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  if (page.mechanism.templateId !== "piano") {
    return <GenericMechanismSkinSettings onPageChange={onPageChange} page={page} />;
  }

  const selectedSong = getPianoSong(page.mechanism.settings?.songId);

  return (
    <section className="flex h-full min-h-0 flex-col bg-card">
      <header className="grid gap-1 border-b border-border px-5 py-4 pr-14">
        <p className="m-0 text-xs font-medium text-muted-foreground">钢琴机关</p>
        <h4 className="m-0 text-base font-semibold tracking-normal">
          {selectedSong?.title ?? "选择曲目"}
        </h4>
      </header>
      <div className="grid gap-2 overflow-y-auto px-5 py-4">
        {pianoSongs.map((song) => {
          const isSelected = song.id === selectedSong?.id;

          return (
            <button
              key={song.id}
              aria-pressed={isSelected}
              className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-md border px-3 py-3 text-left transition-colors ${
                isSelected
                  ? "border-primary/35 bg-primary/5"
                  : "border-border bg-background/75 hover:bg-muted/40"
              }`}
              type="button"
              onClick={() => {
                if (!isSelected) {
                  onPageChange(updatePianoSongForPage(page, song.id));
                }
              }}
            >
              <span
                aria-hidden="true"
                className="size-8 rounded-full border border-border shadow-sm"
                style={{ backgroundColor: song.activeColor }}
              />
              <span className="grid min-w-0 gap-0.5">
                <span className="text-sm font-medium text-foreground">
                  {song.title}
                </span>
                <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                  {song.mood}
                </span>
              </span>
              {isSelected ? (
                <Check className="size-4 text-primary" aria-hidden="true" />
              ) : (
                <span className="size-4" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function GenericMechanismSkinSettings({
  onPageChange,
  page,
}: {
  onPageChange: (page: Page) => void;
  page: Page;
}) {
  const template = getMechanismTemplate(page.mechanism.templateId);
  const skins = template?.skins ?? [];

  if (skins.length <= 1) {
    return (
      <section className="grid h-full place-items-center bg-card p-8 text-center text-xs text-muted-foreground">
        这一页没有额外机关设置。
      </section>
    );
  }

  const selectedSkinId = page.mechanism.skin.id;

  return (
    <section className="flex h-full min-h-0 flex-col bg-card">
      <header className="grid gap-1 border-b border-border px-5 py-4 pr-14">
        <p className="m-0 text-xs font-medium text-muted-foreground">
          {template?.name ?? "机关皮肤"}
        </p>
        <h4 className="m-0 text-base font-semibold tracking-normal">
          选择皮肤
        </h4>
      </header>
      <div className="grid gap-2 overflow-y-auto px-5 py-4">
        {skins.map((skin) => {
          const isSelected = skin.id === selectedSkinId;
          const swatch =
            page.mechanism.templateId === "accordion"
              ? getAccordionSkinConfig(skin.id).swatch
              : page.mechanism.templateId === "pull-tab"
                ? getMechanismMaterialPreset(
                    resolveMechanismMaterialPresetId(skin.id)
                  ).swatch
              : "#d8c49f";

          return (
            <button
              key={skin.id}
              aria-pressed={isSelected}
              className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-md border px-3 py-3 text-left transition-colors ${
                isSelected
                  ? "border-primary/35 bg-primary/5"
                  : "border-border bg-background/75 hover:bg-muted/40"
              }`}
              type="button"
              onClick={() => {
                if (!isSelected) {
                  onPageChange(
                    setMechanismSkin(page, skin.id, new Date().toISOString())
                  );
                }
              }}
            >
              <span
                aria-hidden="true"
                className="size-8 rounded border border-border shadow-sm"
                style={{ backgroundColor: swatch }}
              />
              <span className="grid min-w-0 gap-0.5">
                <span className="text-sm font-medium text-foreground">
                  {skin.name}
                </span>
                <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                  {skin.id}
                </span>
              </span>
              {isSelected ? (
                <Check className="size-4 text-primary" aria-hidden="true" />
              ) : (
                <span className="size-4" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
