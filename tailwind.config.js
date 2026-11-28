/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/services/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/store/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          blue: '#2B4788',
          deepBlue: '#1E3494',
          skyBlue: '#4A63CC',
          navy: '#1A1A2E',
          offWhite: '#F5F2EF',
          cta: '#FF6B35',
          ctaHover: '#FF7D47',
          success: '#0F9D58',
        }
      }
    },
  },
  plugins: [],
}
