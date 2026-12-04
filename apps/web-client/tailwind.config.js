/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#007AFF',
          hover: '#0071E3',
          active: '#0055D4',
          light: '#E5F1FF',
          tint: 'rgba(0, 122, 255, 0.1)',
          subtle: '#F0F6FF',
          border: 'rgba(0, 122, 255, 0.25)',
          foreground: '#FFFFFF',
        },
        apple: {
          blue: '#007AFF',
          blueHover: '#0071E3',
          blueDark: '#0055D4',
          bg: '#F5F5F7',
          surface: '#FFFFFF',
          label: '#1D1D1F',
          secondary: '#86868B',
          green: '#34C759',
          orange: '#FF9500',
          red: '#FF3B30',
          purple: '#AF52DE',
          indigo: '#5856D6',
        },
        brand: {
          50: '#F0F6FF',
          100: '#E1EFFF',
          500: '#007AFF',
          600: '#0071E3',
          700: '#0055D4',
        }
      },
      boxShadow: {
        '2xs': '0 1px 2px 0 rgba(0, 0, 0, 0.03)',
        'xs': '0 1px 3px 0 rgba(0, 0, 0, 0.05)',
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', '"SF Pro Display"', 'Helvetica Neue', 'sans-serif'],
      }
    },
  },
  plugins: [],
};
