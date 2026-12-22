import * as React from "react"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { Loader2Icon } from "lucide-react";

const responsiveButtonSize =
  "h-(--button-height) px-(--button-padding-x) [--button-height:--spacing(12)] [--button-padding-x:--spacing(4.5)] md:[--button-height:--spacing(10)] md:[--button-padding-x:--spacing(3.5)]";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 px-3 whitespace-nowrap rounded-md not-in-data-[slot=button-group]:rounded-squircle-lg border border-transparent bg-clip-padding text-sm font-semibold tracking-wide outline-0 select-none shrink-0 transition touch-action-manipulation [-webkit-tap-highlight-color:transparent] group/button [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-invalid:outline-2 aria-invalid:outline-offset-2 aria-invalid:outline-destructive",
  {
    variants: {
      variant: {
        default:
          "text-shadow-xs text-shadow-primary-950/75 dark:text-shadow-primary-200/50 border-primary-950/90 dark:border-primary-900 bg-primary text-primary-foreground shadow-md shadow-primary/50 dark:shadow-background hover:bg-primary/90 not-disabled:inset-shadow-2xs not-disabled:inset-shadow-primary-200/30 dark:not-disabled:inset-shadow-2xs dark:not-disabled:inset-shadow-primary-200/80 [:active,[data-pressed]]:bg-primary/80 [:active,[data-pressed]]:inset-shadow-sm [:active,[data-pressed]]:inset-shadow-primary-800 dark:[:active,[data-pressed]]:inset-shadow-sm dark:[:active,[data-pressed]]:inset-shadow-primary-800 [:disabled,:active,[data-pressed]]:shadow-none",
        destructive:
          "border border-destructive/70 bg-red-100/75 text-red-700 shadow-md hover:bg-destructive/20 focus-visible:outline-destructive [:active,[data-pressed]]:bg-destructive/25 [:active,[data-pressed]]:inset-shadow-sm [:active,[data-pressed]]:inset-shadow-red-400/40 [:disabled,:active,[data-pressed]]:shadow-none dark:bg-destructive/5 dark:hover:border-destructive/75 dark:text-red-400 dark:hover:bg-destructive/4 dark:[:active,[data-pressed]]:bg-destructive/5 dark:[:active,[data-pressed]]:inset-shadow-neutral-950",
        primary:
          "text-shadow-xs text-shadow-primary-950/75 dark:text-shadow-primary-200/50 border-primary-950/90 dark:border-primary-900 bg-primary text-primary-foreground shadow-md shadow-primary/50 dark:shadow-background hover:bg-primary/90 not-disabled:inset-shadow-2xs not-disabled:inset-shadow-primary-200/30 dark:not-disabled:inset-shadow-2xs dark:not-disabled:inset-shadow-primary-200/80 [:active,[data-pressed]]:bg-primary/80 [:active,[data-pressed]]:inset-shadow-sm [:active,[data-pressed]]:inset-shadow-primary-800 dark:[:active,[data-pressed]]:inset-shadow-sm dark:[:active,[data-pressed]]:inset-shadow-primary-800 [:disabled,:active,[data-pressed]]:shadow-none",
        primary_gradient:
          "text-shadow-xs text-shadow-primary-950/75 dark:text-shadow-primary-200/50 border-primary-950/90 dark:border-primary-900 bg-primary text-primary-foreground shadow-md shadow-primary/50 dark:shadow-background hover:bg-primary/90 not-disabled:inset-shadow-2xs not-disabled:inset-shadow-primary-200/30 dark:not-disabled:inset-shadow-2xs dark:not-disabled:inset-shadow-primary-200/80 [:active,[data-pressed]]:bg-primary/80 [:active,[data-pressed]]:inset-shadow-sm [:active,[data-pressed]]:inset-shadow-primary-800 dark:[:active,[data-pressed]]:inset-shadow-sm dark:[:active,[data-pressed]]:inset-shadow-primary-800 [:disabled,:active,[data-pressed]]:shadow-none",
        outline:
          "border-border border-stronger-border bg-background shadow-md hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground [:active,[data-pressed]]:bg-muted/80 [:active,[data-pressed]]:inset-shadow-sm [:active,[data-pressed]]:inset-shadow-neutral-400/50 dark:[:active,[data-pressed]]:inset-shadow-neutral-950/80 [:disabled,:active,[data-pressed]]:shadow-none dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
        secondary:
          "border border-primary-700 bg-background text-primary-900 dark:text-primary-500 shadow-md hover:border-primary-600 hover:bg-primary-700/10 aria-expanded:bg-secondary aria-expanded:text-secondary-foreground [:active,[data-pressed]]:bg-primary-700/5 [:active,[data-pressed]]:inset-shadow-sm [:active,[data-pressed]]:inset-shadow-neutral-500/35 dark:[:active,[data-pressed]]:inset-shadow-neutral-950 [:disabled,:active,[data-pressed]]:shadow-none",
        ghost:
          "hover:bg-muted-background hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground [:active,[data-pressed]]:bg-muted dark:hover:bg-muted [:active,[data-pressed]]:bg-muted/90 [:active,[data-pressed]]:inset-shadow-sm [:active,[data-pressed]]:inset-shadow-neutral-400/40 dark:hover:bg-muted dark:[:active,[data-pressed]]:inset-shadow-neutral-950/80",
        link: "text-blue-700 underline underline-offset-4 transition-[color,text-underline-offset] hover:underline-offset-2 hover:text-blue-800 [:active,[data-pressed]]:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300 dark:[:active,[data-pressed]]:text-blue-200",
      },
      size: {
        default: [
          responsiveButtonSize,
          "[&_svg:not([class*='size-'])]:size-4 has-data-[icon=inline-start]:pl-3 has-data-[icon=inline-end]:pr-3 in-data-[slot=button-group]:rounded-[min(var(--radius-md),10px)]",
        ],
        sm: "h-9 gap-1.5 px-3 rounded-[min(var(--radius-md),10px)] [&_svg:not([class*='size-'])]:size-4 has-data-[icon=inline-start]:pl-2.5 has-data-[icon=inline-end]:pr-2.5 in-data-[slot=button-group]:rounded-md",
        lg: "h-11 gap-1.5 px-4 text-base [&_svg:not([class*='size-'])]:size-5 [&_svg]:stroke-[1.75] has-data-[icon=inline-start]:pl-3 has-data-[icon=inline-end]:pr-3 in-data-[slot=button-group]:rounded-[min(var(--radius-md),10px)]",
        icon: "h-(--button-size) w-(--button-size) [--button-size:--spacing(12)] md:[--button-size:--spacing(10)] [&_svg:not([class*='size-'])]:size-4",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  render?: useRender.RenderProp;
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, render, loading = false, children, ...props },
    ref
  ) =>
    useRender({
      defaultTagName: "button",
      render,
      ref,
      props: {
        ...props,
        className: cn(buttonVariants({ variant, size, className })),
        disabled: loading || props.disabled,
        children: loading ? (
          <div className="flex items-center justify-center gap-2">
            <Loader2Icon className="animate-spin" />
            {children}
          </div>
        ) : (
          children
        ),
      },
    })
);
Button.displayName = "Button";

export type ButtonWithTimerProps = ButtonProps & {
  initialInterval?: number;
  interval?: number;
};

const ButtonWithTimer = ({
  initialInterval,
  interval = 60,
  ...buttonProps
}: ButtonWithTimerProps) => {
  const [seconds, setSeconds] = React.useState(initialInterval ?? interval);
  const [isButtonDisabled, setIsButtonDisabled] = React.useState(true);

  React.useEffect(() => {
    let interval = undefined;
    if (seconds > 0) {
      interval = setInterval(() => {
        setSeconds((prevSeconds) => prevSeconds - 1);
      }, 1000);
    } else {
      setIsButtonDisabled(false);
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [seconds]);

  return (
    <div>
      <Button
        {...buttonProps}
        disabled={isButtonDisabled}
        onClick={async (e) => {
          await buttonProps.onClick?.(e);
          setSeconds(interval);
          setIsButtonDisabled(true);
        }}
      >
        {!!(seconds && isButtonDisabled) && (
          <div className="mr-2 flex items-center gap-1">
            <Loader2Icon className="animate-spin" />
            <span>{seconds}</span>
          </div>
        )}

        {buttonProps.children}
      </Button>
    </div>
  );
};

export { Button, buttonVariants, ButtonWithTimer };
