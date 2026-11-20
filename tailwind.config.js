/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Valeurs dans src/theme/tokens.css (F1-a, palette du labo).
        bg: {
          DEFAULT: 'var(--ft-bg)',
          card: 'var(--ft-bg-card)',
          hover: 'var(--ft-bg-hover)',
        },
        border: {
          DEFAULT: 'var(--ft-border)',
          hover: 'var(--ft-border-hover)',
        },
        text: {
          primary: 'var(--ft-text-primary)',
          secondary: 'var(--ft-text-secondary)',
          tertiary: 'var(--ft-text-tertiary)',
          disabled: 'var(--ft-text-disabled)',
        },
        // Les jetons sémantiques reçoivent des modificateurs d'opacité (/40, /10…) :
        // le motif rgb(var(--x-rgb) / <alpha-value>) les garde fonctionnels.
        semantic: {
          positive: 'rgb(var(--ft-positive-rgb) / <alpha-value>)',
          'positive-bg': '#003D2B',
          negative: 'rgb(var(--ft-negative-rgb) / <alpha-value>)',
          'negative-bg': '#3D0F1A',
          warning: 'rgb(var(--ft-warning-rgb) / <alpha-value>)',
          info: 'rgb(var(--ft-info-rgb) / <alpha-value>)',
          'info-bg': '#0F2A4D',
          premium: 'rgb(var(--ft-premium-rgb) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'var(--ft-accent)',
          bg: 'var(--ft-accent-bg)',
        },
        select: {
          DEFAULT: 'var(--ft-select)',
          bg: 'var(--ft-select-bg)',
        },
        sunset: {
          orange: '#FA8000',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['JetBrains Mono', 'IBM Plex Mono', 'monospace'],
      },
      fontSize: {
        'xxs': '10px',
        'xs': '11px',
        'sm': '12px',
        'base': '14px',
      },
      borderRadius: {
        'badge': '2px',
        'btn': '4px',
        'card': '6px',
      },
      spacing: {
        '4.5': '18px',
      },
    },
  },
  plugins: [],
};
