import React, { useState, useEffect } from 'react';
import { Sun, Moon } from 'lucide-react';

export default function ThemeToggle({ className = '', showLabel = false }) {
    const [isDark, setIsDark] = useState(true);

    useEffect(() => {
        // Read current theme from DOM
        const checkDark = () => {
            const hasDarkClass = document.documentElement.classList.contains('dark');
            setIsDark(hasDarkClass);
        };

        checkDark();

        // Listen for storage changes in other tabs
        const handleStorage = (e) => {
            if (e.key === 'theme') {
                if (e.newValue === 'light') {
                    document.documentElement.classList.remove('dark');
                    setIsDark(false);
                } else {
                    document.documentElement.classList.add('dark');
                    setIsDark(true);
                }
            }
        };

        window.addEventListener('storage', handleStorage);
        return () => window.removeEventListener('storage', handleStorage);
    }, []);

    const toggleTheme = () => {
        const nextDark = !isDark;
        setIsDark(nextDark);

        if (nextDark) {
            document.documentElement.classList.add('dark');
            localStorage.setItem('theme', 'dark');
        } else {
            document.documentElement.classList.remove('dark');
            localStorage.setItem('theme', 'light');
        }
    };

    return (
        <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Açık Temaya Geç' : 'Koyu Temaya Geç'}
            title={isDark ? 'Açık Temaya Geç' : 'Koyu Temaya Geç'}
            className={`inline-flex items-center gap-2 p-2 rounded-lg border border-site-border bg-site-card hover:border-site-accent text-site-muted hover:text-site-text transition-all duration-200 select-none ${className}`}
        >
            {isDark ? (
                <Sun className="w-4 h-4 text-amber-400 hover:rotate-45 transition-transform duration-300" />
            ) : (
                <Moon className="w-4 h-4 text-sky-600 hover:-rotate-12 transition-transform duration-300" />
            )}
            {showLabel && (
                <span className="text-xs font-semibold font-sans">
                    {isDark ? 'Açık Tema' : 'Koyu Tema'}
                </span>
            )}
        </button>
    );
}
