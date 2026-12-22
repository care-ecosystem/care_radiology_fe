import type { ReactNode } from "react";

/**
 * Applies the plugin's styles to everything rendered inside it.
 * Never wrap care_fe's own markup (an override's `__base`) in it: the plugin's scoped
 * preflight and theme would restyle the host component.
 *
 * It renders a `display: contents` div, so it adds no layout box but is still a DOM
 * parent. `data-radiology-scope` marks it for `useHostSiblingsHidden`, which climbs out
 * of it to reach the host's markup.
 */
export function RadiologyScope({ children }: { children: ReactNode }) {
  return (
    <div
      className="radiology-container"
      style={{ display: "contents" }}
      data-radiology-scope=""
    >
      {children}
    </div>
  );
}
