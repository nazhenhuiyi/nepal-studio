import { useRef } from "react";
import { FolderPlus, ImagePlus, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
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

export function ChatComposer({
  allowImageAttachments = true,
  allowProjectAssetAttachments = true,
  attachments,
  acceptedImageMimeTypes = CHAT_IMAGE_ATTACHMENT_MIME_TYPES,
  disabled = false,
  draft,
  footerHint = "图片默认作为参考图；用文件夹按钮才加入记忆素材。",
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
  const acceptedImageMimeTypeSet = new Set(acceptedImageMimeTypes);
  const isTextDisabled = disabled || isRunning;
  const areAttachmentActionsDisabled =
    disabled || isRunning || isSavingAttachments;
  const canSend =
    (Boolean(draft.trim()) || attachments.length > 0) &&
    !disabled &&
    !isRunning &&
    !isSavingAttachments;

  function addImageFiles(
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
      void onAddProjectAssetAttachments(imageFiles);
      return;
    }

    void onAddAttachments(imageFiles);
  }

  function openImagePicker(mode: ChatImageAttachmentMode) {
    inputModeRef.current = mode;
    inputRef.current?.click();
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
          addImageFiles(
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
            .filter((file): file is File => file !== null);

          if (pastedFiles.length > 0) {
            event.preventDefault();
            addImageFiles(pastedFiles, "reference");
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
          {allowImageAttachments ? (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              disabled={areAttachmentActionsDisabled}
              aria-label="添加参考图"
              title="添加参考图，不进入记忆素材"
              onClick={() => openImagePicker("reference")}
            >
              <ImagePlus aria-hidden="true" />
            </Button>
          ) : null}
          {allowImageAttachments &&
          allowProjectAssetAttachments &&
          onAddProjectAssetAttachments ? (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              disabled={areAttachmentActionsDisabled}
              aria-label="作为记忆素材加入"
              title="作为记忆素材加入项目"
              onClick={() => openImagePicker("project-asset")}
            >
              <FolderPlus aria-hidden="true" />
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
