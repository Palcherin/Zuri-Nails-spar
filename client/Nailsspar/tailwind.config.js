/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
  // tailwind.config.js → theme.extend
colors: {
  blush: "#FFF5F8", rose: "#FDE7EE",
  plum: { DEFAULT: "#A63F5D", dark: "#7A2641" },
  ink: { DEFAULT: "#2B1B22", muted: "#7B6A72" },
  line: "#F9D5E0",
},
fontFamily: { serif: ["Playfair Display", "serif"], sans: ["Inter", "sans-serif"] },

}