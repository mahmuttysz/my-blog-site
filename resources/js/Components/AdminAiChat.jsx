import { useEffect, useRef, useState } from 'react';
import { Link } from '@inertiajs/react';
import { AlertCircle, Archive, ArchiveRestore, History, Loader2, Send, Sparkles, SquarePen, X } from 'lucide-react';
import { formatSiteDateTime } from '../utils/date';

const storageKey = 'admin-ai-chat';

const messageFrom = (error) => {
    const status = error?.response?.status;
    const data = error?.response?.data;

    if (status === 419) {
        return 'Oturum süresi doldu. Sayfayı yenileyip tekrar deneyin.';
    }

    if (status === 429) {
        return 'Çok sık istek gönderildi. Bir dakika sonra tekrar deneyin.';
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

const readStored = () => {
    try {
        const raw = sessionStorage.getItem(storageKey);

        if (!raw) {
            return null;
        }

        const parsed = JSON.parse(raw);

        if (!parsed || typeof parsed !== 'object') {
            return null;
        }

        const messages = Array.isArray(parsed.messages)
            ? parsed.messages
                .filter((message) => (
                    message
                    && (message.role === 'user' || message.role === 'assistant')
                    && typeof message.content === 'string'
                    && message.content !== ''
                ))
                .slice(-24)
                .map((message) => ({
                    role: message.role,
                    content: message.content,
                    providerName: typeof message.providerName === 'string' ? message.providerName : '',
                    model: typeof message.model === 'string' ? message.model : '',
                }))
            : [];

        return {
            provider: typeof parsed.provider === 'string' ? parsed.provider : '',
            model: typeof parsed.model === 'string' ? parsed.model : '',
            messages,
            conversationId: Number.isInteger(parsed.conversationId) ? parsed.conversationId : null,
            archived: parsed.archived === true,
            title: typeof parsed.title === 'string' ? parsed.title : '',
        };
    } catch {
        return null;
    }
};

const payloadMessages = (items) => items.map((message) => ({
    role: message.role,
    content: message.content,
    provider_name: message.providerName || null,
    model: message.model || null,
}));

const writeStored = (selection, messages, chat = {}) => {
    sessionStorage.setItem(storageKey, JSON.stringify({
        provider: selection.provider,
        model: selection.model,
        conversationId: chat.conversationId ?? null,
        archived: chat.archived === true,
        title: chat.title || '',
        messages: messages.map((message) => ({
            role: message.role,
            content: message.content,
            providerName: message.providerName || '',
            model: message.model || '',
        })),
    }));
};

const defaultSelection = (providers) => {
    const provider = providers[0];

    if (!provider) {
        return { provider: '', model: '' };
    }

    const model = provider.models.find((item) => item.is_default)?.identifier || provider.models[0]?.identifier || '';

    return { provider: provider.slug, model };
};

const selectionIsAvailable = (providers, selection) => providers.some((provider) => (
    provider.slug === selection.provider
    && provider.models.some((model) => model.identifier === selection.model)
));

const optionValue = (slug, identifier) => `${slug}:::${identifier}`;

const parseOption = (value) => {
    const index = value.indexOf(':::');

    return {
        provider: value.slice(0, index),
        model: value.slice(index + 3),
    };
};

function ChatGroup({ heading, items, empty, currentId, organizing, onOpen, onToggle }) {
    return (
        <section className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-300">{heading}</h3>
            {items.length === 0 && (
                <p className="rounded-xl border border-dashed border-site-border px-3 py-4 text-sm text-slate-400">{empty}</p>
            )}
            {items.map((chat) => {
                const archived = Boolean(chat.archived_at);

                return (
                    <div
                        key={chat.id}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${
                            chat.id === currentId ? 'border-site-accent bg-site-accent/10' : 'border-site-border bg-site-bg'
                        }`}
                    >
                        <button
                            type="button"
                            onClick={() => onOpen(chat.id)}
                            className="min-w-0 flex-1 text-left"
                        >
                            <span className="block truncate text-sm font-medium text-white">{chat.title}</span>
                            <span className="mt-0.5 block text-[11px] text-slate-400">{formatSiteDateTime(chat.updated_at)}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => onToggle(chat)}
                            disabled={organizing}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-white disabled:opacity-40"
                            aria-label={archived ? 'Arşivden çıkar' : 'Sohbeti arşivle'}
                            title={archived ? 'Arşivden çıkar' : 'Sohbeti arşivle'}
                        >
                            {archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                        </button>
                    </div>
                );
            })}
        </section>
    );
}

export default function AdminAiChat({ adminPrefix }) {
    const stored = useRef(readStored());
    const alive = useRef(true);
    const modelRequest = useRef(0);
    const threadRef = useRef(null);
    const inputRef = useRef(null);
    const [open, setOpen] = useState(false);
    const [providers, setProviders] = useState([]);
    const [keysUnreadable, setKeysUnreadable] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [loadingModels, setLoadingModels] = useState(false);
    const [modelAttempt, setModelAttempt] = useState(0);
    const [loadError, setLoadError] = useState('');
    const [selection, setSelection] = useState(() => ({
        provider: stored.current?.provider || '',
        model: stored.current?.model || '',
    }));
    const [messages, setMessages] = useState(() => stored.current?.messages || []);
    const [conversationId, setConversationId] = useState(() => stored.current?.conversationId ?? null);
    const [archived, setArchived] = useState(() => stored.current?.archived === true);
    const [title, setTitle] = useState(() => stored.current?.title || '');
    const [draft, setDraft] = useState('');
    const [busy, setBusy] = useState(false);
    const [organizing, setOrganizing] = useState(false);
    const [error, setError] = useState('');
    const [historyOpen, setHistoryOpen] = useState(false);
    const [chats, setChats] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyError, setHistoryError] = useState('');

    useEffect(() => () => {
        alive.current = false;
    }, []);

    useEffect(() => {
        writeStored(selection, messages, { conversationId, archived, title });
    }, [selection, messages, conversationId, archived, title]);

    useEffect(() => {
        if (!open) {
            return undefined;
        }

        const onKey = (event) => {
            if (event.key !== 'Escape') {
                return;
            }

            if (historyOpen) {
                setHistoryOpen(false);

                return;
            }

            setOpen(false);
        };

        window.addEventListener('keydown', onKey);
        inputRef.current?.focus();

        return () => window.removeEventListener('keydown', onKey);
    }, [open, historyOpen]);

    useEffect(() => {
        if (!open) {
            return;
        }

        const node = threadRef.current;

        if (node) {
            node.scrollTop = node.scrollHeight;
        }
    }, [open, messages, busy, error]);

    useEffect(() => {
        if (!open || loaded) {
            return undefined;
        }

        const requestId = modelRequest.current + 1;
        modelRequest.current = requestId;
        const controller = new AbortController();
        setLoadingModels(true);
        setLoadError('');

        window.axios.get(`/${adminPrefix}/ai-chat/models`, { signal: controller.signal })
            .then((response) => {
                if (!alive.current || modelRequest.current !== requestId) {
                    return;
                }

                const list = Array.isArray(response.data?.providers) ? response.data.providers : [];
                setProviders(list);
                setKeysUnreadable(response.data?.keys_unreadable === true);
                setLoaded(true);
                setSelection((current) => (selectionIsAvailable(list, current) ? current : defaultSelection(list)));
            })
            .catch((requestError) => {
                if (!alive.current || modelRequest.current !== requestId || requestError?.code === 'ERR_CANCELED') {
                    return;
                }

                setLoadError(messageFrom(requestError));
            })
            .finally(() => {
                if (alive.current && modelRequest.current === requestId) {
                    setLoadingModels(false);
                }
            });

        return () => controller.abort();
    }, [open, loaded, adminPrefix, modelAttempt]);

    const canSend = draft.trim() !== '' && !busy && selection.provider !== '' && selection.model !== '';

    async function send(event) {
        event.preventDefault();

        const text = draft.trim();

        if (!text || busy || selection.provider === '' || selection.model === '') {
            return;
        }

        const history = messages.map(({ role, content }) => ({ role, content }));
        const outgoing = [...messages, { role: 'user', content: text }];

        setMessages(outgoing);
        setDraft('');
        setError('');
        setBusy(true);

        try {
            const response = await window.axios.post(`/${adminPrefix}/ai-chat`, {
                chat_id: conversationId,
                provider: selection.provider,
                model: selection.model,
                messages: payloadMessages([...history, { role: 'user', content: text }]),
            }, { timeout: 130000 });

            const reply = response.data?.reply;

            if (typeof reply !== 'string' || reply.trim() === '') {
                throw new Error('empty');
            }

            const savedChat = response.data?.chat;
            const next = [...outgoing, {
                role: 'assistant',
                content: reply,
                providerName: response.data?.provider_name || '',
                model: response.data?.model || selection.model,
            }];
            const nextChat = {
                conversationId: savedChat?.id ?? conversationId,
                archived: false,
                title: savedChat?.title || title,
            };

            writeStored(selection, next, nextChat);

            if (alive.current) {
                setMessages(next);
                setConversationId(nextChat.conversationId);
                setTitle(nextChat.title);
                setArchived(false);
            }
        } catch (requestError) {
            if (requestError?.code === 'ERR_CANCELED') {
                return;
            }

            writeStored(selection, messages, { conversationId, archived, title });

            if (alive.current) {
                setMessages(messages);
                setDraft(text);
                setError(messageFrom(requestError));
            }
        } finally {
            if (alive.current) {
                setBusy(false);
                inputRef.current?.focus();
            }
        }
    }

    async function loadChats(quiet = false) {
        if (!quiet) {
            setHistoryLoading(true);
        }

        setHistoryError('');

        try {
            const response = await window.axios.get(`/${adminPrefix}/ai-chat/conversations`);

            if (!alive.current) {
                return;
            }

            setChats(Array.isArray(response.data?.chats) ? response.data.chats : []);
        } catch (requestError) {
            if (alive.current) {
                setHistoryError(messageFrom(requestError));
            }
        } finally {
            if (alive.current) {
                setHistoryLoading(false);
            }
        }
    }

    function showHistory() {
        setHistoryOpen(true);
        loadChats();
    }

    async function openSavedChat(id) {
        setOrganizing(true);
        setHistoryError('');

        try {
            const response = await window.axios.get(`/${adminPrefix}/ai-chat/conversations/${id}`);
            const chat = response.data?.chat;

            if (!alive.current || !chat) {
                return;
            }

            const nextMessages = Array.isArray(chat.messages)
                ? chat.messages.map((message) => ({
                    role: message.role,
                    content: message.content,
                    providerName: message.provider_name || '',
                    model: message.model || '',
                }))
                : [];

            setConversationId(chat.id);
            setTitle(chat.title || '');
            setArchived(Boolean(chat.archived_at));
            setMessages(nextMessages);
            setSelection((current) => {
                const next = { provider: chat.provider || '', model: chat.model || '' };

                return selectionIsAvailable(providers, next) ? next : current;
            });
            setDraft('');
            setError('');
            setHistoryOpen(false);
        } catch (requestError) {
            if (alive.current) {
                setHistoryError(messageFrom(requestError));
            }
        } finally {
            if (alive.current) {
                setOrganizing(false);
            }
        }
    }

    async function toggleArchive(chat) {
        setOrganizing(true);
        setHistoryError('');

        try {
            const action = chat.archived_at ? 'restore' : 'archive';
            const response = await window.axios.post(`/${adminPrefix}/ai-chat/conversations/${chat.id}/${action}`);
            const saved = response.data?.chat;

            if (!alive.current) {
                return;
            }

            if (saved && saved.id === conversationId) {
                setArchived(Boolean(saved.archived_at));
            }

            await loadChats(true);
        } catch (requestError) {
            if (alive.current) {
                setHistoryError(messageFrom(requestError));
            }
        } finally {
            if (alive.current) {
                setOrganizing(false);
            }
        }
    }

    async function startNewChat() {
        if (busy || organizing || (messages.length === 0 && !conversationId)) {
            return;
        }

        setOrganizing(true);
        setError('');

        try {
            if (conversationId && !archived) {
                await window.axios.post(`/${adminPrefix}/ai-chat/conversations/${conversationId}/archive`);
            } else if (!conversationId && messages.length > 0) {
                await window.axios.post(`/${adminPrefix}/ai-chat/conversations`, {
                    provider: selection.provider || null,
                    model: selection.model || null,
                    messages: payloadMessages(messages),
                });
            }

            if (!alive.current) {
                return;
            }

            setConversationId(null);
            setArchived(false);
            setTitle('');
            setMessages([]);
            setDraft('');
            setHistoryOpen(false);
        } catch (requestError) {
            if (alive.current) {
                setError(messageFrom(requestError));
            }
        } finally {
            if (alive.current) {
                setOrganizing(false);
            }
        }
    }

    const activeChats = chats.filter((chat) => !chat.archived_at);
    const archivedChats = chats.filter((chat) => chat.archived_at);
    const canStartNewChat = !busy && !organizing && (messages.length > 0 || conversationId);

    return (
        <>
            {open && (
                <button
                    type="button"
                    className="fixed inset-0 z-[55] bg-black/40"
                    aria-label="AI panelini kapat"
                    onClick={() => setOpen(false)}
                />
            )}

            <aside
                className={`fixed inset-y-0 right-0 z-[60] flex h-dvh w-full max-w-[28rem] flex-col border-l border-site-border bg-site-card shadow-2xl transition-transform duration-200 ${
                    open ? 'translate-x-0' : 'pointer-events-none translate-x-full'
                }`}
                aria-hidden={!open}
                inert={!open}
                role="dialog"
                aria-label="AI asistan"
            >
                <div className="flex items-center justify-between gap-3 border-b border-site-border px-4 py-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-site-accent/15 text-site-accent">
                            <Sparkles className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                            <div className="text-sm font-bold text-white">AI Asistan</div>
                            <div className="truncate text-xs text-slate-400">
                                {title || 'Yeni sohbet'}{archived ? ' · Arşiv' : ''}
                            </div>
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                        <button
                            type="button"
                            onClick={showHistory}
                            disabled={organizing || busy}
                            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border text-slate-400 hover:text-white disabled:opacity-40 ${
                                historyOpen ? 'border-site-accent text-site-accent' : 'border-transparent hover:border-site-border'
                            }`}
                            aria-label="Sohbet arşivi"
                            title="Sohbet arşivi"
                            aria-pressed={historyOpen}
                        >
                            <History className="h-4 w-4" />
                        </button>
                        <button
                            type="button"
                            onClick={startNewChat}
                            disabled={!canStartNewChat}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-slate-400 hover:border-site-border hover:text-white disabled:opacity-40"
                            aria-label={conversationId && !archived && messages.length > 0 ? 'Arşivle ve yeni sohbet aç' : 'Yeni sohbet'}
                            title={conversationId && !archived && messages.length > 0 ? 'Arşivle ve yeni sohbet aç' : 'Yeni sohbet'}
                        >
                            {organizing ? <Loader2 className="h-4 w-4 animate-spin" /> : <SquarePen className="h-4 w-4" />}
                        </button>
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-slate-400 hover:border-site-border hover:text-white"
                            aria-label="Paneli kapat"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                </div>

                {!historyOpen && (
                <div className="border-b border-site-border px-4 py-3">
                    <label htmlFor="admin-ai-model" className="mb-1.5 block text-xs font-semibold text-slate-300">
                        Model
                    </label>
                    {loadingModels && (
                        <div className="flex items-center gap-2 text-sm text-slate-400">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Modeller yükleniyor</span>
                        </div>
                    )}
                    {!loadingModels && loadError !== '' && (
                        <div className="flex items-start justify-between gap-3 text-sm text-rose-300">
                            <div className="flex items-start gap-2">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                                <span>{loadError}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setModelAttempt((attempt) => attempt + 1)}
                                className="shrink-0 font-semibold text-site-accent hover:underline"
                            >
                                Tekrar dene
                            </button>
                        </div>
                    )}
                    {!loadingModels && loadError === '' && loaded && providers.length === 0 && (
                        <p className="text-sm text-slate-300">
                            {keysUnreadable
                                ? 'Kayıtlı API anahtarları okunamadı. '
                                : 'Kullanılabilir metin modeli yok. '}
                            <Link href={`/${adminPrefix}/ai-settings`} className="font-semibold text-site-accent hover:underline">
                                AI Ayarları
                            </Link>
                            {keysUnreadable
                                ? ' sayfasından anahtarları yeniden kaydedin.'
                                : ' sayfasından bir servis açın.'}
                        </p>
                    )}
                    {!loadingModels && providers.length > 0 && (
                        <select
                            id="admin-ai-model"
                            value={optionValue(selection.provider, selection.model)}
                            onChange={(event) => setSelection(parseOption(event.target.value))}
                            disabled={busy}
                            className="w-full rounded-lg border border-site-border bg-site-bg px-3 py-2 text-sm text-site-text"
                        >
                            {providers.map((provider) => (
                                <optgroup key={provider.slug} label={provider.name}>
                                    {provider.models.map((model) => (
                                        <option key={`${provider.slug}-${model.identifier}`} value={optionValue(provider.slug, model.identifier)}>
                                            {provider.name} · {model.identifier}{model.is_default ? ' · varsayılan' : ''}
                                        </option>
                                    ))}
                                </optgroup>
                            ))}
                        </select>
                    )}
                </div>
                )}

                {historyOpen ? (
                    <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4">
                        <div className="flex items-center justify-between gap-3">
                            <h2 className="text-sm font-bold text-white">Sohbetler</h2>
                            <button
                                type="button"
                                onClick={() => setHistoryOpen(false)}
                                className="text-xs font-semibold text-site-accent hover:underline"
                            >
                                Sohbete dön
                            </button>
                        </div>
                        {historyLoading && (
                            <div className="flex items-center gap-2 text-sm text-slate-400">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>Sohbetler yükleniyor</span>
                            </div>
                        )}
                        {historyError !== '' && (
                            <div className="flex items-start gap-2 text-sm text-rose-300">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                                <span>{historyError}</span>
                            </div>
                        )}
                        {!historyLoading && (
                            <>
                                <ChatGroup
                                    heading="Açık sohbetler"
                                    items={activeChats}
                                    empty="Kayıtlı sohbet yok."
                                    currentId={conversationId}
                                    organizing={organizing}
                                    onOpen={openSavedChat}
                                    onToggle={toggleArchive}
                                />
                                <ChatGroup
                                    heading="Arşiv"
                                    items={archivedChats}
                                    empty="Arşiv boş."
                                    currentId={conversationId}
                                    organizing={organizing}
                                    onOpen={openSavedChat}
                                    onToggle={toggleArchive}
                                />
                            </>
                        )}
                    </div>
                ) : (
                <div ref={threadRef} className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4">
                    {messages.length === 0 && !busy && (
                        <div className="rounded-xl border border-dashed border-site-border px-4 py-6 text-center text-sm text-slate-400">
                            Bir model seçip yazın. Yeni sohbet, eskisini arşive kaldırır.
                        </div>
                    )}
                    {messages.map((message, index) => (
                        <div key={`${message.role}-${index}`} className={message.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                            <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                                message.role === 'user'
                                    ? 'bg-site-accent/15 text-white'
                                    : 'border border-site-border bg-site-bg text-site-text'
                            }`}>
                                {message.role === 'assistant' && (message.providerName || message.model) && (
                                    <div className="mb-1 text-[11px] font-medium text-slate-400">
                                        {[message.providerName, message.model].filter(Boolean).join(' · ')}
                                    </div>
                                )}
                                {message.content}
                            </div>
                        </div>
                    ))}
                    {busy && (
                        <div className="flex justify-start">
                            <div className="inline-flex items-center gap-2 rounded-2xl border border-site-border bg-site-bg px-3.5 py-2.5 text-sm text-slate-400">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>Yanıt yazılıyor</span>
                            </div>
                        </div>
                    )}
                </div>
                )}

                {!historyOpen && (
                <form onSubmit={send} className="border-t border-site-border px-4 py-3">
                    {error !== '' && (
                        <div className="mb-2 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}
                    <div className="flex items-end gap-2">
                        <textarea
                            ref={inputRef}
                            value={draft}
                            onChange={(event) => setDraft(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' && !event.shiftKey) {
                                    event.preventDefault();
                                    event.currentTarget.form?.requestSubmit();
                                }
                            }}
                            rows={3}
                            maxLength={8000}
                            disabled={busy || providers.length === 0}
                            placeholder="Mesajınızı yazın"
                            aria-label="Mesajınız"
                            className="min-h-20 flex-1 resize-none rounded-xl border border-site-border bg-site-bg px-3 py-2 text-sm text-site-text placeholder:text-slate-500"
                        />
                        <button
                            type="submit"
                            disabled={!canSend}
                            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-site-accent text-slate-950 disabled:opacity-40"
                            aria-label="Gönder"
                        >
                            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        </button>
                    </div>
                    <p className="mt-2 text-[11px] text-slate-500">Enter gönderir, Shift+Enter yeni satır açar.</p>
                </form>
                )}
            </aside>

            {!open && (
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    className="fixed right-5 bottom-5 z-50 flex h-14 w-14 items-center justify-center rounded-2xl bg-site-accent text-slate-950 shadow-lg shadow-site-accent/30"
                    aria-label="AI asistanını aç"
                    title="AI Asistan"
                >
                    <Sparkles className="h-6 w-6" />
                </button>
            )}
        </>
    );
}
