/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FAF7F2',
        surface: '#FFFFFF',
        warm: '#F3EDE3',
        borderWarm: '#E8DFD3',
        charcoal: '#1B1917',
        mutedInk: '#6B6258',
        coral: {
          50: '#FFF4F0',
          100: '#FFE4DB',
          200: '#FFC5B3',
          400: '#FF784E',
          500: '#FF5A2A',
          600: '#E84417',
          700: '#C4320B',
        },
        leaf: '#1F7A4D',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 8px 30px rgba(27, 25, 23, 0.06)',
        card: '0 2px 12px rgba(27, 25, 23, 0.04)',
      },
    },
  },
  plugins: [],
};
