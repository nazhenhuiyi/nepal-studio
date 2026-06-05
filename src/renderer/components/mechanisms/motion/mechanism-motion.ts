import {
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { clamp } from "@/lib/math";
import type { MechanismInteractionState } from "../registry/mechanism-renderer-types";

type DragState = {
  pointerId: number;
  startProgress: number;
  startY: number;
};

type DragToOpenOptions = {
  disabled?: boolean;
  dragDistance?: number;
  initialProgress?: number;
  keyboardStep?: number;
  max?: number;
  min?: number;
  snapOpenThreshold?: number;
  toggleOpenThreshold?: number;
};

const defaultMin = 0;
const defaultMax = 1;

export function useDragToOpen({
  disabled = false,
  dragDistance = 300,
  initialProgress = defaultMin,
  keyboardStep = 0.12,
  max = defaultMax,
  min = defaultMin,
  snapOpenThreshold = 0.58,
  toggleOpenThreshold = 0.56,
}: DragToOpenOptions = {}) {
  const [progress, setProgress] = useState(initialProgress);
  const dragStateRef = useRef<DragState | null>(null);
  const didDragRef = useRef(false);

  function setBoundedProgress(nextProgress: number) {
    setProgress(clamp(nextProgress, min, max));
  }

  function toggleOpen() {
    setBoundedProgress(progress > toggleOpenThreshold ? min : max);
  }

  function handleStageClick() {
    if (disabled || didDragRef.current) {
      didDragRef.current = false;
      return;
    }

    toggleOpen();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (disabled) {
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleOpen();
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setBoundedProgress(progress + keyboardStep);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setBoundedProgress(progress - keyboardStep);
    }
  }

  function handleControlClick(event: MouseEvent<HTMLElement>) {
    event.stopPropagation();

    if (disabled) {
      return;
    }

    if (!didDragRef.current) {
      toggleOpen();
    }

    didDragRef.current = false;
  }

  function handlePointerDown(event: PointerEvent<HTMLElement>) {
    if (disabled) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    didDragRef.current = false;
    dragStateRef.current = {
      pointerId: event.pointerId,
      startProgress: progress,
      startY: event.clientY,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    const dragState = dragStateRef.current;

    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const delta = dragState.startY - event.clientY;
    if (Math.abs(delta) > 3) {
      didDragRef.current = true;
    }

    setBoundedProgress(dragState.startProgress + delta / dragDistance);
  }

  function handlePointerUp(event: PointerEvent<HTMLElement>) {
    const dragState = dragStateRef.current;

    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const finalProgress =
      dragState.startProgress +
      (dragState.startY - event.clientY) / dragDistance;
    dragStateRef.current = null;
    setBoundedProgress(finalProgress > snapOpenThreshold ? max : min);
  }

  return {
    controlHandlers: {
      onClick: handleControlClick,
      onPointerCancel: handlePointerUp,
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
    },
    progress,
    setProgress: setBoundedProgress,
    stageHandlers: {
      onClick: handleStageClick,
      onKeyDown: handleKeyDown,
    },
    toggleOpen,
  };
}

export function resolveInteractionProgress({
  interactionState,
  localProgress,
  openProgress = defaultMax,
}: {
  interactionState?: MechanismInteractionState;
  localProgress: number;
  openProgress?: number;
}) {
  return interactionState === "activated" ? openProgress : localProgress;
}
