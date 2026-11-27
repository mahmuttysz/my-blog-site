import React, { useState, useEffect, useRef } from 'react';
import { AlertTriangle, Trash2, X, Lock, Eye, EyeOff, ShieldAlert } from 'lucide-react';

export default function ConfirmModal({
    isOpen = false,
    onClose,
    onConfirm,
    title = 'İşlemi Onaylayın',
    message = 'Bu işlemi gerçekleştirmek istediğinize emin misiniz?',
    confirmText = 'Evet, Devam Et',
    cancelText = 'İptal',
    type = 'danger', // 'danger' | 'warning' | 'info'
    requirePassword = false,
    passwordPlaceholder = 'Yönetici şifrenizi girin...',
    errorMessage = '',
    loading = false,
}) {
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const passwordInputRef = useRef(null);

    useEffect(() => {
        if (isOpen) {
            setPassword('');
            setShowPassword(false);
            if (requirePassword) {
                setTimeout(() => {
                    passwordInputRef.current?.focus();
                }, 100);
            }
        }
    }, [isOpen, requirePassword]);

    // Handle ESC key
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && isOpen && !loading) {
                onClose?.();
            }
        };

        if (isOpen) {
            window.addEventListener('keydown', handleKeyDown);
        }
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, loading, onClose]);

    if (!isOpen) return null;

    const handleConfirm = (e) => {
        e?.preventDefault();
        if (requirePassword && !password.trim()) {
            return;
        }
        onConfirm?.(password);
    };

    const isDanger = type === 'danger';
    const isWarning = type === 'warning';

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
            {/* Modal Card */}
            <div
                className="bg-slate-900 border border-slate-700/80 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden p-6 text-slate-100 animate-in zoom-in-95 duration-150"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-start gap-4">
                    <div
                        className={`p-3 rounded-xl shrink-0 ${
                            isDanger
                                ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                                : isWarning
                                ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                : 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
                        }`}
                    >
                        {requirePassword ? (
                            <ShieldAlert className="w-6 h-6" />
                        ) : isDanger ? (
                            <Trash2 className="w-6 h-6" />
                        ) : (
                            <AlertTriangle className="w-6 h-6" />
                        )}
                    </div>

                    <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-white font-sans">{title}</h3>
                            <button
                                type="button"
                                disabled={loading}
                                onClick={onClose}
                                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="mt-2 text-sm text-slate-300 leading-relaxed font-sans whitespace-pre-line">
                            {message}
                        </div>
                    </div>
                </div>

                {/* Form for Password Protected Actions */}
                <form onSubmit={handleConfirm} className="mt-5">
                    {requirePassword && (
                        <div className="mb-4 p-3.5 rounded-xl bg-slate-950/60 border border-slate-800">
                            <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
                                <Lock className="w-3.5 h-3.5 text-site-accent" />
                                <span>Güvenlik Doğrulaması (Yönetici Şifresi) *</span>
                            </label>
                            <div className="relative">
                                <input
                                    ref={passwordInputRef}
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder={passwordPlaceholder}
                                    required
                                    disabled={loading}
                                    className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-100 text-sm focus:border-site-accent outline-none font-sans"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                                >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                            {errorMessage && (
                                <p className="mt-2 text-xs font-medium text-rose-400 animate-in fade-in">
                                    {errorMessage}
                                </p>
                            )}
                            <p className="mt-1.5 text-[11px] text-slate-400">
                                Bu kritik işlem veritabanı sıfırlaması içerdiğinden yönetici şifresi doğrulaması gerektirir.
                            </p>
                        </div>
                    )}

                    {/* Footer Buttons */}
                    <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                        <button
                            type="button"
                            disabled={loading}
                            onClick={onClose}
                            className="px-4 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-semibold transition-colors font-sans"
                        >
                            {cancelText}
                        </button>
                        <button
                            type="submit"
                            disabled={loading || (requirePassword && !password.trim())}
                            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 font-sans ${
                                isDanger
                                    ? 'bg-rose-500 hover:bg-rose-600 text-white shadow-lg shadow-rose-500/20'
                                    : isWarning
                                    ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-lg shadow-amber-500/20'
                                    : 'bg-site-accent hover:bg-site-accent-hover text-slate-950 shadow-lg shadow-site-accent/20'
                            } ${
                                loading || (requirePassword && !password.trim())
                                    ? 'opacity-50 cursor-not-allowed'
                                    : ''
                            }`}
                        >
                            {loading && (
                                <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                            )}
                            <span>{confirmText}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
