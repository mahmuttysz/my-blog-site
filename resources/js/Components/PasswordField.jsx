import React, { useState } from 'react';
import { Eye, EyeOff, Copy, Check, RefreshCw, Lock } from 'lucide-react';

export function generateStrongPassword(length = 16) {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnopqrstuvwxyz';
    const digits = '23456789';
    const symbols = '!@#$%^&*()-_=+';
    const all = upper + lower + digits + symbols;

    const getRandomInt = (max) => {
        if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
            const arr = new Uint32Array(1);
            window.crypto.getRandomValues(arr);
            return arr[0] % max;
        }
        return Math.floor(Math.random() * max);
    };

    const chars = [
        upper[getRandomInt(upper.length)],
        lower[getRandomInt(lower.length)],
        digits[getRandomInt(digits.length)],
        symbols[getRandomInt(symbols.length)],
    ];

    for (let i = chars.length; i < length; i++) {
        chars.push(all[getRandomInt(all.length)]);
    }

    // Fisher-Yates shuffle
    for (let i = chars.length - 1; i > 0; i--) {
        const j = getRandomInt(i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    return chars.join('');
}

export default function PasswordField({
    label,
    value,
    onChange,
    onGenerate,
    error,
    required = false,
    minLength,
    placeholder = '••••••••',
    autoComplete,
    showGenerator = false,
    showCopy = false,
    showIcon = false,
}) {
    const [visible, setVisible] = useState(false);
    const [copied, setCopied] = useState(false);

    const handleGenerate = () => {
        const pwd = generateStrongPassword(16);
        setVisible(true);
        if (onGenerate) {
            onGenerate(pwd);
        } else if (onChange) {
            onChange(pwd);
        }
    };

    const handleCopy = async () => {
        if (!value) return;
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // Clipboard API unavailable
        }
    };

    return (
        <div>
            {(label || showGenerator) && (
                <div className="flex items-center justify-between gap-2 mb-1.5">
                    {label && (
                        <label className="block text-sm font-medium text-slate-300">
                            {label}
                        </label>
                    )}
                    {showGenerator && (
                        <button
                            type="button"
                            onClick={handleGenerate}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-site-accent hover:underline"
                            title="Güçlü rastgele şifre oluştur"
                        >
                            <RefreshCw className="w-3 h-3" />
                            <span>Otomatik Oluştur</span>
                        </button>
                    )}
                </div>
            )}

            <div className="relative">
                {showIcon && (
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                )}
                <input
                    type={visible ? 'text' : 'password'}
                    required={required}
                    minLength={minLength}
                    autoComplete={autoComplete}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={placeholder}
                    className={`w-full ${showIcon ? 'pl-10' : 'pl-3.5'} ${showCopy ? 'pr-20' : 'pr-10'} py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm font-mono focus:outline-none focus:border-site-accent focus:ring-1 focus:ring-site-accent transition-all`}
                />
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    {showCopy && value && (
                        <button
                            type="button"
                            onClick={handleCopy}
                            className="p-1.5 rounded-md text-slate-400 hover:text-site-accent transition-colors"
                            title={copied ? 'Kopyalandı!' : 'Şifreyi Kopyala'}
                        >
                            {copied ? (
                                <Check className="w-4 h-4 text-emerald-400" />
                            ) : (
                                <Copy className="w-4 h-4" />
                            )}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => setVisible((v) => !v)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-site-accent transition-colors"
                        title={visible ? 'Şifreyi Gizle' : 'Şifreyi Göster'}
                        aria-label={visible ? 'Şifreyi Gizle' : 'Şifreyi Göster'}
                    >
                        {visible ? (
                            <EyeOff className="w-4 h-4" />
                        ) : (
                            <Eye className="w-4 h-4" />
                        )}
                    </button>
                </div>
            </div>

            {error && <p className="text-xs text-rose-400 mt-1">{error}</p>}
        </div>
    );
}
