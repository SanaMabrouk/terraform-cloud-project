import type { Config } from "tailwindcss";
import { nextui } from "@nextui-org/react";

const config: Config = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    // NextUI ships its component styles as Tailwind classes: Tailwind must scan them.
    "./node_modules/@nextui-org/theme/dist/**/*.{js,ts,jsx,tsx}",
  ],
  // Dark mode is driven by a "dark" class on <html> (set by next-themes), not by the OS setting.
  darkMode: "class",
  theme: {
    extend: {},
  },
  plugins: [nextui()],
};

export default config;
