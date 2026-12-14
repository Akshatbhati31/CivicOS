/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: {
          50: '#FAF9F6',
          100: '#F6F5F0',
          200: '#EFEDE7',
          300: '#E6E4DD',
        },
        ink: {
          950: '#F6F5F0',
          900: '#FFFFFF',
          850: '#FAF9F6',
          800: '#EFEDE7',
          700: '#E6E4DD',
        },
        charcoal: {
          950: '#141413',
          800: '#292524',
          600: '#57534E',
          400: '#78716C',
        },
        civic: {
          cyan: '#0D9488',
          teal: '#14B8A6',
          indigo: '#4F46E5',
          green: '#059669',
          amber: '#D97706',
          rose: '#E11D48',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        panel: '0 1px 2px rgba(20, 20, 19, 0.04), 0 8px 24px -12px rgba(20, 20, 19, 0.08)',
        'panel-lg': '0 4px 12px rgba(20, 20, 19, 0.05), 0 20px 44px -16px rgba(20, 20, 19, 0.12)',
        float: '0 8px 32px -8px rgba(20, 20, 19, 0.12), 0 1px 3px rgba(20, 20, 19, 0.06)',
      },
      backgroundImage: {
        'editorial-wash':
          'radial-gradient(60% 45% at 15% 0%, rgba(13, 148, 136, 0.07), transparent 70%), radial-gradient(50% 40% at 85% 10%, rgba(79, 70, 229, 0.04), transparent 70%)',
      },
    },
  },
  plugins: [],
}
