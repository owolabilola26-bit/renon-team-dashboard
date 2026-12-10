import type { Config } from "tailwindcss";

const token = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: 'class',
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    // Added: without this, styles used only inside src/features/ were never generated.
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        page: token('page'),
        surface: token('surface'),
        raised: token('raised'),
        line: token('line'),
        ink: token('ink'),
        muted: token('muted'),
        accent: token('accent'),
        'on-accent': token('on-accent'),
        info: token('info'),
        primary: token('info'),
        'brand-blue': token('brand-blue'),
        danger: token('danger'),
        destructive: token('danger'),
        success: token('success'),
        background: "var(--background)",
        foreground: "var(--foreground)",
      },
      fontFamily: {
        sans: ['Poppins', 'system-ui', 'sans-serif'],
        pixel: ['"Renon Pixel Display"', 'Poppins', 'system-ui', 'sans-serif'],
      },
      borderRadius: { DEFAULT: '2px', md: '2px', lg: '2px' },
      boxShadow: { pixel: '4px 4px 0 0 rgb(var(--c-shadow))', 'pixel-sm': '3px 3px 0 0 rgb(var(--c-shadow))' },
    },
  },
  plugins: [],
};
export default config;
