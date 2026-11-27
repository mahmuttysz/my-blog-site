import React, { useState, useRef, useEffect } from 'react';
import { UploadCloud, Link as LinkIcon, Image as ImageIcon, X, Check, FileCheck } from 'lucide-react';

export default function ImageInput({
    label = 'Görsel',
    urlValue = '',
    fileValue = null,
    onUrlChange,
    onFileChange,
    accept = 'image/*',
    helperText = '',
    placeholder = 'https://... veya /images/...',
    aspectRatio = 'auto', // 'square' | 'banner' | 'auto'
}) {
    // Mode: 'url' or 'file'
    const [mode, setMode] = useState(fileValue ? 'file' : (urlValue ? 'url' : 'file'));
    const [previewUrl, setPreviewUrl] = useState('');
    const fileInputRef = useRef(null);

    // Update live preview when file changes
    useEffect(() => {
        if (fileValue instanceof File) {
            const objectUrl = URL.createObjectURL(fileValue);
            setPreviewUrl(objectUrl);
            return () => URL.revokeObjectURL(objectUrl);
        } else {
            setPreviewUrl('');
        }
    }, [fileValue]);

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0] || null;
        if (onFileChange) {
            onFileChange(file);
        }
    };

    const handleClearFile = (e) => {
        e.stopPropagation();
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
        if (onFileChange) {
            onFileChange(null);
        }
    };

    const currentDisplayImage = mode === 'file' && previewUrl ? previewUrl : urlValue;

    return (
        <div className="space-y-2 font-sans">
            {/* Header: Label & Mode Switch */}
            <div className="flex items-center justify-between gap-2">
                <label className="block text-sm font-medium text-slate-300">
                    {label}
                </label>

                {/* Segmented Switch (Dosya Yükle vs URL) */}
                <div className="inline-flex items-center p-0.5 rounded-lg bg-site-bg border border-site-border text-xs">
                    <button
                        type="button"
                        onClick={() => setMode('file')}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold transition-all select-none ${
                            mode === 'file'
                                ? 'bg-site-accent text-slate-950 font-bold shadow-sm'
                                : 'text-site-muted hover:text-site-text'
                        }`}
                    >
                        <UploadCloud className="w-3.5 h-3.5" />
                        <span>Dosya Yükle</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setMode('url')}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold transition-all select-none ${
                            mode === 'url'
                                ? 'bg-site-accent text-slate-950 font-bold shadow-sm'
                                : 'text-site-muted hover:text-site-text'
                        }`}
                    >
                        <LinkIcon className="w-3.5 h-3.5" />
                        <span>URL Gir</span>
                    </button>
                </div>
            </div>

            {/* Content Area Based on Mode */}
            {mode === 'url' ? (
                /* URL Input Mode */
                <div className="space-y-2">
                    <div className="flex gap-2.5 items-center">
                        <div className="relative flex-1">
                            <input
                                type="text"
                                value={urlValue || ''}
                                onChange={(e) => onUrlChange?.(e.target.value)}
                                placeholder={placeholder}
                                className="w-full pl-3.5 pr-8 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                            />
                            {urlValue && (
                                <button
                                    type="button"
                                    onClick={() => onUrlChange?.('')}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-0.5"
                                    title="Temizle"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                        {urlValue && (
                            <div className="w-12 h-10 rounded-lg overflow-hidden border border-site-border bg-slate-950 shrink-0 flex items-center justify-center">
                                <img
                                    src={urlValue}
                                    alt="Önizleme"
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                        e.target.style.display = 'none';
                                    }}
                                />
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                /* File Upload Mode */
                <div className="space-y-2">
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept={accept}
                        onChange={handleFileSelect}
                        className="sr-only"
                    />

                    {fileValue instanceof File ? (
                        /* Selected File Card */
                        <div className="p-3.5 rounded-xl border border-site-accent/40 bg-site-accent/5 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                {previewUrl ? (
                                    <img
                                        src={previewUrl}
                                        alt="Seçilen dosya"
                                        className="w-12 h-12 rounded-lg object-cover border border-site-accent/30 shrink-0 bg-slate-950"
                                    />
                                ) : (
                                    <div className="w-12 h-12 rounded-lg bg-site-accent/15 flex items-center justify-center text-site-accent shrink-0">
                                        <FileCheck className="w-6 h-6" />
                                    </div>
                                )}
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-white truncate">
                                        {fileValue.name}
                                    </p>
                                    <p className="text-xs text-site-muted">
                                        {(fileValue.size / 1024).toFixed(1)} KB • Yüklemeye hazır
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="px-2.5 py-1.5 rounded-lg border border-site-border text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                                >
                                    Değiştir
                                </button>
                                <button
                                    type="button"
                                    onClick={handleClearFile}
                                    className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 transition-colors"
                                    title="Seçimi Kaldır"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    ) : (
                        /* Empty Dropzone / Upload Trigger */
                        <div
                            onClick={() => fileInputRef.current?.click()}
                            className="p-4 rounded-xl border-2 border-dashed border-site-border hover:border-site-accent bg-site-bg/60 hover:bg-site-bg transition-all cursor-pointer flex flex-col sm:flex-row items-center justify-between gap-3 group"
                        >
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-xl bg-site-card border border-site-border group-hover:border-site-accent/40 text-site-accent transition-colors">
                                    <UploadCloud className="w-5 h-5" />
                                </div>
                                <div>
                                    <p className="text-xs font-semibold text-slate-200 group-hover:text-site-accent transition-colors">
                                        Bilgisayarınızdan dosya seçin
                                    </p>
                                    <p className="text-[11px] text-slate-400">
                                        PNG, JPG, WEBP, ICO veya SVG (Maks. 5 MB)
                                    </p>
                                </div>
                            </div>

                            {urlValue ? (
                                <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-[11px] text-site-muted">Mevcut:</span>
                                    <img
                                        src={urlValue}
                                        alt="Mevcut"
                                        className="w-8 h-8 rounded-md object-cover border border-slate-700 bg-slate-950"
                                        onError={(e) => {
                                            e.target.style.display = 'none';
                                        }}
                                    />
                                </div>
                            ) : (
                                <span className="px-3 py-1.5 rounded-lg bg-site-card border border-site-border text-xs font-medium text-slate-300 group-hover:text-white transition-colors">
                                    Gözat
                                </span>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* Helper Text */}
            {helperText && (
                <p className="text-xs text-slate-400 leading-normal">
                    {helperText}
                </p>
            )}
        </div>
    );
}
