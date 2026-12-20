/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      // apple-design-motion §1 : l appui se voit au pointer-down. « colors »
      // transporte aussi « scale », pour que l enfoncement des boutons posé dans
      // index.css soit animé plutôt que sec (F5).
      transitionProperty: {
        colors: 'color, background-color, border-color, text-decoration-color, fill, stroke, scale',
      },
      // Ombre du cadre agrandi d'un Panel (F3-c), une par thème dans tokens.css.
      boxShadow: {
        elev: 'var(--ft-shadow-elev)',
      },
      colors: {
        // Voile sous la vue agrandie d'un Panel (F3-c).
        overlay: 'var(--ft-overlay)',
        // Valeurs dans src/theme/tokens.css (F1-a, palette du labo).
        bg: {
          DEFAULT: 'var(--ft-bg)',
          card: 'var(--ft-bg-card)',
          hover: 'var(--ft-bg-hover)',
        },
        // 33 endroits de src/ écrivent border-border/50 ou divide-border/40 (F157) :
        // avec un var() nu, Tailwind ne sait pas fabriquer la couleur et le trait
        // prenait celle du navigateur. Le plein reste la même teinte (tokens.test.js).
        border: {
          DEFAULT: 'rgb(var(--ft-border-rgb) / <alpha-value>)',
          hover: 'rgb(var(--ft-border-hover-rgb) / <alpha-value>)',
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
          // Les fonds *-bg suivent le thème (F3-a) ; aucun n'a de modificateur
          // d'opacité dans src/ (compté le 2026-11-22), d'où le var() nu.
          'positive-bg': 'var(--ft-positive-bg)',
          negative: 'rgb(var(--ft-negative-rgb) / <alpha-value>)',
          'negative-bg': 'var(--ft-negative-bg)',
          warning: 'rgb(var(--ft-warning-rgb) / <alpha-value>)',
          info: 'rgb(var(--ft-info-rgb) / <alpha-value>)',
          'info-bg': 'var(--ft-info-bg)',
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
        // Bandeau défilant (F3-e) : sombre dans les deux thèmes, cf. tokens.css.
        tape: {
          bg: 'var(--ft-tape-bg)',
          text: 'var(--ft-tape-text)',
          muted: 'var(--ft-tape-muted)',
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
