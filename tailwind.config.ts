import type { Config } from "tailwindcss";

const config: Config = {
    content: [
        "./pages/**/*.{js,ts,jsx,tsx,mdx}",
        "./components/**/*.{js,ts,jsx,tsx,mdx}",
        "./app/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            colors: {
                ink: "var(--ink)",
                navy: "var(--navy)",
                gold: "var(--gold)",
                mist: "var(--mist)",
            },
            backgroundImage: {
                "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
                "gradient-conic":
                    "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
            },
            fontFamily: {
                sans: ["var(--font-sans)", "Figtree", "sans-serif"],
                display: ["var(--font-display)", "Libre Baskerville", "Georgia", "serif"],
                "serif-cn": ["var(--font-serif-cn)", "Noto Serif SC", "Songti SC", "serif"],
            },
            maxWidth: {
                measure: "72ch",
            },
        },
    },
    plugins: [],
};
export default config;
