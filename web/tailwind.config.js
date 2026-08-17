/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#0b0f14",
          900: "#111823",
          800: "#182233",
          700: "#22304a",
          600: "#324565",
        },
        accent: {
          500: "#3aa9ff",
          400: "#6bc0ff",
        },
        risk: {
          500: "#ef5b5b",
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
