'use client';

import React, { useEffect, useState } from 'react';

export default function ThemeToggle() {
  const [mounted, setMounted] = useState(false);
  const [theme, setTheme] = useState('dark');

  useEffect(() => {
    // Determine initial theme on client mount
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(currentTheme);
    setMounted(true);
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
  };

  if (!mounted) {
    return (
      <div 
        style={{ 
          width: '40px', 
          height: '40px', 
          borderRadius: '50%',
          border: '1px solid var(--border-color)',
          background: 'var(--bg-secondary)',
          opacity: 0
        }} 
      />
    );
  }

  return (
    <button
      onClick={toggleTheme}
      className="btn btn-secondary"
      style={{
        width: '40px',
        height: '40px',
        borderRadius: '50%',
        padding: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '1.2rem',
        cursor: 'pointer',
        border: '1px solid var(--border-color)',
        background: 'var(--bg-secondary)',
        transition: 'all 0.2s ease',
      }}
      title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
      aria-label="Toggle theme"
    >
      {theme === 'dark' ? '🌙' : '☀️'}
    </button>
  );
}
