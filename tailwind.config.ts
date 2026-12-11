export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        paper: '#F6F4EF',
        ink: {
          DEFAULT: '#14201F',
          soft: '#4C5B59',
          mute: '#8A9694',
        },
        primary: {
          DEFAULT: '#0E3B3A',
          light: '#175B58',
          50: '#EAF3F1',
          100: '#D3E7E3',
        },
        mint: { DEFAULT: '#1F9D6B', soft: '#DDF3E8' },
        coral: { DEFAULT: '#E0553F', soft: '#FBE4DE' },
        amber: { DEFAULT: '#D98A12', soft: '#FDF0D5' },
        success: '#1F9D6B',
        danger: '#E0553F',
        line: '#E4E0D6',
      },
      fontFamily: {
        heading: ['Instrument Sans', 'sans-serif'],
        body: ['Instrument Sans', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 0 rgba(20,32,31,0.04), 0 8px 24px -12px rgba(20,32,31,0.12)',
      },
      animation: {
        'spin-slow': 'spin 20s linear infinite',
        rise: 'rise .5s ease both',
        float: 'float 7s ease-in-out infinite',
        'float-slow': 'float 11s ease-in-out infinite reverse',
        drift: 'drift 18s ease-in-out infinite',
      },
      keyframes: {
        spin: {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-14px)' } },
        drift: { '0%,100%': { transform: 'translate(0,0) scale(1)' }, '50%': { transform: 'translate(40px,-30px) scale(1.12)' } },
        rise: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
  ],
};
