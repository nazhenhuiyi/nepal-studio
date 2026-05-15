import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type MechanismCanvasFrameProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  outerClassName?: string;
};

export const MechanismCanvasFrame = forwardRef<
  HTMLDivElement,
  MechanismCanvasFrameProps
>(function MechanismCanvasFrame(
  { children, className, outerClassName, ...frameProps },
  ref
) {
  return (
    <section className={cn("mx-auto w-full max-w-[700px]", outerClassName)}>
      <div
        ref={ref}
        {...frameProps}
        className={cn(
          "relative aspect-[3/4] min-h-0 overflow-hidden rounded-lg border border-border bg-[var(--paper)] shadow-sm",
          className
        )}
      >
        {children}
      </div>
    </section>
  );
});
