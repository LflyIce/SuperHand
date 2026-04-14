/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        'page-bg': '#f5f7fa',
        'card': '#ffffff',
        primary: '#4f6ef7',
        'primary-hover': '#3b5de7',
        'title': '#1f2937',
        'body': '#6b7280',
        'muted': '#9ca3af',
        'border': '#e5e7eb',
        'table-head': '#f9fafb',
        'table-hover': '#f5f7fa',
        'row-border': '#f0f0f0',
        success: '#10b981',
        'success-bg': '#ecfdf5',
        danger: '#ef4444',
        'danger-bg': '#fef2f2',
        warning: '#f59e0b',
        'warning-bg': '#fffbeb',
        info: '#3b82f6',
        'info-bg': '#eff6ff',
      },
      fontFamily: {
        sans: ['system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
