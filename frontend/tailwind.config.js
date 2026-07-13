/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#000000",
          light: "#0b0c10"
        },
        secondary: {
          DEFAULT: "#ffffff",
          muted: "#94a3b8"
        },
        accent: {
          yellow: "#facc15",
          blue: "#3b82f6",
          red: "#ef4444",
          green: "#10b981"
        },
        border: {
          light: "rgba(255, 255, 255, 0.08)",
          glow: "rgba(59, 130, 246, 0.3)"
        }
      },
      fontFamily: {
        display: ["Inter", "sans-serif"],
        mono: ["SFMono-Regular", "Consolas", "Liberation Mono", "monospace"]
      },
      boxShadow: {
        premium: "0 8px 32px 0 rgba(0, 0, 0, 0.37)",
        glowBlue: "0 0 15px rgba(59, 130, 246, 0.25)",
        glowYellow: "0 0 15px rgba(250, 204, 21, 0.25)"
      }
    },
  },
  plugins: [],
}
