import {
  useEffect,
  useRef,
  useState,
} from "react";
import type { FormEvent } from "react";
import { BookPlus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_PROJECT_NAME,
  PROJECT_NAME_MAX_LENGTH,
} from "@shared/data/project-document";

type CreateProjectDialogProps = {
  error: string | null;
  isCreating: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (name: string) => void | Promise<void>;
};

export function CreateProjectDialog({
  error,
  isCreating,
  onOpenChange,
  onSubmit,
  open,
}: CreateProjectDialogProps) {
  const [projectName, setProjectName] = useState(DEFAULT_PROJECT_NAME);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setProjectName(DEFAULT_PROJECT_NAME);

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.select();
    }, 0);

    return () => window.clearTimeout(focusTimer);
  }, [open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSubmit(projectName);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isCreating) {
          onOpenChange(nextOpen);
        }
      }}
    >
      <DialogContent className="max-w-[420px] gap-5">
        <DialogHeader className="gap-2">
          <BookPlus className="size-5 text-primary" aria-hidden="true" />
          <DialogTitle className="text-base">新建记忆书</DialogTitle>
          <DialogDescription>
            创建后会在本机数据目录生成项目文件夹，并进入记忆收集工作台。
          </DialogDescription>
        </DialogHeader>

        <form className="grid gap-5" onSubmit={handleSubmit}>
          <label className="grid gap-2 text-xs font-medium text-foreground">
            记忆书名称
            <input
              ref={inputRef}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm font-normal text-foreground outline-none transition-shadow placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
              disabled={isCreating}
              maxLength={PROJECT_NAME_MAX_LENGTH}
              placeholder={DEFAULT_PROJECT_NAME}
              value={projectName}
              onChange={(event) => setProjectName(event.target.value)}
            />
          </label>

          {error ? (
            <p className="m-0 rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs leading-5 text-destructive">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              disabled={isCreating}
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              取消
            </Button>
            <Button disabled={isCreating} type="submit">
              <BookPlus aria-hidden="true" />
              {isCreating ? "创建中" : "创建记忆书"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
