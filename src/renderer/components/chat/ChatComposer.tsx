import { useEffect, useRef, useState } from "react";
import { FolderPlus, ImagePlus, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import {
  CHAT_IMAGE_ATTACHMENT_MIME_TYPES,
  type ChatImageAttachmentMode,
  type ChatImageAttachment,
} from "@shared/types/chat";
import { shouldSendChatComposerKey } from "./chat-composer-keys";

type ChatComposerProps = {
  allowImageAttachments?: boolean;
  attachments: ChatImageAttachment[];
  acceptedImageMimeTypes?: readonly string[];
  allowProjectAssetAttachments?: boolean;
  disabled?: boolean;
  draft: string;
  footerHint?: string;
  isRunning: boolean;
  isSavingAttachments: boolean;
  placeholder?: string;
  onAddAttachments: (files: File[]) => void | Promise<void>;
  onAddProjectAssetAttachments?: (files: File[]) => void | Promise<void>;
  onDraftChange: (draft: string) => void;
  onRemoveAttachment: (attachmentId: string) => void;
  onSend: () => void;
};

type PendingPastedImage = {
  id: string;
  file: File;
  name: string;
  url: string;
};

export function ChatComposer({
  allowImageAttachments = true,
  allowProjectAssetAttachments = true,
  attachments,
  acceptedImageMimeTypes = CHAT_IMAGE_ATTACHMENT_MIME_TYPES,
  disabled = false,
  draft,
  footerHint = "粘贴或添加图片后选择用途：仅作参考，或加入素材。",
  isRunning,
  isSavingAttachments,
  placeholder = "和 Codex 说说这本记忆书...",
  onAddAttachments,
  onAddProjectAssetAttachments,
  onDraftChange,
  onRemoveAttachment,
  onSend,
}: ChatComposerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputModeRef = useRef<ChatImageAttachmentMode>("reference");
  const isComposingRef = useRef(false);
  const pendingPastedImagesRef = useRef<PendingPastedImage[]>([]);
  const pendingPastedImageIdRef = useRef(0);
  const [pendingPastedImages, setPendingPastedImages] = useState<
    PendingPastedImage[]
  >([]);
  const [isAttachmentMenuOpen, setIsAttachmentMenuOpen] = useState(false);
  const acceptedImageMimeTypeSet = new Set(acceptedImageMimeTypes);
  const isTextDisabled = disabled || isRunning;
  const areAttachmentActionsDisabled =
    disabled || isRunning || isSavingAttachments;
  const hasPendingPastedImages = pendingPastedImages.length > 0;
  const canSend =
    (Boolean(draft.trim()) || attachments.length > 0) &&
    !disabled &&
    !isRunning &&
    !isSavingAttachments &&
    !hasPendingPastedImages;

  useEffect(() => {
    return () => {
      revokePendingPastedImages(pendingPastedImagesRef.current);
    };
  }, []);

  async function addImageFiles(
    files: File[],
    mode: ChatImageAttachmentMode = "reference"
  ) {
    if (!allowImageAttachments) {
      return;
    }

    const imageFiles = files.filter((file) =>
      acceptedImageMimeTypeSet.has(file.type)
    );

    if (imageFiles.length === 0 || areAttachmentActionsDisabled) {
      return;
    }

    if (mode === "project-asset" && onAddProjectAssetAttachments) {
      await onAddProjectAssetAttachments(imageFiles);
      return;
    }

    await onAddAttachments(imageFiles);
  }

  function openImagePicker(mode: ChatImageAttachmentMode) {
    inputModeRef.current = mode;
    inputRef.current?.click();
  }

  function chooseImagePicker(mode: ChatImageAttachmentMode) {
    setIsAttachmentMenuOpen(false);
    openImagePicker(mode);
  }

  function stagePastedImages(files: File[]) {
    const imageFiles = files.filter((file) =>
      acceptedImageMimeTypeSet.has(file.type)
    );

    if (imageFiles.length === 0 || areAttachmentActionsDisabled) {
      return;
    }

    const pendingImages = imageFiles.map((file) => {
      pendingPastedImageIdRef.current += 1;

      return {
        id: `pasted-${Date.now()}-${pendingPastedImageIdRef.current}`,
        file,
        name: file.name || "粘贴图片",
        url: URL.createObjectURL(file),
      };
    });

    revokePendingPastedImages(pendingPastedImagesRef.current);
    pendingPastedImagesRef.current = pendingImages;
    setPendingPastedImages(pendingImages);
  }

  function clearPendingPastedImages() {
    revokePendingPastedImages(pendingPastedImagesRef.current);
    pendingPastedImagesRef.current = [];
    setPendingPastedImages([]);
  }

  async function confirmPendingPastedImages(mode: ChatImageAttachmentMode) {
    const files = pendingPastedImagesRef.current.map(({ file }) => file);

    if (files.length === 0) {
      return;
    }

    await addImageFiles(files, mode);
    clearPendingPastedImages();
  }

  return (
    <div className="grid min-w-0 gap-2 overflow-hidden rounded-lg border border-border bg-card p-2.5 shadow-sm">
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept={acceptedImageMimeTypes.join(",")}
        multiple
        disabled={!allowImageAttachments || areAttachmentActionsDisabled}
        onChange={(event) => {
          void addImageFiles(
            Array.from(event.currentTarget.files ?? []),
            inputModeRef.current
          );
          event.currentTarget.value = "";
        }}
      />
      {attachments.length > 0 ? (
        <div className="grid min-w-0 grid-cols-4 gap-2">
          {attachments.map((attachment) => (
            <div
              key={attachment.id}
              className="group relative aspect-square min-w-0 overflow-hidden rounded-md border border-border bg-muted"
            >
              {attachment.url ? (
                <img
                  src={attachment.url}
                  alt={`附件 ${attachment.name}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="grid h-full w-full place-items-center px-2 text-center text-xs text-muted-foreground">
                  {attachment.name}
                </div>
              )}
              <span
                className={
                  attachment.mode === "project-asset" || attachment.assetId
                    ? "absolute bottom-1 left-1 rounded-sm bg-primary px-1.5 py-0.5 text-[0.625rem] font-medium leading-none text-primary-foreground shadow-sm"
                    : "absolute bottom-1 left-1 rounded-sm border border-border bg-card/95 px-1.5 py-0.5 text-[0.625rem] font-medium leading-none text-muted-foreground shadow-sm"
                }
              >
                {attachment.mode === "project-asset" || attachment.assetId
                  ? "素材"
                  : "参考"}
              </span>
              <Button
                type="button"
                size="icon"
                variant="secondary"
                className="absolute right-1 top-1 size-6 opacity-95 shadow-sm"
                disabled={areAttachmentActionsDisabled}
                aria-label={`移除图片 ${attachment.name}`}
                onClick={() => onRemoveAttachment(attachment.id)}
              >
                <X className="size-3" aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>
      ) : null}
      {hasPendingPastedImages ? (
        <div className="flex min-w-0 items-center gap-2 rounded-md border border-primary/20 bg-primary/5 p-2">
          <div className="flex flex-none -space-x-1">
            {pendingPastedImages.slice(0, 4).map((image) => (
              <img
                key={image.id}
                src={image.url}
                alt={image.name}
                className="size-8 rounded-sm border border-card bg-muted object-cover shadow-sm"
              />
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium text-foreground">
              粘贴了 {pendingPastedImages.length} 张图片
            </div>
            <div className="truncate text-xs leading-5 text-muted-foreground">
              选择用途后再发送。
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={areAttachmentActionsDisabled}
            onClick={() => void confirmPendingPastedImages("reference")}
          >
            <ImagePlus aria-hidden="true" />
            仅作参考
          </Button>
          {allowProjectAssetAttachments && onAddProjectAssetAttachments ? (
            <Button
              type="button"
              size="sm"
              disabled={areAttachmentActionsDisabled}
              onClick={() => void confirmPendingPastedImages("project-asset")}
            >
              <FolderPlus aria-hidden="true" />
              加入素材
            </Button>
          ) : null}
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            disabled={areAttachmentActionsDisabled}
            aria-label="取消粘贴图片"
            onClick={clearPendingPastedImages}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      ) : null}
      <Textarea
        className="min-h-24 resize-none border-transparent bg-transparent p-2 shadow-none focus-visible:ring-0"
        disabled={isTextDisabled}
        placeholder={placeholder}
        value={draft}
        onChange={(event) => onDraftChange(event.target.value)}
        onCompositionEnd={() => {
          isComposingRef.current = false;
        }}
        onCompositionStart={() => {
          isComposingRef.current = true;
        }}
        onPaste={(event) => {
          if (!allowImageAttachments) {
            return;
          }

          const pastedFiles = Array.from(event.clipboardData.items)
            .filter(
              (item) => item.kind === "file" && item.type.startsWith("image/")
            )
            .map((item) => item.getAsFile())
            .filter(
              (file): file is File =>
                file !== null && acceptedImageMimeTypeSet.has(file.type)
            );

          if (pastedFiles.length > 0) {
            event.preventDefault();
            stagePastedImages(pastedFiles);
          }
        }}
        onKeyDown={(event) => {
          if (
            shouldSendChatComposerKey({
              altKey: event.altKey,
              canSend,
              ctrlKey: event.ctrlKey,
              isComposing:
                isComposingRef.current || event.nativeEvent.isComposing,
              key: event.key,
              keyCode: event.nativeEvent.keyCode,
              metaKey: event.metaKey,
              shiftKey: event.shiftKey,
            })
          ) {
            event.preventDefault();
            onSend();
          }
        }}
      />
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="min-w-0 text-xs leading-5 text-muted-foreground">
          {isSavingAttachments
            ? "正在保存图片..."
            : isRunning
              ? "Codex 正在处理，当前轮完成后再发送。"
              : footerHint}
        </span>
        <div className="flex flex-none items-center gap-1">
          {allowImageAttachments &&
          allowProjectAssetAttachments &&
          onAddProjectAssetAttachments ? (
            <Popover
              open={isAttachmentMenuOpen}
              onOpenChange={setIsAttachmentMenuOpen}
            >
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={areAttachmentActionsDisabled}
                  aria-label="添加图片"
                  title="添加图片"
                >
                  <ImagePlus aria-hidden="true" />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                side="top"
                className="w-40 gap-1 p-1.5"
              >
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full justify-start"
                  disabled={areAttachmentActionsDisabled}
                  onClick={() => chooseImagePicker("reference")}
                >
                  <ImagePlus aria-hidden="true" />
                  仅作参考
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full justify-start"
                  disabled={areAttachmentActionsDisabled}
                  onClick={() => chooseImagePicker("project-asset")}
                >
                  <FolderPlus aria-hidden="true" />
                  加入素材
                </Button>
              </PopoverContent>
            </Popover>
          ) : allowImageAttachments ? (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              disabled={areAttachmentActionsDisabled}
              aria-label="添加参考图"
              title="添加参考图"
              onClick={() => openImagePicker("reference")}
            >
              <ImagePlus aria-hidden="true" />
            </Button>
          ) : null}
          <Button
            type="button"
            size="icon"
            disabled={!canSend}
            aria-label="发送"
            onClick={onSend}
          >
            <Send aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function revokePendingPastedImages(images: PendingPastedImage[]) {
  for (const image of images) {
    URL.revokeObjectURL(image.url);
  }
}
