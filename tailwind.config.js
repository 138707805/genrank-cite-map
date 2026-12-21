/** @type {import('tailwindcss').Config} */
// 에디토리얼 팔레트: 종이톤 배경(paper) + 먹색 계열 글자(ink) + 단일 강조색(accent, 벽돌색)
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: { DEFAULT: '#f6f1e6', light: '#fbf8f2', dark: '#ece4d4' },
        ink: {
          50: '#faf7f0', 100: '#f2ece0', 200: '#e3dac8', 300: '#cfc3ad', 400: '#a89c86',
          500: '#736856', 600: '#5f564a', 700: '#47403a', 800: '#2f2a25', 900: '#1f1b17', 950: '#14110e',
        },
        accent: {
          50: '#fbf1ec', 100: '#f6ddd2', 200: '#ecb9a5', 300: '#df8f74', 400: '#cf6a4a',
          500: '#b9502f', 600: '#a24124', 700: '#8a3519', 800: '#6f2b15', 900: '#5a2412',
        },
      },
      fontFamily: {
        serif: ['"Noto Serif KR"', '"Nanum Myeongjo"', 'AppleMyungjo', 'Batang', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
