import type { ReactNode } from "react";

/**
 * Applies the plugin's styles to everything rendered inside it.
 * Never wrap care_fe's own markup (an override's `__base`) in it: the plugin's scoped
 * preflight and theme would restyle the host component.
 */
export function RadiologyScope({ children }: { children: ReactNode }) {
  return (
    <div className="radiology-container" style={{ display: "contents" }}>
      {children}
    </div>
  );
}
