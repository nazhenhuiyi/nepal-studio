import { FileText } from "lucide-react";
import type { ChangedFileSummary } from "@shared/types/chat";

type ChangedFilesReceiptProps = {
  changedFiles: ChangedFileSummary[];
};

export function ChangedFilesReceipt({
  changedFiles,
}: ChangedFilesReceiptProps) {
  if (changedFiles.length === 0) {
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
    </div>
  );
}
