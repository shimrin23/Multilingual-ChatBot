/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        sltb: {
          50: "#fdf2f3",
          100: "#fbe5e7",
          600: "#9e1c24",
          700: "#84151c",
          800: "#6d141a",
          900: "#5a1419",
        },
      },
      fontFamily: {
        sans: ['"Nirmala UI"', '"Iskoola Pota"', '"Segoe UI"', "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
