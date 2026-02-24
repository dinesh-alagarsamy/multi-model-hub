/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        gemini: {
          bg: '#f0f4f9',
          sidebar: '#f0f4f9',
          bubble: {
            user: '#e9eef6',
            ai: 'transparent'
          },
          border: '#dfe1e5',
          text: '#1f1f1f',
          accent: '#1a73e8'
        }
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
}
