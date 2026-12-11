/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // NDIO palette: deep navy base + logo blue accent (key names kept as 'teal' so existing classes still work)
        ink: {
          950: '#060a10',
          900: '#0a0f17',
          850: '#0d141d',
          800: '#111a25',
          700: '#17232f',
          600: '#212f3f',
          500: '#2e4258',
        },
        teal: {
          50: '#eef8ff',
          100: '#d9efff',
          200: '#b6e1fd',
          800: '#023a68',
          900: '#022b4d',
          glow: '#29a6ee',
          300: '#7fcdf8',
          400: '#29a6ee',
          500: '#0492de',
          600: '#0267b5',
          700: '#024a85',
        },
        emerald: {
          400: '#4fb8f5',
          500: '#1b9be8',
          600: '#0b7fcb',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Sora', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 24px rgba(4, 146, 222, 0.40)',
        'glow-lg': '0 0 48px rgba(4, 146, 222, 0.50)',
      },
      backgroundImage: {
        'teal-text': 'linear-gradient(135deg, #29a6ee 0%, #5cbdf5 50%, #9ad8fb 100%)',
        'teal-grad': 'linear-gradient(135deg, #0257a3 0%, #0276c9 55%, #0492de 100%)',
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
