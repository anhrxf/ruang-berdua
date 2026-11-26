import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-jakarta)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
      },
      colors: {
        cream: "#FBF9F6",
        sand: "#F3EFE8",
        ink: "#1E1D1B",
        muted: "#757069",
        line: "#EAE4DA",
        roseclay: "#D95D43",
        roseclayDark: "#B94831",
        blush: "#FDF0ED",
        sage: "#3B7A57",
        sageSoft: "#EEF6F1",
      },
      boxShadow: {
        soft: "0 4px 24px rgba(30, 29, 27, 0.05)",
        dock: "0 10px 30px rgba(30, 29, 27, 0.10)",
      },
    },
  },
  plugins: [],
};
export default config;
