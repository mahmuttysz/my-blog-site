import { useEffect, useRef, useState } from 'react';
import { Loader2, RefreshCw, Sparkles, X } from 'lucide-react';
import CoverProviderField, { defaultModelIdentifier, TextModelField } from './CoverProviderField';

const steps = ['Konu', 'Makale', 'Kapak'];

const messageFrom = (error) => {
    const status = error?.response?.status;
    const data = error?.response?.data;

    if (status === 419) {
        return 'Oturum süresi doldu. Sayfayı yenileyip tekrar deneyin.';
    }

    if (typeof data?.message === 'string' && data.message !== '' && !data?.errors) {
        return data.message;
    }

    const first = data?.errors ? Object.values(data.errors)[0] : null;

    if (Array.isArray(first) && first[0]) {
        return first[0];
    }

    return 'İstek tamamlanamadı. Tekrar deneyin.';
};

export default function GenerateWizard({ open, adminPrefix, ai = { text: [], images: [] }, saving = false, saveError = '', onClose, onEdit, onSave }) {
    const openRef = useRef(open);
    const requestId = useRef(0);
    const abortRef = useRef(null);
    const [step, setStep] = useState(1);
    const [busy, setBusy] = useState(false);
    const [phase, setPhase] = useState('');
    const [error, setError] = useState('');
    const [hint, setHint] = useState('');
    const [topic, setTopic] = useState('');
    const [angle, setAngle] = useState('');
    const [article, setArticle] = useState(null);
    const [coverImage, setCoverImage] = useState('');
    const [coverModel, setCoverModel] = useState('');
    const [textProvider, setTextProvider] = useState('');
    const [textModel, setTextModel] = useState('');
    const [coverProvider, setCoverProvider] = useState('');
    const [coverModelChoice, setCoverModelChoice] = useState('');

    useEffect(() => {
        openRef.current = open;
    }, [open]);

    useEffect(() => {
        if (!open) {
            return undefined;
        }

        setStep(1);
        setPhase('');
        setError('');
        setHint('');
        setTopic('');
        setAngle('');
        setArticle(null);
        setCoverImage('');
        setCoverModel('');
        const images = ai.images || [];
        const textProviders = ai.text || [];
        const nextTextProvider = textProviders[0]?.slug || '';
        const nextTextModel = defaultModelIdentifier(textProviders[0]?.models);
        const nextProvider = images[0]?.slug || '';
        setTextProvider(nextTextProvider);
        setTextModel(nextTextModel);
        setCoverProvider(nextProvider);
        setCoverModelChoice(defaultModelIdentifier(images[0]?.models));
        suggest('', nextTextProvider, nextTextModel);

        return () => {
            abortRef.current?.abort();
        };
    }, [open]);

    const locked = busy || saving;

    async function run(nextPhase, request) {
        const id = requestId.current + 1;
        requestId.current = id;
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;
        setBusy(true);
        setPhase(nextPhase);
        setError('');

        try {
            const response = await request(controller.signal);

            if (!openRef.current || id !== requestId.current) {
                return null;
            }

            return response;
        } catch (requestError) {
            if (!openRef.current || id !== requestId.current || requestError?.code === 'ERR_CANCELED') {
                return null;
            }

            setError(messageFrom(requestError));

            return null;
        } finally {
            if (openRef.current && id === requestId.current) {
                setBusy(false);
            }
        }
    }

    async function suggest(nextHint, provider = textProvider, model = textModel) {
        const response = await run('topic', (signal) => window.axios.post(`/${adminPrefix}/blogs/generate/topic`, {
            hint: nextHint,
            provider,
            model,
        }, { signal }));

        if (!response) {
            return;
        }

        setTopic(response.data.topic || '');
        setAngle(response.data.angle || '');
        setStep(1);
    }

    async function writeArticle() {
        const response = await run('article', (signal) => window.axios.post(`/${adminPrefix}/blogs/generate/article`, {
            topic,
            angle,
            provider: textProvider,
            model: textModel,
        }, { signal }));

        if (!response) {
            return;
        }

        setArticle({
            ...response.data,
            tags: Array.isArray(response.data.tags) ? response.data.tags : [],
        });
        setCoverImage('');
        setCoverModel('');
        setStep(2);
    }

    async function createCover() {
        if (!article) {
            return;
        }

        setStep(3);
        const response = await run('cover', (signal) => window.axios.post(`/${adminPrefix}/blogs/generate/cover`, {
            title: article.title_tr,
            summary: article.summary_tr,
            content: article.content_tr,
            provider: coverProvider,
            model: coverModelChoice,
        }, { signal }));

        if (!response) {
            return;
        }

        setCoverImage(response.data.cover_image || '');
        setCoverModel(response.data.model || '');
    }

    const draft = article
        ? {
            ...article,
            cover_image: coverImage,
        }
        : null;

    if (!open) {
        return null;
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
            <div className="bg-site-card border border-site-border w-full max-w-3xl rounded-2xl shadow-2xl p-4 sm:p-6 overflow-y-auto max-h-[90vh]">
                <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-site-border">
                    <div>
                        <h3 className="font-sans font-bold text-white text-lg">Otomatik yazı</h3>
                        <p className="text-xs text-slate-400 mt-1">Seçili metin modeli yazıyı yazar, seçili görsel servisi kapağı üretir. Kayıt taslak olarak açılır.</p>
                    </div>
                    <button type="button" onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg" aria-label="Kapat">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="flex flex-wrap gap-2 mb-4">
                    {steps.map((label, index) => {
                        const number = index + 1;
                        const active = step === number;

                        return (
                            <span
                                key={label}
                                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                                    active
                                        ? 'bg-site-accent text-slate-950'
                                        : 'bg-slate-900 text-slate-400 border border-site-border'
                                }`}
                            >
                                {number}. {label}
                            </span>
                        );
                    })}
                </div>

                {(error || saveError) && (
                    <div className="mb-4 p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-sm text-rose-200">
                        {error || saveError}
                    </div>
                )}

                {step === 1 && (
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1.5" htmlFor="draft-hint">
                                Yönlendirme <span className="text-xs text-slate-400 font-normal">(isteğe bağlı)</span>
                            </label>
                            <input
                                id="draft-hint"
                                type="text"
                                value={hint}
                                maxLength={500}
                                disabled={locked}
                                onChange={(event) => setHint(event.target.value)}
                                placeholder="Örn. Laravel kuyrukları, gözlemlenebilirlik"
                                className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none"
                            />
                        </div>

                        <div className="p-4 rounded-xl border border-site-border bg-slate-900/60 min-h-24">
                            {busy ? (
                                <p className="inline-flex items-center gap-2 text-sm text-slate-300">
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>{phase === 'article' ? 'Makale yazılıyor…' : 'Konu seçiliyor…'}</span>
                                </p>
                            ) : (
                                <div className="space-y-2">
                                    <p className="text-base font-semibold text-white">{topic || 'Henüz konu yok.'}</p>
                                    {angle && <p className="text-sm text-slate-400">{angle}</p>}
                                </div>
                            )}
                        </div>

                        <TextModelField
                            providers={ai.text || []}
                            provider={textProvider}
                            model={textModel}
                            disabled={locked}
                            onProviderChange={(slug) => {
                                const next = (ai.text || []).find((item) => item.slug === slug);
                                setTextProvider(slug);
                                setTextModel(defaultModelIdentifier(next?.models));
                            }}
                            onModelChange={setTextModel}
                        />

                        <div className="flex flex-wrap items-center justify-end gap-3">
                            <button
                                type="button"
                                disabled={locked}
                                onClick={() => suggest(hint)}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-site-border text-slate-300 hover:text-white transition-colors text-sm font-medium disabled:opacity-50"
                            >
                                <RefreshCw className="w-4 h-4" />
                                <span>Yeniden öner</span>
                            </button>
                            <button
                                type="button"
                                disabled={locked || topic.trim() === ''}
                                onClick={writeArticle}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-site-accent text-slate-950 font-bold hover:bg-site-accent-hover transition-colors text-sm disabled:opacity-50"
                            >
                                <Sparkles className="w-4 h-4" />
                                <span>Bu konuyla yaz</span>
                            </button>
                        </div>
                    </div>
                )}

                {step === 2 && article && (
                    <div className="space-y-4">
                        {busy && (
                            <p className="inline-flex items-center gap-2 text-sm text-slate-300">
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Makale yazılıyor…</span>
                            </p>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Preview label="Başlık (TR)" value={article.title_tr} />
                            <Preview label="Başlık (EN)" value={article.title_en} />
                        </div>
                        <Preview label="Özet (TR)" value={article.summary_tr} />
                        <Preview label="Özet (EN)" value={article.summary_en} />
                        {article.tags.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                                {article.tags.map((tag) => (
                                    <span key={tag} className="px-2.5 py-1 text-xs font-mono rounded bg-site-accent/10 text-site-accent border border-site-accent/20">
                                        {tag}
                                    </span>
                                ))}
                            </div>
                        )}
                        <BodyPreview label="Türkçe gövde" value={article.content_tr} />
                        <BodyPreview label="İngilizce gövde" value={article.content_en} />
                        <div className="flex flex-wrap items-center justify-end gap-3">
                            <button
                                type="button"
                                disabled={locked}
                                onClick={() => setStep(1)}
                                className="px-4 py-2.5 rounded-lg border border-site-border text-slate-300 hover:text-white transition-colors text-sm font-medium disabled:opacity-50"
                            >
                                Geri
                            </button>
                            <button
                                type="button"
                                disabled={locked}
                                onClick={writeArticle}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-site-border text-slate-300 hover:text-white transition-colors text-sm font-medium disabled:opacity-50"
                            >
                                <RefreshCw className="w-4 h-4" />
                                <span>Yeniden yaz</span>
                            </button>
                            <CoverProviderField
                                providers={ai.images || []}
                                provider={coverProvider}
                                model={coverModelChoice}
                                disabled={locked}
                                onProviderChange={(slug) => {
                                    const next = (ai.images || []).find((item) => item.slug === slug);
                                    setCoverProvider(slug);
                                    setCoverModelChoice(defaultModelIdentifier(next?.models));
                                }}
                                onModelChange={setCoverModelChoice}
                            />
                            <button
                                type="button"
                                disabled={locked}
                                onClick={createCover}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-site-accent text-slate-950 font-bold hover:bg-site-accent-hover transition-colors text-sm disabled:opacity-50"
                            >
                                <span>Kapak üret</span>
                            </button>
                        </div>
                    </div>
                )}

                {step === 3 && draft && (
                    <div className="space-y-4">
                        <div className="rounded-xl border border-site-border bg-slate-900/60 overflow-hidden min-h-36 flex items-center justify-center">
                            {busy ? (
                                <p className="inline-flex items-center gap-2 p-6 text-sm text-slate-300">
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Kapak üretiliyor…</span>
                                </p>
                            ) : coverImage ? (
                                <div>
                                    <img src={coverImage} alt={draft.title_tr} className="w-full max-h-72 object-cover" />
                                    {coverModel && (
                                        <p className="px-3 py-2 text-xs text-slate-400 font-mono">{coverModel}</p>
                                    )}
                                </div>
                            ) : (
                                <p className="p-6 text-sm text-slate-400">Kapak yok. Metin taslağı yine de kaydedilebilir.</p>
                            )}
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-3">
                            <button
                                type="button"
                                disabled={locked}
                                onClick={() => setStep(2)}
                                className="px-4 py-2.5 rounded-lg border border-site-border text-slate-300 hover:text-white transition-colors text-sm font-medium disabled:opacity-50"
                            >
                                Geri
                            </button>
                            <button
                                type="button"
                                disabled={locked}
                                onClick={createCover}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-site-border text-slate-300 hover:text-white transition-colors text-sm font-medium disabled:opacity-50"
                            >
                                <RefreshCw className="w-4 h-4" />
                                <span>Yeniden üret</span>
                            </button>
                            <button
                                type="button"
                                disabled={locked}
                                onClick={() => onSave(draft)}
                                className="px-4 py-2.5 rounded-lg border border-site-border text-slate-300 hover:text-white transition-colors text-sm font-medium disabled:opacity-50"
                            >
                                {saving ? 'Kaydediliyor…' : 'Taslak kaydet'}
                            </button>
                            <button
                                type="button"
                                disabled={locked}
                                onClick={() => onEdit(draft)}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-site-accent text-slate-950 font-bold hover:bg-site-accent-hover transition-colors text-sm disabled:opacity-50"
                            >
                                <span>Formda düzenle</span>
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

function Preview({ label, value }) {
    return (
        <div>
            <p className="text-xs font-medium text-slate-400 mb-1">{label}</p>
            <p className="text-sm text-slate-100">{value}</p>
        </div>
    );
}

function BodyPreview({ label, value }) {
    return (
        <details className="rounded-xl border border-site-border bg-site-bg">
            <summary className="cursor-pointer px-3.5 py-2.5 text-sm font-medium text-slate-300">{label}</summary>
            <pre className="px-3.5 pb-3.5 max-h-48 overflow-y-auto whitespace-pre-wrap text-xs text-slate-300 font-mono">{value}</pre>
        </details>
    );
}
