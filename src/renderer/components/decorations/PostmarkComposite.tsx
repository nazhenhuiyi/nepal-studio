import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import type { PostmarkTextBox } from "./decoration-assets";
import {
  limitPostmarkText,
  postmarkTextFontSize,
} from "./postmark-text";

type PostmarkCompositeProps = {
  className?: string;
  decorationId: string;
  height: number;
  source: string;
  text?: string;
  textBox?: PostmarkTextBox;
  tint?: string;
  width: number;
};

const defaultTextBox = {
  height: 0.085,
  width: 0.42,
  x: 0.29,
  y: 0.642,
} satisfies PostmarkTextBox;

const defaultTint = "#596979";

export function PostmarkComposite({
  className,
  decorationId,
  height,
  source,
  text,
  textBox = defaultTextBox,
  tint = defaultTint,
  width,
}: PostmarkCompositeProps) {
  const displayText = limitPostmarkText(text);
  const fontSize = postmarkTextFontSize(displayText, height);
  const textStyle: CSSProperties = {
    color: tint,
    fontSize,
    fontWeight: 700,
    height: `${textBox.height * 100}%`,
    left: `${textBox.x * 100}%`,
    lineHeight: 1,
    top: `${textBox.y * 100}%`,
    width: `${textBox.width * 100}%`,
  };

  return (
    <span
      className={cn("relative block size-full", className)}
      data-postmark-composite={decorationId}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      <img
        alt=""
        className="block size-full select-none object-contain"
        data-postmark-layer="base-image"
        draggable={false}
        src={source}
      />
      {displayText ? (
        <span
          className="absolute grid place-items-center overflow-hidden whitespace-nowrap font-mono tracking-normal"
          data-postmark-layer="date-text"
          style={textStyle}
        >
          {displayText}
        </span>
      ) : null}
    </span>
  );
}
