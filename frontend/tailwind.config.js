/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#080B12',
          900: '#0A0F18',
          850: '#0D1420',
          800: '#111B29',
          750: '#162233',
          700: '#1B2A3D',
        },
        civic: {
          cyan: '#38BDF8',
          indigo: '#818CF8',
          green: '#34D399',
          amber: '#FBBF24',
          rose: '#FB7185',
        },
      },
      fontFamily: {
        sans: ['Geist', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['Geist Mono', 'SFMono-Regular', 'Consolas', 'monospace'],
      },
      boxShadow: {
        panel: '0 1px 0 0 rgba(255,255,255,0.03) inset, 0 24px 60px -32px rgba(0,0,0,0.85)',
        glow: '0 0 0 1px rgba(56,189,248,0.25), 0 0 32px -4px rgba(56,189,248,0.22)',
      },
      backgroundImage: {
        'panel-sheen':
          'linear-gradient(180deg, rgba(255,255,255,0.025) 0%, rgba(255,255,255,0) 36%)',
      },
      keyframes: {
        'pulse-ring': {
          '0%': { transform: 'scale(0.55)', opacity: '0.8' },
          '80%, 100%': { transform: 'scale(2.1)', opacity: '0' },
        },
        'scan-y': {
          '0%': { transform: 'translateY(-100%)', opacity: '0' },
          '12%': { opacity: '0.5' },
          '100%': { transform: 'translateY(700%)', opacity: '0' },
        },
        'data-dash': {
          to: { strokeDashoffset: '-240' },
        },
        'slow-spin': {
          to: { transform: 'rotate(360deg)' },
        },
        'float-soft': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        'pulse-ring': 'pulse-ring 2.8s cubic-bezier(0.16, 1, 0.3, 1) infinite',
        'scan-y': 'scan-y 7s linear infinite',
        'data-dash': 'data-dash 4s linear infinite',
        'slow-spin': 'slow-spin 32s linear infinite',
        'float-soft': 'float-soft 6s ease-in-out infinite',
        shimmer: 'shimmer 2s linear infinite',
      },
    },
  },
  plugins: [],
}
