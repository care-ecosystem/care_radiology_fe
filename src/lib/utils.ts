import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { toast as _toast, type ExternalToast } from "sonner";
import { ReactNode } from "react";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Keep this an `import` + wrapper: a bare `export { toast } from "sonner"`
// slips past the federation shared-module rewrite, bundles a private sonner
// with no <Toaster>, and plugin toasts never appear.
// No per-toast style/position here, so toasts render like care_fe's own.
export const toast = {
  error: (message: string | ReactNode, options: ExternalToast = {}) =>
    _toast.error(message, options),
  warning: (message: string | ReactNode, options: ExternalToast = {}) =>
    _toast.warning(message, options),
  success: (message: string | ReactNode, options: ExternalToast = {}) =>
    _toast.success(message, options),
};
