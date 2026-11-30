/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        galaxy: {
          900: '#03061a',
          800: '#070d2e',
          700: '#0c1547',
          600: '#132066',
          500: '#1d3099',
        },
        royal: {
          50: '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#3b5bdb',
          600: '#2b4acf',
          700: '#1f3aa6',
          800: '#1a2f80',
          900: '#16265f',
        },
        gold: {
          200: '#f7e9b0',
          300: '#f0d878',
          400: '#e6c44a',
          500: '#d4af37',
          600: '#b8902a',
          700: '#8f6e1f',
        },
        accent: {
          cyan: '#22d3ee',
          teal: '#2dd4bf',
        },
        success: '#10b981',
        warning: '#f59e0b',
        error: '#ef4444',
      },
      fontFamily: {
        display: ['Orbitron', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      animation: {
        'pulse-glow': 'pulseGlow 2.4s ease-in-out infinite',
        'spin-slow': 'spin 18s linear infinite',
        'float': 'float 6s ease-in-out infinite',
        'scan': 'scan 3s ease-in-out infinite',
        'shimmer': 'shimmer 2.5s linear infinite',
      },
      keyframes: {
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 18px 4px rgba(255,255,255,0.55), 0 0 40px 10px rgba(212,175,55,0.25)' },
          '50%': { boxShadow: '0 0 30px 8px rgba(255,255,255,0.9), 0 0 60px 18px rgba(212,175,55,0.45)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        scan: {
          '0%, 100%': { transform: 'translateY(-100%)', opacity: '0.2' },
          '50%': { transform: 'translateY(100%)', opacity: '0.9' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
    },
  },
  plugins: [],
};
