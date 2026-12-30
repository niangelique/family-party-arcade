import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FFF8E7',
        ink: '#2D2A32',
        pastelYellow: '#FFE66D',
        babyBlue: '#A8D8EA',
        pastelPink: '#FFB6C1',
        lavender: '#D4BBFC',
        mintGreen: '#B8F2E6',
        coralRed: '#FF6B6B',
        arcadeGreen: '#52D681',
      },
      fontFamily: {
        pixel: ['var(--font-pixel)', 'monospace'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        pixel: '4px 4px 0px #2D2A32',
        'pixel-lg': '6px 6px 0px #2D2A32',
        'pixel-sm': '2px 2px 0px #2D2A32',
      },
    },
  },
  plugins: [],
};

export default config;
