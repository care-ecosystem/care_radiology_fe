import * as React from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

const GAP = 8;
const VIEWPORT_MARGIN = 8;

interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function Tooltip({ content, children, className }: TooltipProps) {
  const id = React.useId();
  const triggerRef = React.useRef<HTMLSpanElement>(null);
  const bubbleRef = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState(false);
  const arrowRef = React.useRef<HTMLSpanElement>(null);

  // Measure and place the bubble before paint; it starts hidden so it never
  // flashes at the corner.
  React.useLayoutEffect(() => {
    const bubbleEl = bubbleRef.current;
    const arrowEl = arrowRef.current;
    const trigger = triggerRef.current?.getBoundingClientRect();
    if (!open || !bubbleEl || !arrowEl || !trigger) return;
    const bubble = bubbleEl.getBoundingClientRect();

    const onTop = trigger.top - bubble.height - GAP >= VIEWPORT_MARGIN;
    const center = trigger.left + trigger.width / 2;
    const left = Math.min(
      Math.max(center - bubble.width / 2, VIEWPORT_MARGIN),
      window.innerWidth - bubble.width - VIEWPORT_MARGIN,
    );
    bubbleEl.style.left = `${left}px`;
    bubbleEl.style.top = `${onTop ? trigger.top - bubble.height - GAP : trigger.bottom + GAP}px`;
    bubbleEl.dataset.side = onTop ? "top" : "bottom";
    bubbleEl.style.visibility = "visible";
    arrowEl.style.left = `${center - left}px`;
    arrowEl.style.top = onTop ? "" : "-4px";
    arrowEl.style.bottom = onTop ? "-4px" : "";
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && close();
    const onPointerDown = (e: PointerEvent) => {
      if (!triggerRef.current?.contains(e.target as Node)) close();
    };
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <>
      <span
        ref={triggerRef}
        className="inline-flex"
        aria-describedby={open ? id : undefined}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen(true)}
      >
        {children}
      </span>
      {open &&
        createPortal(
          <div className="radiology-container">
            <div
              ref={bubbleRef}
              id={id}
              role="tooltip"
              style={{ top: 0, left: 0, visibility: "hidden" }}
              className={cn(
                // care_fe's TooltipContent look.
                "pointer-events-none fixed z-50 w-fit max-w-xs whitespace-pre-line rounded-md bg-foreground px-3 py-1.5 text-xs text-background animate-in fade-in-0 zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2",
                className,
              )}
            >
              {content}
              <span
                ref={arrowRef}
                aria-hidden
                className="absolute size-2.5 -translate-x-1/2 rotate-45 rounded-[2px] bg-foreground"
              />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
