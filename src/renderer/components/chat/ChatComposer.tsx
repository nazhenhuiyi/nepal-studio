import { useRef } from "react";
import { ImagePlus, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ContextChipTray } from "./ContextChipTray";
import type { ChatImageAttachment, ContextChipSummary } from "@shared/types/chat";

type ChatComposerProps = {
  attachments: ChatImageAttachment[];
  chips: ContextChipSummary[];
  disabled?: boolean;
  draft: string;
  isRunning: boolean;
  isSavingAttachments: boolean;
  onAddAttachments: (files: File[]) => void | Promise<void>;
  onDraftChange: (draft: string) => void;
  onRemoveAttachment: (attachmentId: string) => void;
  onRemoveChip: (chipId: string) => void;
  onSend: () => void;
};

export function ChatComposer({
  attachments,
  chips,
  disabled = false,
  draft,
  isRunning,
  isSavingAttachments,
  onAddAttachments,
  onDraftChange,
  onRemoveAttachment,
  onRemoveChip,
  onSend,
}: ChatComposerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const isTextDisabled = disabled || isRunning;
  const areAttachmentActionsDisabled =
    disabled || isRunning || isSavingAttachments;
  const canSend =
    (Boolean(draft.trim()) || attachments.length > 0) &&
    !disabled &&
    !isRunning &&
    !isSavingAttachments;

  function addImageFiles(files: File[]) {
    const imageFiles = files.filter((file) => file.type.startsWith("image/"));

    if (imageFiles.length === 0 || areAttachmentActionsDisabled) {
      return;
    }

    void onAddAttachments(imageFiles);
  }

  return (
    <div className="grid min-w-0 gap-2 overflow-hidden rounded-lg border border-border bg-card p-2.5 shadow-sm">
      <ContextChipTray
        chips={chips}
        disabled={isTextDisabled}
        onRemoveChip={onRemoveChip}
      />
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        disabled={areAttachmentActionsDisabled}
        onChange={(event) => {
          addImageFiles(Array.from(event.currentTarget.files ?? []));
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
        placeholder="和 Codex 说说这本记忆书..."
        value={draft}
        onChange={(event) => onDraftChange(event.target.value)}
        onPaste={(event) => {
          const pastedFiles = Array.from(event.clipboardData.items)
            .filter(
              (item) => item.kind === "file" && item.type.startsWith("image/")
            )
            .map((item) => item.getAsFile())
            .filter((file): file is File => file !== null);

          if (pastedFiles.length > 0) {
            event.preventDefault();
            addImageFiles(pastedFiles);
          }
        }}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
            event.preventDefault();
            if (canSend) {
              onSend();
            }
          }
        }}
      />
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="min-w-0 text-xs leading-5 text-muted-foreground">
          {isSavingAttachments
            ? "正在保存图片..."
            : "发送时会携带当前 tab、可见图片和 chips。"}
        </span>
        <div className="flex flex-none items-center gap-1">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            disabled={areAttachmentActionsDisabled}
            aria-label="添加图片"
            onClick={() => inputRef.current?.click()}
          >
            <ImagePlus aria-hidden="true" />
          </Button>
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
