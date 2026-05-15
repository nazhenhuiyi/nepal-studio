import { FileText, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ChangedFileSummary } from "@shared/types/chat";

type ChangedFilesReceiptProps = {
  changedFiles: ChangedFileSummary[];
  canRestore?: boolean;
  isRunning?: boolean;
  onRestore?: () => void;
};

export function ChangedFilesReceipt({
  changedFiles,
  canRestore = false,
  isRunning = false,
  onRestore,
}: ChangedFilesReceiptProps) {
  if (changedFiles.length === 0 && !canRestore) {
    return null;
  }

  return (
    <div className="grid gap-2 rounded-md border border-border bg-card px-2.5 py-2 text-xs">
      {changedFiles.length > 0 ? (
        <div className="grid gap-1">
          <div className="font-medium text-foreground">改动文件</div>
          <div className="grid gap-1 text-muted-foreground">
            {changedFiles.slice(0, 5).map((file) => (
              <div
                className="flex min-w-0 items-center gap-1.5"
                key={`${file.kind}-${file.path}`}
              >
                <FileText className="size-3 flex-none" aria-hidden="true" />
                <span className="font-mono text-[0.7rem]">{file.kind}</span>
                <span className="truncate font-mono text-[0.7rem]">
                  {file.path}
                </span>
              </div>
            ))}
            {changedFiles.length > 5 ? (
              <div>还有 {changedFiles.length - 5} 个文件</div>
            ) : null}
          </div>
        </div>
      ) : null}
      {canRestore ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 justify-start text-xs"
          disabled={isRunning}
          onClick={onRestore}
        >
          <RotateCcw aria-hidden="true" />
          恢复本轮前状态
        </Button>
      ) : null}
    </div>
  );
}
