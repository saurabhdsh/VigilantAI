import clsx from "clsx";

/**
 * Glass surface per ui.md — rounded-2xl, border, blur, inset highlight.
 * @param {"default" | "hero"} variant
 */
export function GlassPanel({ children, className, variant = "default", padding = "p-6" }) {
  return (
    <div
      className={clsx(
        "rounded-2xl border backdrop-blur-xl",
        variant === "hero"
          ? "border-cx-borderStrong bg-cx-raised/50 shadow-glassInset bg-gradient-to-br from-white/[0.045] to-transparent"
          : "border-cx-border bg-cx-panel/75 shadow-glassInset bg-gradient-to-br from-white/[0.035] to-transparent",
        padding,
        className
      )}
    >
      {children}
    </div>
  );
}
