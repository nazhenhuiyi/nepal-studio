import { useEffect, useMemo, useRef, useState } from "react";
import { Image, Loader2, Sparkles, X } from "lucide-react";
import type { RequestProjectAssetGenerationInput } from "@/app/WorkbenchContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  canUseAsProjectGenerationSource,
  formatAssetGenerationError,
  generationDraftPlaceholder,
  generationRequestText,
  generationTypeDescription,
  generationTypeLabel,
  projectGenerationSourceLabel,
  type ProjectGenerationQuickOption,
} from "@/components/workbench/asset-generation-utils";
import { projectAssetImageSource } from "@/lib/project-asset-source";
import { cn } from "@/lib/utils";
import { CHAT_IMAGE_ATTACHMENT_MIME_TYPES } from "@shared/types/chat";
import type { Asset, AssetCapability } from "@shared/types";

export const projectGenerationQuickOptions = [
  {
    description: "透明头像贴纸",
    id: "birthday-sticker",
    label: "生日贴纸",
    outputCapability: "transparent-cutout",
    requiresImage: true,
    userRequest: "把项目图片或参考图生成手作生日头像贴纸。",
  },
  {
    description: "黑白漫画样张",
    id: "birthday-comic",
    label: "四格漫画",
    outputCapability: "comic-panel",
    requiresImage: true,
    userRequest:
      "把项目图片或参考图生成黑白四格漫画样张：默认 2x2 四宫格、粗黑马克笔线、白底、外框重复小图案、背景只保留符号化线描，不写可读文字。",
  },
  {
    description: "胶片内芯画面",
    id: "birthday-slide-portrait",
    label: "彩绘头像图",
    outputCapability: "photo-card",
    requiresImage: true,
    userRequest:
      "把项目图片或参考图生成胶片开窗里的彩色手绘头像图：只生成中间那张近景头像画，不生成外层白色胶片框、手指、桌面或真实拍摄背景；用彩色铅笔和细马克笔线、淡彩晕染、爱心星星小贴纸和闪粉笔触，不写可读品牌、编号、姓名或日期。",
  },
  {
    description: "潦草蜡笔速写",
    id: "birthday-clumsy-doodle",
    label: "搞笑涂鸦",
    outputCapability: "photo-card",
    requiresImage: true,
    userRequest:
      "把项目图片或参考图改成笨拙搞笑涂鸦风插画：像平价马克笔和蜡笔随手画的潦草速写，线条杂乱、透视歪扭、比例不协调、五官滑稽夸张，背景按照片简化成漫画符号，保留涂色不均、涂出边界和明显笔触，不要写实、精致或专业规整。",
  },
  {
    description: "红金猫咪小框",
    id: "birthday-acrylic-frame",
    label: "生日相框",
    outputCapability: "magnet-card",
    requiresImage: true,
    userRequest:
      "把项目图片或参考图生成手作亚克力生日相框小物，走红金猫咪小框风格：简单竖向浅薄荷灰塑料框、红金马克笔涂鸦、顶部平面手画纸卡、角落小猫配件和中间马克笔头像；只生成相框本身，不生成手掌、桌面、云朵花边外框、巨大蝴蝶结礼盒或精致 3D 产品渲染，不写可读生日文字、姓名或日期。",
  },
  {
    description: "纪念邮票边框",
    id: "birthday-stamp",
    label: "生日邮票",
    outputCapability: "stamp",
    requiresImage: true,
    userRequest: "把项目图片或参考图生成虚构生日纪念邮票风小物。",
  },
  {
    description: "圆形生日邮戳",
    id: "birthday-postmark",
    label: "生日邮戳",
    outputCapability: "stamp",
    requiresImage: true,
    userRequest: "把项目图片或参考图生成虚构生日纪念邮戳，不写真实地点、日期或官方标识。",
  },
  {
    description: "手绘相框磁贴",
    id: "birthday-magnet",
    label: "生日冰箱贴",
    outputCapability: "magnet-card",
    requiresImage: true,
    userRequest: "把项目图片或参考图生成手绘生日头像冰箱贴或小相框。",
  },
] satisfies ProjectGenerationQuickOption[];

type ProjectAssetGenerationTypeId =
  | "freeform"
  | (typeof projectGenerationQuickOptions)[number]["id"];

export function quickOptionsForCapabilities(
  capabilities: AssetCapability[]
) {
  const capabilitySet = new Set(capabilities);

  return projectGenerationQuickOptions.filter((option) =>
    capabilitySet.has(option.outputCapability)
  );
}

export function ProjectAssetGenerationDialog({
  allowFreeform = true,
  assets,
  description = "先选类型，再写补充；项目图片和参考图都可以参与生成。",
  generationOptions = projectGenerationQuickOptions,
  isOpen,
  isRunning,
  isSavingAttachments,
  onGenerateAsset,
  onOpenChange,
  projectRootPath,
  submitLabel = "生成到项目素材",
  title = "生成项目素材",
}: {
  allowFreeform?: boolean;
  assets: Asset[];
  description?: string;
  generationOptions?: ProjectGenerationQuickOption[];
  isOpen: boolean;
  isRunning: boolean;
  isSavingAttachments: boolean;
  onGenerateAsset: (input: RequestProjectAssetGenerationInput) => Promise<void>;
  onOpenChange: (open: boolean) => void;
  projectRootPath?: string;
  submitLabel?: string;
  title?: string;
}) {
  const referenceInputRef = useRef<HTMLInputElement>(null);
  const sourceAssets = useMemo(
    () =>
      assets.filter((asset) =>
        canUseAsProjectGenerationSource(asset, projectRootPath)
      ),
    [assets, projectRootPath]
  );
  const [draft, setDraft] = useState("");
  const [referenceFiles, setReferenceFiles] = useState<File[]>([]);
  const [selectedSourceAssetId, setSelectedSourceAssetId] = useState("");
  const [selectedTypeId, setSelectedTypeId] =
    useState<ProjectAssetGenerationTypeId>(
      allowFreeform ? "freeform" : generationOptions[0]?.id ?? "freeform"
    );
  const [runningAction, setRunningAction] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const isBusy = isRunning || isSavingAttachments || Boolean(runningAction);
  const selectedSourceAsset = sourceAssets.find(
    (asset) => asset.id === selectedSourceAssetId
  );
  const selectedSourceImageSource = projectAssetImageSource(
    selectedSourceAsset,
    projectRootPath
  );
  const selectedGenerationType =
    selectedTypeId === "freeform"
      ? undefined
      : generationOptions.find((option) => option.id === selectedTypeId);
  const hasGenerationImageInput =
    Boolean(selectedSourceAsset) || referenceFiles.length > 0;

  useEffect(() => {
    setSelectedSourceAssetId((currentId) =>
      sourceAssets.some((asset) => asset.id === currentId)
        ? currentId
        : ""
    );
  }, [sourceAssets]);

  useEffect(() => {
    setSelectedTypeId((currentTypeId) => {
      if (currentTypeId === "freeform" && allowFreeform) {
        return currentTypeId;
      }

      if (generationOptions.some((option) => option.id === currentTypeId)) {
        return currentTypeId;
      }

      return allowFreeform ? "freeform" : generationOptions[0]?.id ?? "freeform";
    });
  }, [allowFreeform, generationOptions]);

  async function handleGenerateAsset() {
    if (selectedGenerationType?.requiresImage && !hasGenerationImageInput) {
      setErrorMessage("这个生成类型需要一张项目图片或参考图。");
      return;
    }

    const userRequest = generationRequestText({
      draft,
      hasReferenceFiles: referenceFiles.length > 0,
      selectedOption: selectedGenerationType,
      selectedSourceAsset,
    });

    if (!userRequest) {
      setErrorMessage("先写一句想生成什么素材，或选择一张参考图/项目图片。");
      return;
    }

    setRunningAction("generate");
    setErrorMessage("");
    onOpenChange(false);

    try {
      await onGenerateAsset({
        outputCapability: selectedGenerationType?.outputCapability,
        referenceFiles,
        sourceAssetIds: selectedSourceAssetId ? [selectedSourceAssetId] : [],
        title: selectedGenerationType?.label,
        userRequest,
      });
      setDraft("");
      setReferenceFiles([]);
    } catch (error) {
      setErrorMessage(formatAssetGenerationError(error));
      onOpenChange(true);
    } finally {
      setRunningAction("");
    }
  }

  function handleOpenChange(open: boolean) {
    onOpenChange(open);

    if (open || !runningAction) {
      setErrorMessage("");
    }
  }

  return (
    <>
      <input
        ref={referenceInputRef}
        type="file"
        className="hidden"
        accept={CHAT_IMAGE_ATTACHMENT_MIME_TYPES.join(",")}
        multiple
        disabled={isBusy}
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);

          if (files.length > 0) {
            setReferenceFiles((currentFiles) =>
              [...currentFiles, ...files].slice(0, 4)
            );
          }

          event.currentTarget.value = "";
        }}
      />
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="grid max-h-[min(820px,calc(100vh-48px))] max-w-[calc(100vw-40px)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 sm:max-w-[780px]">
          <DialogHeader className="border-b border-border px-6 py-5">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>

          <div className="grid min-h-0 gap-5 overflow-y-auto px-6 py-5">
            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-3">
                <p className="m-0 text-xs font-medium text-muted-foreground">
                  生成类型
                </p>
                {selectedGenerationType ? (
                  <Badge variant="outline">需要图片</Badge>
                ) : (
                  <Badge variant="secondary">自由描述</Badge>
                )}
              </div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(128px,1fr))] gap-2">
                {allowFreeform ? (
                  <GenerationTypeButton
                    description="小卡片、小贴纸或装饰都可以"
                    disabled={isBusy}
                    label="自由素材"
                    selected={selectedTypeId === "freeform"}
                    onClick={() => {
                      setSelectedTypeId("freeform");
                      setErrorMessage("");
                    }}
                  />
                ) : null}
                {generationOptions.map((option) => (
                  <GenerationTypeButton
                    description={generationTypeDescription(option)}
                    disabled={isBusy}
                    key={option.id}
                    label={generationTypeLabel(option)}
                    selected={selectedTypeId === option.id}
                    onClick={() => {
                      setSelectedTypeId(option.id);
                      setErrorMessage("");
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
              <label className="grid min-w-0 gap-2 text-xs font-medium text-muted-foreground">
                描述补充
                <Textarea
                  className="min-h-32 resize-none bg-background text-sm font-normal leading-6 text-foreground"
                  disabled={isBusy}
                  placeholder={generationDraftPlaceholder(selectedGenerationType)}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                />
              </label>

              <div className="grid min-w-0 content-start gap-3">
                <label className="grid gap-2 text-xs font-medium text-muted-foreground">
                  项目图片
                  <select
                    className="h-9 min-w-0 rounded-md border border-input bg-background px-2 text-xs font-normal text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                    disabled={sourceAssets.length === 0 || isBusy}
                    value={selectedSourceAssetId}
                    onChange={(event) =>
                      setSelectedSourceAssetId(event.target.value)
                    }
                  >
                    {sourceAssets.length > 0 ? (
                      <>
                        <option value="">不使用项目图片</option>
                        {sourceAssets.map((asset) => (
                          <option key={asset.id} value={asset.id}>
                            {projectGenerationSourceLabel(asset)}
                          </option>
                        ))}
                      </>
                    ) : (
                      <option value="">没有可选项目源图</option>
                    )}
                  </select>
                </label>

                {selectedSourceAsset && selectedSourceImageSource ? (
                  <SourceAssetPreview
                    asset={selectedSourceAsset}
                    imageSource={selectedSourceImageSource}
                  />
                ) : null}
                {sourceAssets.length === 0 ? (
                  <p className="m-0 text-[0.6875rem] leading-4 text-muted-foreground">
                    项目源图需来自已导入的 JPG/PNG/WebP；临时图片请用参考图。
                  </p>
                ) : null}

                <div className="grid gap-2">
                  <Button
                    className="justify-start"
                    disabled={isBusy}
                    type="button"
                    variant="outline"
                    onClick={() => referenceInputRef.current?.click()}
                  >
                    <Image aria-hidden="true" />
                    添加参考图
                  </Button>
                  <p className="m-0 text-[0.6875rem] leading-4 text-muted-foreground">
                    可当头像或风格参考，不进入真实素材证据。
                  </p>
                  <ReferenceFilePreviewList
                    files={referenceFiles}
                    onRemove={(index) =>
                      setReferenceFiles((currentFiles) =>
                        currentFiles.filter(
                          (_, fileIndex) => fileIndex !== index
                        )
                      )
                    }
                  />
                </div>
              </div>
            </div>

            {errorMessage ? (
              <p className="m-0 rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs leading-5 text-destructive">
                {errorMessage}
              </p>
            ) : null}
          </div>

          <DialogFooter className="border-t border-border bg-card/95 px-6 py-4">
            <span className="mr-auto hidden text-xs text-muted-foreground sm:inline">
              类型：{selectedGenerationType ? generationTypeLabel(selectedGenerationType) : "自由素材"}
            </span>
            {referenceFiles.length > 0 ? (
              <Button
                disabled={isBusy}
                type="button"
                variant="ghost"
                onClick={() => setReferenceFiles([])}
              >
                清空参考图
              </Button>
            ) : null}
            <Button
              disabled={isBusy}
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              取消
            </Button>
            <Button
              disabled={isBusy}
              type="button"
              onClick={() => void handleGenerateAsset()}
            >
              {runningAction === "generate" ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles aria-hidden="true" />
              )}
              {submitLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function SourceAssetPreview({
  asset,
  imageSource,
}: {
  asset: Asset;
  imageSource: string;
}) {
  const title = projectGenerationSourceLabel(asset);

  return (
    <div className="grid grid-cols-[48px_minmax(0,1fr)] items-center gap-2 rounded-md border border-border bg-background/75 p-2">
      <span className="relative block aspect-square overflow-hidden rounded bg-muted">
        <img
          alt={title}
          className="h-full w-full object-cover"
          decoding="async"
          draggable={false}
          src={imageSource}
        />
      </span>
      <div className="grid min-w-0 gap-0.5">
        <span className="truncate text-xs font-medium text-foreground">
          {title}
        </span>
        <span className="truncate text-[0.6875rem] text-muted-foreground">
          项目源图，只作为生成参考
        </span>
      </div>
    </div>
  );
}

function ReferenceFilePreviewList({
  files,
  onRemove,
}: {
  files: File[];
  onRemove: (index: number) => void;
}) {
  const previews = useMemo(
    () =>
      files.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    [files]
  );

  useEffect(
    () => () => {
      previews.forEach((preview) => URL.revokeObjectURL(preview.url));
    },
    [previews]
  );

  if (previews.length === 0) {
    return null;
  }

  return (
    <div className="grid gap-2">
      {previews.map((preview, index) => (
        <div
          className="grid grid-cols-[42px_minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border bg-background/75 p-2"
          key={`${preview.file.name}-${preview.file.size}-${index}`}
        >
          <span className="block aspect-square overflow-hidden rounded bg-muted">
            <img
              alt=""
              className="h-full w-full object-cover"
              decoding="async"
              draggable={false}
              src={preview.url}
            />
          </span>
          <span className="truncate text-xs text-foreground">
            {preview.file.name || "参考图"}
          </span>
          <Button
            aria-label={`移除参考图：${preview.file.name || "参考图"}`}
            size="icon-sm"
            type="button"
            variant="ghost"
            onClick={() => onRemove(index)}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      ))}
    </div>
  );
}

function GenerationTypeButton({
  description,
  disabled,
  label,
  onClick,
  selected,
}: {
  description: string;
  disabled: boolean;
  label: string;
  onClick: () => void;
  selected: boolean;
}) {
  return (
    <button
      aria-pressed={selected}
      className={cn(
        "grid min-h-[68px] gap-1 rounded-md border px-3 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30",
        selected
          ? "border-primary/50 bg-primary/10 text-primary"
          : "border-border bg-background text-foreground hover:border-primary/25 hover:bg-muted/45"
      )}
      disabled={disabled}
      type="button"
      onClick={onClick}
    >
      <span className="font-semibold">{label}</span>
      <span
        className={cn(
          "line-clamp-2 leading-4",
          selected ? "text-primary/80" : "text-muted-foreground"
        )}
      >
        {description}
      </span>
    </button>
  );
}
