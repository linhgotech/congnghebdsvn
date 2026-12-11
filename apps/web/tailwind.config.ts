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
          DEFAULT: '#047857',
          50: '#ECFDF5',
          100: '#D1FAE5',
          500: '#10B981',
          600: '#047857',
          700: '#065F46',
          800: '#064E3B',
          900: '#032C22',
        },
        gold: {
          DEFAULT: '#D4A017',
          50: '#FFFBEB',
          100: '#FEF3C7',
          200: '#FDE68A',
          400: '#E5B94E',
          500: '#D4A017',
          600: '#B8860B',
          700: '#8A5E0F',
        },
        accent: {
          DEFAULT: '#D4A017',
          50: '#FFFBEB',
          100: '#FEF3C7',
          600: '#B8860B',
          700: '#8A5E0F',
        },
        ivory: {
          DEFAULT: '#FAF7F2',
          100: '#F5EFE4',
          200: '#EDE3D2',
        },
        success: '#059669',
        warning: '#D4A017',
        danger: '#DC2626',
        surface: '#FFFFFF',
        ink: '#0F1F18',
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
        sheenSweep: {
          '0%': { transform: 'translateX(-120%) skewX(-20deg)' },
          '100%': { transform: 'translateX(220%) skewX(-20deg)' },
        },
      },
      animation: {
        'float-slow': 'floatSlow 3.4s ease-in-out infinite',
        'sheen-sweep': 'sheenSweep 3.2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
