/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { brand: { 50: '#faf6ec', 100: '#f3ead3', 200: '#e6d3a3', 300: '#d9bf84', 400: '#c9a96e', 500: '#b89558', 600: '#a8884a', 700: '#8a6f3b', 800: '#6d572f', 900: '#4f3e22' } },
      keyframes: {
        'fade-in': { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'none' } },
        'scale-in': { from: { opacity: '0', transform: 'scale(.95)' }, to: { opacity: '1', transform: 'none' } },
        'slide-down': { from: { opacity: '0', transform: 'translateY(-10px)' }, to: { opacity: '1', transform: 'none' } },
        marquee: { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } },
      },
      animation: { 'fade-in': 'fade-in .5s ease-out both', 'scale-in': 'scale-in .25s ease-out both', 'slide-down': 'slide-down .25s ease-out both', marquee: 'marquee 30s linear infinite' },
    },
  },
  plugins: [],
}
