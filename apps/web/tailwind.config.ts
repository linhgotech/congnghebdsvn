import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#0F4C81',
          50: '#EFF6FF',
          100: '#DBEAFE',
          600: '#0F4C81',
          700: '#0B3A63',
          800: '#082C4C',
        },
        accent: {
          DEFAULT: '#D97706',
          50: '#FFFBEB',
          100: '#FEF3C7',
          600: '#D97706',
          700: '#B45309',
        },
        success: '#059669',
        warning: '#D97706',
        danger: '#DC2626',
        surface: '#FFFFFF',
        ink: '#0F172A',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        display: ['var(--font-jakarta)', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px) rotate(0deg)' },
          '50%': { transform: 'translateY(-5px) rotate(1.5deg)' },
        },
        waveHand: {
          '0%, 100%': { transform: 'rotate(0deg)' },
          '25%': { transform: 'rotate(14deg)' },
          '75%': { transform: 'rotate(-8deg)' },
        },
      },
      animation: {
        'float-slow': 'floatSlow 3.4s ease-in-out infinite',
        'wave-hand': 'waveHand 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
