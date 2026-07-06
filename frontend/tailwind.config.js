/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        cx: {
          void: "#040508",
          deep: "#080a10",
          surface: "#0c0f16",
          panel: "#10141d",
          raised: "#151a24",
          line: "rgba(148, 163, 184, 0.09)",
          border: "rgba(148, 163, 184, 0.11)",
          borderStrong: "rgba(148, 163, 184, 0.2)",
          fg: "#e8edf4",
          fgMuted: "#cbd5e1",
          fgDim: "#8b9cb0",
          accent: "#5ec8f2",
          accent2: "#9b8bd4",
          success: "#3ecf9b",
          warn: "#e8b84a",
          danger: "#f08984",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "system-ui",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        display: ["Outfit", "Inter", "system-ui", "sans-serif"],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      fontSize: {
        "2xs": ["0.625rem", { lineHeight: "0.875rem", letterSpacing: "0.2em" }],
      },
      boxShadow: {
        glassInset:
          "inset 0 1px 0 rgba(255, 255, 255, 0.05), inset 0 -1px 0 rgba(0, 0, 0, 0.15)",
        dock: "-12px 0 32px -8px rgba(0, 0, 0, 0.45)",
        innerSoft: "inset 0 2px 6px rgba(0, 0, 0, 0.22)",
        topHairline: "0 1px 0 0 rgba(255, 255, 255, 0.07)",
      },
      backgroundImage: {
        "mesh-radial":
          "radial-gradient(ellipse 80% 50% at 20% 40%, rgba(94, 200, 242, 0.08), transparent 50%), radial-gradient(ellipse 60% 40% at 80% 60%, rgba(155, 139, 212, 0.06), transparent 50%)",
        "grid-faint":
          "linear-gradient(rgba(148, 163, 184, 0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(148, 163, 184, 0.04) 1px, transparent 1px)",
      },
      backgroundSize: {
        grid: "56px 56px",
      },
      transitionTimingFunction: {
        smooth: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      animation: {
        "fade-in": "fadeIn 0.22s ease-out forwards",
        "pipeline-scan": "pipelineScan 2.4s ease-in-out infinite",
        "pipeline-shimmer": "pipelineShimmer 2.8s linear infinite",
        "pipeline-glow": "pipelineGlow 2s ease-in-out infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        pipelineScan: {
          "0%, 100%": { transform: "translateY(-120%)", opacity: "0" },
          "15%": { opacity: "0.85" },
          "50%": { transform: "translateY(120%)", opacity: "0.65" },
          "85%": { opacity: "0.85" },
        },
        pipelineShimmer: {
          "0%": { backgroundPosition: "200% 50%" },
          "100%": { backgroundPosition: "-200% 50%" },
        },
        pipelineGlow: {
          "0%, 100%": { opacity: "0.45", filter: "blur(28px)" },
          "50%": { opacity: "0.95", filter: "blur(36px)" },
        },
      },
    },
  },
  plugins: [],
};
