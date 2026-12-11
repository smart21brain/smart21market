/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Palette taken from the reference: charcoal/black base + emerald-turquoise glow
        ink: {
          950: '#07090a',
          900: '#0b0f10',
          850: '#0e1415',
          800: '#121a1b',
          700: '#182223',
          600: '#223032',
          500: '#2e4144',
        },
        teal: {
          glow: '#2dd4bf',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e',
        },
        emerald: {
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Sora', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 24px rgba(45, 212, 191, 0.35)',
        'glow-lg': '0 0 48px rgba(45, 212, 191, 0.45)',
      },
      backgroundImage: {
        'teal-grad': 'linear-gradient(135deg, #14b8a6 0%, #2dd4bf 50%, #34d399 100%)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-400px 0' },
          '100%': { backgroundPosition: '400px 0' },
        },
        float: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-12px)' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.4s linear infinite',
        float: 'float 6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
