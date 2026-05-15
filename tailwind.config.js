/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: '#0A0E14',
          card: '#131820',
          hover: '#1C2330',
        },
        border: {
          DEFAULT: '#1F2937',
          hover: '#2D3548',
        },
        text: {
          primary: '#E5E9F0',
          secondary: '#8B95A7',
          tertiary: '#5A6478',
          disabled: '#3A4252',
        },
        semantic: {
          positive: '#00D395',
          'positive-bg': '#003D2B',
          negative: '#FF3B5C',
          'negative-bg': '#3D0F1A',
          warning: '#FFB800',
          info: '#2D7FF9',
          'info-bg': '#0F2A4D',
          premium: '#8B5CF6',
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
