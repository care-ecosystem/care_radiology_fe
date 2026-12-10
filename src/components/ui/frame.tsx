import * as React from "react";

import { cn } from "@/lib/utils";

function Frame({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="frame"
      className={cn(
        "relative flex flex-col rounded-(--frame-radius) [--frame-radius:var(--radius-xl)]",
        "border border-border bg-muted/50 bg-clip-padding",
        "gap-0.5 p-0.5 [--frame-panel-p:--spacing(2)] [--frame-panel-header-px:--spacing(1)] [--frame-panel-header-py:--spacing(1)] [--frame-panel-footer-px:--spacing(1)] [--frame-panel-footer-py:--spacing(1)]",
        className,
      )}
      {...props}
    />
  );
}

function FramePanel({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="frame-panel"
      className={cn(
        "bg-background relative grow rounded-[calc(var(--frame-radius)-4px)] border border-border bg-clip-padding shadow-xs",
        "before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--frame-radius)-1px)] before:shadow-black/5",
        "dark:bg-clip-border dark:before:shadow-white/5",
        "p-(--frame-panel-p)",
        className,
      )}
      {...props}
    />
  );
}

function FrameHeader({ className, ...props }: React.ComponentProps<"header">) {
  return (
    <header
      data-slot="frame-panel-header"
      className={cn(
        "flex flex-col gap-1 px-(--frame-panel-header-px) py-(--frame-panel-header-py)",
        className,
      )}
      {...props}
    />
  );
}

function FrameFooter({ className, ...props }: React.ComponentProps<"footer">) {
  return (
    <footer
      data-slot="frame-panel-footer"
      className={cn(
        "flex flex-col gap-1 px-(--frame-panel-footer-px) py-(--frame-panel-footer-py)",
        className,
      )}
      {...props}
    />
  );
}

export { Frame, FrameFooter, FrameHeader, FramePanel };
