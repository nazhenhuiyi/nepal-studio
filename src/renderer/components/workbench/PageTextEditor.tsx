import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import {
  Check,
  Circle,
  FileText,
  Highlighter,
  MessageCircle,
  RotateCcw,
  Sparkles,
  Trash2,
  Underline,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type {
  Page,
  PageTextEmphasisTreatment,
  PageTextExpression,
  PageTextFontFamily,
  PageTextStyle,
  PageTextTarget,
} from "@shared/types";
import { isEmotionStaticTextSlotId } from "@shared/mechanisms/emotion-static/content";
import { isEmotionStaticTemplateId } from "@shared/mechanisms/emotion-static/template";
import { normalizePageTextExpression } from "@shared/page-text-expression";
import { textTargetKey } from "@/components/mechanisms/canvas/page-text-layout";
import {
  normalizePageTextStyle,
  pageTextFontOptions,
  styleForPageText,
} from "@/components/mechanisms/canvas/page-text-style";
import {
  collectPageTextEditorItems,
  commitPageTextEditorDraft,
  preferredPageTextTarget,
  type PageTextEditorItem,
} from "./page-text-editor-data";

type PageTextEditorProps = {
  hideHeader?: boolean;
  hideItemSelector?: boolean;
  onPageChange?: (page: Page) => void;
  page: Page;
  preferredTarget?: PageTextTarget | null;
  slotIds?: string[];
};

type PageTextDraft = {
  expression: PageTextExpression;
  style: PageTextStyle;
  value: string;
};

const fontSizeLimits = {
  max: 96,
  min: 8,
};
const lineHeightLimits = {
  max: 2.4,
  min: 1,
};
const textColorOptions = [
  "#2f261f",
  "#2459bc",
  "#14724f",
  "#8a5527",
  "#df6246",
  "#f8e9bf",
];
const fontWeightOptions: Array<{
  label: string;
  value: PageTextStyle["fontWeight"] | "default";
}> = [
  { label: "默认", value: "default" },
  { label: "常规", value: 400 },
  { label: "中等", value: 500 },
  { label: "半粗", value: 600 },
  { label: "粗体", value: 700 },
];
const textAlignOptions: Array<{
  label: string;
  value: NonNullable<PageTextStyle["textAlign"]> | "default";
}> = [
  { label: "默认", value: "default" },
  { label: "左", value: "left" },
  { label: "中", value: "center" },
  { label: "右", value: "right" },
];
const expressionPresetOptions: Array<{
  label: string;
  value: NonNullable<PageTextExpression["preset"]> | "default";
}> = [
  { label: "跟随页面", value: "default" },
  { label: "温柔一点", value: "soft-letter" },
  { label: "更明亮", value: "birthday-bright" },
  { label: "更安静", value: "quiet-confession" },
  { label: "更淡一点", value: "farewell-muted" },
  { label: "更轻快", value: "playful-note" },
];
const emphasisTreatmentOptions: Array<{
  label: string;
  value: PageTextEmphasisTreatment;
}> = [
  { label: "荧光笔", value: "warm-marker" },
  { label: "同色加重", value: "coral-strong" },
  { label: "重点放大", value: "hero-underline" },
  { label: "手绘下划线", value: "rough-underline" },
  { label: "手绘画圈", value: "rough-circle" },
  { label: "低声一点", value: "quiet-aside" },
  { label: "轻贴纸", value: "soft-label" },
];
const defaultTextColor = "#2f261f";

export function PageTextEditor({
  hideHeader = false,
  hideItemSelector = false,
  onPageChange,
  page,
  preferredTarget,
  slotIds,
}: PageTextEditorProps) {
  const slotIdsKey = slotIds?.join("\u0000") ?? "";
  const allItems = useMemo(() => collectPageTextEditorItems(page), [page]);
  const items = useMemo(
    () =>
      slotIds?.length
        ? allItems.filter((item) =>
            item.binding.type === "mechanismSlot" ||
            item.binding.type === "mechanismCollectionField"
              ? slotIds.includes(item.binding.slotId)
              : false
          )
        : allItems,
    [allItems, slotIds, slotIdsKey]
  );
  const fallbackTarget = useMemo(() => preferredPageTextTarget(page), [page]);
  const explicitPreferredKey = preferredTarget ? textTargetKey(preferredTarget) : "";
  const fallbackKey = fallbackTarget ? textTargetKey(fallbackTarget) : "";
  const initialKey = explicitPreferredKey || fallbackKey || items[0]?.key || "";
  const [activeKey, setActiveKey] = useState(() => initialKey);
  const lastExplicitPreferredKeyRef = useRef("");
  const activeItem = items.find((item) => item.key === activeKey) ?? items[0] ?? null;
  const [draftValue, setDraftValue] = useState(() => activeItem?.value ?? "");
  const [draftStyle, setDraftStyle] = useState<PageTextStyle>(
    () => activeItem?.style ?? {}
  );
  const [draftExpression, setDraftExpression] = useState<PageTextExpression>(
    () => activeItem?.expression ?? {}
  );
  const [draftSelection, setDraftSelection] = useState({ end: 0, start: 0 });
  const draftCacheRef = useRef<Record<string, PageTextDraft>>({});
  const normalizedDraftStyle = normalizePageTextStyle(draftStyle);
  const normalizedActiveStyle = normalizePageTextStyle(activeItem?.style ?? {});
  const normalizedDraftExpression = normalizePageTextExpression(draftExpression);
  const normalizedActiveExpression = normalizePageTextExpression(
    activeItem?.expression ?? {}
  );
  const fontSizeValue = draftStyle.fontSize ?? normalizedDraftStyle.fontSize ?? 18;
  const lineHeightValue =
    draftStyle.lineHeight ?? normalizedDraftStyle.lineHeight ?? 1.35;
  const colorPickerValue = colorForColorInput(draftStyle.color) ?? defaultTextColor;
  const hasTextChanges = Boolean(activeItem && draftValue !== activeItem.value);
  const hasStyleChanges =
    JSON.stringify(normalizedDraftStyle) !== JSON.stringify(normalizedActiveStyle);
  const hasExpressionChanges =
    JSON.stringify(normalizedDraftExpression) !==
    JSON.stringify(normalizedActiveExpression);
  const hasUnsavedChanges = Boolean(
    activeItem && (hasTextChanges || hasStyleChanges || hasExpressionChanges)
  );
  const filledCount = items.filter((item) => item.value.trim()).length;
  const canEditExpression = Boolean(
    activeItem &&
      isEmotionStaticTemplateId(page.mechanism.templateId) &&
      activeItem.binding.type === "mechanismSlot" &&
      isEmotionStaticTextSlotId(activeItem.binding.slotId)
  );

  useEffect(() => {
    draftCacheRef.current = {};
  }, [page.id]);

  useEffect(() => {
    const nextKey = explicitPreferredKey || fallbackKey || items[0]?.key || "";

    setActiveKey((currentKey) =>
      items.some((item) => item.key === currentKey) ? currentKey : nextKey
    );
  }, [explicitPreferredKey, fallbackKey, items]);

  useEffect(() => {
    if (!explicitPreferredKey) {
      lastExplicitPreferredKeyRef.current = "";
      return;
    }

    if (lastExplicitPreferredKeyRef.current === explicitPreferredKey) {
      return;
    }

    lastExplicitPreferredKeyRef.current = explicitPreferredKey;

    if (activeItem) {
      cacheTextDraft(
        draftCacheRef,
        activeItem.key,
        draftValue,
        draftStyle,
        draftExpression
      );
    }

    if (items.some((item) => item.key === explicitPreferredKey)) {
      setActiveKey(explicitPreferredKey);
    }
  }, [activeItem, draftExpression, draftStyle, draftValue, explicitPreferredKey, items]);

  useEffect(() => {
    const cachedDraft = activeItem ? draftCacheRef.current[activeItem.key] : undefined;

    setDraftValue(cachedDraft?.value ?? activeItem?.value ?? "");
    setDraftStyle(cachedDraft?.style ?? activeItem?.style ?? {});
    setDraftExpression(cachedDraft?.expression ?? activeItem?.expression ?? {});
    setDraftSelection({ end: 0, start: 0 });
  }, [activeItem]);

  function selectTextItem(nextKey: string) {
    if (activeItem) {
      cacheTextDraft(
        draftCacheRef,
        activeItem.key,
        draftValue,
        draftStyle,
        draftExpression
      );
    }

    setActiveKey(nextKey);
  }

  function commitTextValue() {
    if (!activeItem || !onPageChange) {
      return;
    }

    const now = new Date().toISOString();
    const nextPage = commitPageTextEditorDraft(
      page,
      activeItem.target,
      {
        canEditExpression,
        expression: normalizedDraftExpression,
        fallbackPlacement: activeItem.placement,
        style: normalizedDraftStyle,
        value: draftValue,
      },
      now
    );

    onPageChange(nextPage);
  }

  function resetActiveDraft() {
    if (!activeItem) {
      return;
    }

    cacheTextDraft(
      draftCacheRef,
      activeItem.key,
      activeItem.value,
      activeItem.style,
      activeItem.expression
    );
    setDraftValue(activeItem.value);
    setDraftStyle(activeItem.style);
    setDraftExpression(activeItem.expression);
  }

  function updateExpressionPreset(
    preset: NonNullable<PageTextExpression["preset"]> | "default"
  ) {
    setDraftExpression((currentExpression) => ({
      ...currentExpression,
      preset: preset === "default" ? undefined : preset,
    }));
  }

  function updateEmphasisText(index: number, text: string) {
    setDraftExpression((currentExpression) => ({
      ...currentExpression,
      emphasis: (currentExpression.emphasis ?? []).map((emphasis, emphasisIndex) =>
        emphasisIndex === index ? { ...emphasis, text } : emphasis
      ),
    }));
  }

  function updateEmphasisTreatment(
    index: number,
    treatment: PageTextEmphasisTreatment
  ) {
    setDraftExpression((currentExpression) => ({
      ...currentExpression,
      emphasis: (currentExpression.emphasis ?? []).map((emphasis, emphasisIndex) =>
        emphasisIndex === index ? { ...emphasis, treatment } : emphasis
      ),
    }));
  }

  function removeEmphasis(index: number) {
    setDraftExpression((currentExpression) => ({
      ...currentExpression,
      emphasis: (currentExpression.emphasis ?? []).filter(
        (_, emphasisIndex) => emphasisIndex !== index
      ),
    }));
  }

  function addEmphasis(treatment: PageTextEmphasisTreatment, text = "") {
    const selectedPhrase = selectedDraftPhrase();
    const emphasisText = selectedPhrase?.text || text;

    setDraftExpression((currentExpression) => ({
      ...currentExpression,
      emphasis: [
        ...(currentExpression.emphasis ?? []),
        {
          ...(selectedPhrase?.occurrence && selectedPhrase.occurrence !== 1
            ? { occurrence: selectedPhrase.occurrence }
            : {}),
          text: emphasisText,
          treatment,
        },
      ],
    }));
  }

  function selectedDraftPhrase() {
    const start = Math.min(draftSelection.start, draftSelection.end);
    const end = Math.max(draftSelection.start, draftSelection.end);

    if (start === end) {
      return null;
    }

    const selectedText = draftValue.slice(start, end);
    const text = selectedText.trim();

    if (!text) {
      return null;
    }

    const phraseStart = start + selectedText.search(/\S/);

    return {
      occurrence: occurrenceAtSelection(draftValue, text, phraseStart),
      text,
    };
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      {hideHeader ? null : (
        <header className="grid gap-1 border-b border-border px-5 py-4 pr-14">
          <p className="m-0 text-xs font-medium text-muted-foreground">
            页面文字编辑
          </p>
          <div className="flex min-w-0 items-center gap-2">
            <h4 className="m-0 min-w-0 truncate text-base font-semibold tracking-normal">
              {activeItem?.label ?? "没有可编辑文字"}
            </h4>
            <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
              {filledCount}/{items.length} 已填写
            </span>
          </div>
        </header>
      )}

      {hideItemSelector ? null : (
        <div className="grid gap-3 border-b border-border px-5 py-4">
          <TextItemGroup
            activeKey={activeItem?.key ?? ""}
            group="机关文字"
            items={items}
            onSelect={selectTextItem}
          />
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
        {activeItem ? (
          <>
            <div className="grid gap-1">
              <p className="m-0 text-xs font-medium text-muted-foreground">
                {activeItem.group}
              </p>
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate text-sm font-medium text-foreground">
                  {activeItem.label}
                </span>
                <span className="rounded-sm border border-border px-1.5 py-0.5 text-[0.625rem] text-muted-foreground">
                  {activeItem.required ? "必填" : "可选"}
                </span>
              </div>
            </div>
            <Textarea
              className="min-h-[132px] max-h-[240px] resize-y bg-background text-base leading-7 md:text-sm/7"
              placeholder="在这里补充这段文字"
              rows={5}
              style={styleForPageText(normalizedDraftStyle)}
              value={draftValue}
              onChange={(event) => setDraftValue(event.target.value)}
              onSelect={(event) =>
                setDraftSelection({
                  end: event.currentTarget.selectionEnd,
                  start: event.currentTarget.selectionStart,
                })
              }
            />
            <div className="grid gap-3 rounded-md border border-border bg-muted/20 p-3">
              <div className="flex items-center justify-between gap-3">
                <p className="m-0 text-xs font-medium text-muted-foreground">
                  文字样式
                </p>
                <span className="text-xs text-muted-foreground">
                  {normalizedDraftStyle.fontSize
                    ? `${normalizedDraftStyle.fontSize} px`
                    : "默认字号"}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
                <label className="grid gap-1 text-xs text-muted-foreground">
                  字体
                  <select
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                    value={draftStyle.fontFamily ?? "default"}
                    onChange={(event) =>
                      setDraftStyle((currentStyle) => ({
                        ...currentStyle,
                        fontFamily: event.target.value as PageTextFontFamily,
                      }))
                    }
                  >
                    {pageTextFontOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  字号
                  <input
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                    max={fontSizeLimits.max}
                    min={fontSizeLimits.min}
                    type="number"
                    value={draftStyle.fontSize ?? ""}
                    placeholder="默认"
                    onChange={(event) =>
                      setDraftStyle((currentStyle) => ({
                        ...currentStyle,
                        fontSize: event.target.value
                          ? Number(event.target.value)
                          : undefined,
                      }))
                    }
                  />
                </label>
              </div>
              <Slider
                aria-label="调整字号"
                max={fontSizeLimits.max}
                min={fontSizeLimits.min}
                step={1}
                value={[fontSizeValue]}
                onValueChange={(value) =>
                  setDraftStyle((currentStyle) => ({
                    ...currentStyle,
                    fontSize: value[0],
                  }))
                }
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs text-muted-foreground">
                  颜色
                  <div className="flex min-w-0 items-center gap-2">
                    <input
                      className="h-8 w-12 rounded-md border border-input bg-background p-1"
                      type="color"
                      value={colorPickerValue}
                      onChange={(event) =>
                        setDraftStyle((currentStyle) => ({
                          ...currentStyle,
                          color: event.target.value,
                        }))
                      }
                    />
                    <input
                      className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                      placeholder="默认"
                      value={draftStyle.color ?? ""}
                      onChange={(event) =>
                        setDraftStyle((currentStyle) => ({
                          ...currentStyle,
                          color: event.target.value || undefined,
                        }))
                      }
                    />
                  </div>
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  字重
                  <select
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                    value={draftStyle.fontWeight ?? "default"}
                    onChange={(event) =>
                      setDraftStyle((currentStyle) => ({
                        ...currentStyle,
                        fontWeight:
                          event.target.value === "default"
                            ? undefined
                            : (Number(event.target.value) as PageTextStyle["fontWeight"]),
                      }))
                    }
                  >
                    {fontWeightOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {textColorOptions.map((colorOption) => (
                  <button
                    key={colorOption}
                    aria-label={`选择文字颜色 ${colorOption}`}
                    aria-pressed={draftStyle.color === colorOption}
                    className={cn(
                      "size-7 rounded-full border-2 border-background shadow-sm ring-1 ring-border transition-transform",
                      draftStyle.color === colorOption ? "scale-110 ring-primary" : ""
                    )}
                    style={{ backgroundColor: colorOption }}
                    type="button"
                    onClick={() =>
                      setDraftStyle((currentStyle) => ({
                        ...currentStyle,
                        color: colorOption,
                      }))
                    }
                  />
                ))}
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setDraftStyle((currentStyle) => ({
                      ...currentStyle,
                      color: undefined,
                    }))
                  }
                >
                  默认颜色
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs text-muted-foreground">
                  对齐
                  <select
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                    value={draftStyle.textAlign ?? "default"}
                    onChange={(event) =>
                      setDraftStyle((currentStyle) => ({
                        ...currentStyle,
                        textAlign:
                          event.target.value === "default"
                            ? undefined
                            : (event.target.value as PageTextStyle["textAlign"]),
                      }))
                    }
                  >
                    {textAlignOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  行高
                  <input
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                    max={lineHeightLimits.max}
                    min={lineHeightLimits.min}
                    step={0.05}
                    type="number"
                    value={draftStyle.lineHeight ?? ""}
                    placeholder="默认"
                    onChange={(event) =>
                      setDraftStyle((currentStyle) => ({
                        ...currentStyle,
                        lineHeight: event.target.value
                          ? Number(event.target.value)
                          : undefined,
                      }))
                    }
                  />
                </label>
              </div>
              <Slider
                aria-label="调整行高"
                max={lineHeightLimits.max}
                min={lineHeightLimits.min}
                step={0.05}
                value={[lineHeightValue]}
                onValueChange={(value) =>
                  setDraftStyle((currentStyle) => ({
                    ...currentStyle,
                    lineHeight: value[0],
                  }))
                }
              />
            </div>
            {canEditExpression ? (
              <div className="grid gap-3 rounded-md border border-border bg-muted/20 p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="m-0 text-xs font-medium text-muted-foreground">
                    重点表达
                  </p>
                  <span className="text-xs text-muted-foreground">
                    {(draftExpression.emphasis ?? []).filter((item) => item.text.trim())
                      .length}{" "}
                    个重点
                  </span>
                </div>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  整体语气
                  <select
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                    value={draftExpression.preset ?? "default"}
                    onChange={(event) =>
                      updateExpressionPreset(
                        event.target.value as
                          | NonNullable<PageTextExpression["preset"]>
                          | "default"
                      )
                    }
                  >
                    {expressionPresetOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    type="button"
                    variant="outline"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => addEmphasis("warm-marker")}
                  >
                    <Highlighter className="size-3" aria-hidden="true" />
                    荧光笔
                  </Button>
                  <Button
                    size="sm"
                    type="button"
                    variant="outline"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => addEmphasis("rough-underline")}
                  >
                    <Underline className="size-3" aria-hidden="true" />
                    手绘下划线
                  </Button>
                  <Button
                    size="sm"
                    type="button"
                    variant="outline"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => addEmphasis("rough-circle")}
                  >
                    <Circle className="size-3" aria-hidden="true" />
                    手绘画圈
                  </Button>
                  <Button
                    size="sm"
                    type="button"
                    variant="outline"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => addEmphasis("quiet-aside")}
                  >
                    <MessageCircle className="size-3" aria-hidden="true" />
                    低声一点
                  </Button>
                </div>
                <div className="grid gap-2">
                  {(draftExpression.emphasis ?? []).length > 0 ? (
                    (draftExpression.emphasis ?? []).map((emphasis, index) => (
                      <div
                        className="grid gap-2 rounded-md border border-border bg-background/80 p-2"
                        key={index}
                      >
                        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px_28px]">
                          <input
                            className="h-8 min-w-0 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                            placeholder="输入要强调的短语"
                            value={emphasis.text}
                            onChange={(event) =>
                              updateEmphasisText(index, event.target.value)
                            }
                          />
                          <select
                            className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                            value={emphasis.treatment}
                            onChange={(event) =>
                              updateEmphasisTreatment(
                                index,
                                event.target.value as PageTextEmphasisTreatment
                              )
                            }
                          >
                            {emphasisTreatmentOptions.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          <Button
                            aria-label="删除重点短语"
                            size="icon"
                            type="button"
                            variant="ghost"
                            onClick={() => removeEmphasis(index)}
                          >
                            <Trash2 className="size-3" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
                      选中文字后点上方按钮，或先添加空重点再填写短语。
                    </div>
                  )}
                </div>
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => addEmphasis("soft-label")}
                >
                  <Sparkles className="size-3" aria-hidden="true" />
                  添加轻贴纸
                </Button>
              </div>
            ) : null}
            <div className="grid gap-3 border-t border-border pt-4">
              <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <span>{draftValue.trim().length} 字</span>
                {hasUnsavedChanges ? (
                  <span className="text-primary">有未保存修改</span>
                ) : (
                  <span>已同步</span>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  disabled={!hasUnsavedChanges}
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={resetActiveDraft}
                >
                  <RotateCcw className="size-3" aria-hidden="true" />
                  重置
                </Button>
                <Button
                  disabled={!draftValue}
                  size="sm"
                  type="button"
                  variant="destructive"
                  onClick={() => setDraftValue("")}
                >
                  <Trash2 className="size-3" aria-hidden="true" />
                  清空
                </Button>
                <Button
                  disabled={!hasUnsavedChanges || !onPageChange}
                  size="sm"
                  type="button"
                  onClick={commitTextValue}
                >
                  <Check className="size-3" aria-hidden="true" />
                  保存
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="grid place-items-center rounded-md border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
            这一页没有可编辑的文字节点。
          </div>
        )}
      </div>
    </div>
  );
}

function colorForColorInput(color?: string) {
  const trimmedColor = color?.trim();

  if (!trimmedColor) {
    return null;
  }

  if (/^#[0-9a-fA-F]{6}$/.test(trimmedColor)) {
    return trimmedColor.toLowerCase();
  }

  const shorthandMatch = /^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/.exec(
    trimmedColor
  );

  if (!shorthandMatch) {
    return null;
  }

  const [, red, green, blue] = shorthandMatch;

  return `#${red}${red}${green}${green}${blue}${blue}`.toLowerCase();
}

function occurrenceAtSelection(text: string, phrase: string, phraseStart: number) {
  let occurrence = 0;
  let fromIndex = 0;

  while (fromIndex <= text.length) {
    const index = text.indexOf(phrase, fromIndex);

    if (index < 0 || index > phraseStart) {
      return Math.max(1, occurrence + 1);
    }

    occurrence += 1;

    if (index === phraseStart) {
      return occurrence;
    }

    fromIndex = index + phrase.length;
  }

  return Math.max(1, occurrence);
}

function cacheTextDraft(
  draftCacheRef: MutableRefObject<Record<string, PageTextDraft>>,
  key: string,
  value: string,
  style: PageTextStyle,
  expression: PageTextExpression
) {
  draftCacheRef.current = {
    ...draftCacheRef.current,
    [key]: {
      expression,
      style,
      value,
    },
  };
}

function TextItemGroup({
  activeKey,
  group,
  items,
  onSelect,
}: {
  activeKey: string;
  group: PageTextEditorItem["group"];
  items: PageTextEditorItem[];
  onSelect: (key: string) => void;
}) {
  const groupItems = items.filter((item) => item.group === group);

  if (groupItems.length === 0) {
    return null;
  }

  return (
    <div className="grid gap-2">
      <p className="m-0 flex items-center gap-1.5 text-xs text-muted-foreground">
        <FileText className="size-3" aria-hidden="true" />
        {group}
      </p>
      <div className="flex flex-wrap gap-2">
        {groupItems.map((item) => (
          <button
            key={item.key}
            aria-pressed={activeKey === item.key}
            className={cn(
              "max-w-[12rem] truncate rounded-md border px-2.5 py-1.5 text-xs transition-colors",
              activeKey === item.key
                ? "border-primary/40 bg-primary/10 text-foreground shadow-sm"
                : "border-border bg-card/80 text-muted-foreground hover:bg-card"
            )}
            type="button"
            onClick={() => onSelect(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
