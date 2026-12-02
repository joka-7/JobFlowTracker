/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  // Dark variants follow `data-theme` on <html>, set from the user's choice or
  // the OS setting (src/utils/themeStore.js). The default 'media' strategy
  // would ignore that choice.
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {},
  },
  plugins: [],
}

