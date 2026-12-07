import React, { useRef, useState, useEffect } from 'react';
import { escapeHtml, sanitizeLinkUrl, sanitizeRichHtml } from '../utils/sanitizeHtml';
import {
    Bold,
    Italic,
    Underline,
    Strikethrough,
    Heading2,
    Heading3,
    List,
    ListOrdered,
    Quote,
    AlignLeft,
    AlignCenter,
    AlignRight,
    Link as LinkIcon,
    Unlink,
    Code,
    RemoveFormatting,
    Minus,
    Code2,
    Eye,
} from 'lucide-react';

/**
 * RichTextEditor - A lightweight, zero-dependency rich text editor for email composing & replying.
 *
 * Props:
 * - value: string (HTML or raw text)
 * - onChange: (html: string) => void
 * - placeholder?: string
 * - minHeight?: string (default: '220px')
 */
export default function RichTextEditor({
    value = '',
    onChange,
    placeholder = 'E-posta mesajınızı buraya yazınız...',
    minHeight = '220px',
}) {
    const editorRef = useRef(null);
    const [isSourceMode, setIsSourceMode] = useState(false);
    const [sourceCode, setSourceCode] = useState(value);
    const isInternalChange = useRef(false);

    // Format plain text into HTML if needed and strip any unsafe tags/attributes
    const ensureHtml = (val) => {
        if (!val) return '';
        if (!/<[a-z][\s\S]*>/i.test(val)) {
            return val
                .split('\n\n')
                .map((para) => `<p>${escapeHtml(para).replace(/\n/g, '<br>')}</p>`)
                .join('');
        }
        return sanitizeRichHtml(val);
    };

    // Initialize content
    useEffect(() => {
        if (editorRef.current && !isInternalChange.current) {
            const formatted = ensureHtml(value);
            if (editorRef.current.innerHTML !== formatted) {
                editorRef.current.innerHTML = formatted;
            }
            setSourceCode(formatted);
        }
        isInternalChange.current = false;
    }, [value]);

    // Handle user input in visual mode
    const handleInput = () => {
        if (!editorRef.current) return;
        const html = editorRef.current.innerHTML;
        isInternalChange.current = true;
        setSourceCode(html);
        if (onChange) {
            // If empty (e.g. <p><br></p> or just <br>), normalize to empty string
            const cleaned = html === '<p><br></p>' || html === '<br>' ? '' : html;
            onChange(cleaned);
        }
    };

    // Execute standard execCommand
    const exec = (command, value = null) => {
        if (isSourceMode) return;
        if (editorRef.current) {
            editorRef.current.focus();
        }
        document.execCommand(command, false, value);
        handleInput();
    };

    // Prompt for link
    const handleAddLink = () => {
        if (isSourceMode) return;
        const selection = window.getSelection();
        const selectedText = selection ? selection.toString() : '';

        const url = window.prompt('Bağlantı adresi (URL) giriniz:', 'https://');
        if (url && url.trim() !== '' && url !== 'https://') {
            const safeUrl = sanitizeLinkUrl(url);
            if (!safeUrl) {
                return;
            }

            if (selectedText.length === 0) {
                const escapedUrl = escapeHtml(safeUrl);
                document.execCommand('insertHTML', false, `<a href="${escapedUrl}" target="_blank" rel="noopener noreferrer">${escapedUrl}</a>`);
            } else {
                document.execCommand('createLink', false, safeUrl);
            }
            handleInput();
        }
    };

    // Toggle between visual and source mode
    const toggleSourceMode = () => {
        if (isSourceMode) {
            const cleanSource = sanitizeRichHtml(sourceCode);
            if (editorRef.current) {
                editorRef.current.innerHTML = cleanSource;
            }
            setSourceCode(cleanSource);
            if (onChange) {
                onChange(cleanSource);
            }
            setIsSourceMode(false);
        } else {
            // Switching to source mode
            const currentHtml = editorRef.current ? editorRef.current.innerHTML : value;
            setSourceCode(currentHtml);
            setIsSourceMode(true);
        }
    };

    // Handle source code textarea changes
    const handleSourceChange = (e) => {
        const newHtml = e.target.value;
        setSourceCode(newHtml);
        isInternalChange.current = true;
        if (onChange) {
            onChange(newHtml);
        }
    };

    return (
        <div className="rounded-xl border border-site-border bg-site-bg overflow-hidden focus-within:border-site-accent/70 transition-colors">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center gap-0.5 p-1.5 border-b border-site-border bg-site-card/80 text-site-muted select-none">
                {/* Text Formatting */}
                <button
                    type="button"
                    onClick={() => exec('bold')}
                    title="Kalın (Ctrl+B)"
                    className="p-1.5 rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    <Bold className="w-4 h-4" />
                </button>
                <button
                    type="button"
                    onClick={() => exec('italic')}
                    title="İtalik (Ctrl+I)"
                    className="p-1.5 rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    <Italic className="w-4 h-4" />
                </button>
                <button
                    type="button"
                    onClick={() => exec('underline')}
                    title="Altı Çizili (Ctrl+U)"
                    className="p-1.5 rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    <Underline className="w-4 h-4" />
                </button>
                <button
                    type="button"
                    onClick={() => exec('strikeThrough')}
                    title="Üstü Çizili"
                    className="p-1.5 rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    <Strikethrough className="w-4 h-4" />
                </button>

                <div className="w-[1px] h-4 bg-site-border mx-1" />

                {/* Headings */}
                <button
                    type="button"
                    onClick={() => exec('formatBlock', '<h2>')}
                    title="Başlık 2"
                    className="p-1.5 rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    <Heading2 className="w-4 h-4" />
                </button>
                <button
                    type="button"
                    onClick={() => exec('formatBlock', '<h3>')}
                    title="Başlık 3"
                    className="p-1.5 rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    <Heading3 className="w-4 h-4" />
                </button>
                <button
                    type="button"
                    onClick={() => exec('formatBlock', '<p>')}
                    title="Paragraf (Normal Metin)"
                    className="px-1.5 py-1 text-[11px] font-semibold rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    P
                </button>

                <div className="w-[1px] h-4 bg-site-border mx-1" />

                {/* Lists & Quotes */}
                <button
                    type="button"
                    onClick={() => exec('insertUnorderedList')}
                    title="Madde İşaretli Liste"
                    className="p-1.5 rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    <List className="w-4 h-4" />
                </button>
                <button
                    type="button"
                    onClick={() => exec('insertOrderedList')}
                    title="Numaralı Liste"
                    className="p-1.5 rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    <ListOrdered className="w-4 h-4" />
                </button>
                <button
                    type="button"
                    onClick={() => exec('formatBlock', '<blockquote>')}
                    title="Alıntı Blok"
                    className="p-1.5 rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    <Quote className="w-4 h-4" />
                </button>

                <div className="w-[1px] h-4 bg-site-border mx-1" />

                {/* Alignment */}
                <button
                    type="button"
                    onClick={() => exec('justifyLeft')}
                    title="Sola Hizala"
                    className="p-1.5 rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    <AlignLeft className="w-4 h-4" />
                </button>
                <button
                    type="button"
                    onClick={() => exec('justifyCenter')}
                    title="Ortala"
                    className="p-1.5 rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    <AlignCenter className="w-4 h-4" />
                </button>
                <button
                    type="button"
                    onClick={() => exec('justifyRight')}
                    title="Sağa Hizala"
                    className="p-1.5 rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    <AlignRight className="w-4 h-4" />
                </button>

                <div className="w-[1px] h-4 bg-site-border mx-1" />

                {/* Link & Extras */}
                <button
                    type="button"
                    onClick={handleAddLink}
                    title="Bağlantı (Link) Ekle"
                    className="p-1.5 rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    <LinkIcon className="w-4 h-4" />
                </button>
                <button
                    type="button"
                    onClick={() => exec('unlink')}
                    title="Bağlantıyı Kaldır"
                    className="p-1.5 rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    <Unlink className="w-4 h-4" />
                </button>
                <button
                    type="button"
                    onClick={() => exec('insertHorizontalRule')}
                    title="Yatay Çizgi Ekle"
                    className="p-1.5 rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    <Minus className="w-4 h-4" />
                </button>
                <button
                    type="button"
                    onClick={() => exec('removeFormat')}
                    title="Biçimlendirmeyi Temizle"
                    className="p-1.5 rounded hover:bg-site-bg hover:text-site-text transition-colors"
                >
                    <RemoveFormatting className="w-4 h-4" />
                </button>

                {/* HTML Source Toggle */}
                <div className="ml-auto flex items-center gap-1">
                    <button
                        type="button"
                        onClick={toggleSourceMode}
                        title={isSourceMode ? 'Görsel Editöre Dön' : 'HTML Kaynak Kodunu Düzenle'}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                            isSourceMode
                                ? 'bg-site-accent/20 text-site-accent border border-site-accent/40 font-bold'
                                : 'hover:bg-site-bg hover:text-site-text text-site-muted'
                        }`}
                    >
                        {isSourceMode ? <Eye className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
                        <span>{isSourceMode ? 'Görsel' : 'HTML'}</span>
                    </button>
                </div>
            </div>

            {/* Editor Area */}
            {isSourceMode ? (
                <textarea
                    value={sourceCode}
                    onChange={handleSourceChange}
                    className="w-full p-4 text-xs font-mono bg-site-bg text-emerald-400 focus:outline-none resize-y"
                    style={{ minHeight }}
                    placeholder="HTML kaynak kodunu buraya giriniz..."
                />
            ) : (
                <div
                    ref={editorRef}
                    contentEditable
                    onInput={handleInput}
                    onBlur={handleInput}
                    data-placeholder={placeholder}
                    className="p-4 text-xs text-site-text focus:outline-none overflow-y-auto rich-text-canvas leading-relaxed"
                    style={{ minHeight, maxHeight: '360px' }}
                />
            )}

            {/* Custom styling for contentEditable area */}
            <style>{`
                .rich-text-canvas:empty:before {
                    content: attr(data-placeholder);
                    color: rgba(148, 163, 184, 0.5);
                    pointer-events: none;
                    display: block;
                }
                .rich-text-canvas h2 {
                    font-size: 1.15rem;
                    font-weight: 700;
                    margin-top: 0.75rem;
                    margin-bottom: 0.5rem;
                    color: #f8fafc;
                }
                .rich-text-canvas h3 {
                    font-size: 1rem;
                    font-weight: 600;
                    margin-top: 0.5rem;
                    margin-bottom: 0.35rem;
                    color: #f1f5f9;
                }
                .rich-text-canvas p {
                    margin-bottom: 0.5rem;
                }
                .rich-text-canvas ul {
                    list-style-type: disc;
                    padding-left: 1.25rem;
                    margin-bottom: 0.5rem;
                }
                .rich-text-canvas ol {
                    list-style-type: decimal;
                    padding-left: 1.25rem;
                    margin-bottom: 0.5rem;
                }
                .rich-text-canvas blockquote {
                    border-left: 3px solid #38bdf8;
                    padding-left: 0.75rem;
                    font-style: italic;
                    color: #94a3b8;
                    margin: 0.5rem 0;
                }
                .rich-text-canvas a {
                    color: #38bdf8;
                    text-decoration: underline;
                }
                .rich-text-canvas hr {
                    border: 0;
                    border-top: 1px solid rgba(255, 255, 255, 0.1);
                    margin: 0.75rem 0;
                }
            `}</style>
        </div>
    );
}
