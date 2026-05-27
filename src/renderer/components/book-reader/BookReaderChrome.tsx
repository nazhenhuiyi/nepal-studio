import type { ReactNode } from "react";
import { motion } from "motion/react";
import { BookOpenText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { BookReaderCatalogItem } from "./book-reader-model";

export function BookCatalogPanel({
  items,
  onJump,
}: {
  items: BookReaderCatalogItem[];
  onJump: (item: BookReaderCatalogItem) => void;
}) {
  return (
    <motion.aside
      aria-label="目录"
      className="book-reader-catalog"
      initial={{ opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
    >
      <div className="book-reader-catalog__header">
        <BookOpenText aria-hidden="true" />
        <span>目录</span>
      </div>
      <div className="book-reader-catalog__list">
        {items.map((item) => (
          <button
            key={item.id}
            className="book-reader-catalog__item"
            type="button"
            onClick={() => onJump(item)}
          >
            <span className="book-reader-catalog__page">
              {item.kind === "cover" ? "封面" : `第 ${item.pageNumber} 页`}
            </span>
            <span className="book-reader-catalog__title">{item.title}</span>
            {item.kind === "body" ? (
              <span className="book-reader-catalog__tag">
                {item.templateLabel}
              </span>
            ) : null}
          </button>
        ))}
      </div>
    </motion.aside>
  );
}

export function ReaderIconButton({
  children,
  className,
  disabled,
  label,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          aria-label={label}
          className={cn("book-reader-icon-button", className)}
          disabled={disabled}
          size="icon-lg"
          type="button"
          variant="ghost"
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}
