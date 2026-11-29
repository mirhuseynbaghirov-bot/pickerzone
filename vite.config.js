import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

// Tailwind lives here too, so there is no separate tailwind or postcss config.
export default defineConfig({
  plugins: [react()],
  css: {
    postcss: {
      plugins: [
        tailwindcss({
          content: ['./index.html', './*.{ts,tsx}'],
          theme: {
            extend: {
              colors: {
                navy: { DEFAULT: '#0B1E4A', soft: '#0F2557' },
                accent: { DEFAULT: '#FF6B00', hover: '#F97316' },
                surface: '#FBF8F3',
              },
              fontFamily: {
                display: ['Fraunces', 'Georgia', 'serif'],
                sans: ['"Hanken Grotesk"', 'system-ui', 'sans-serif'],
              },
            },
          },
        }),
        autoprefixer(),
      ],
    },
  },
});
