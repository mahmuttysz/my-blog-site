import { useEffect, useMemo, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { ChevronDown, Plus, Save, Trash2 } from 'lucide-react';
import AdminLayout from '../../../Layouts/AdminLayout';
import UsagePanel from './UsagePanel';
import SpendingPanel from './SpendingPanel';

const inputClass = 'w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none disabled:cursor-not-allowed disabled:opacity-50';
const quietButton = 'inline-flex items-center gap-1.5 rounded-lg border border-site-border px-3 py-1.5 text-xs text-slate-200 hover:border-site-accent disabled:opacity-50';

const drivers = [
    ['openai', 'OpenAI uyumlu'],
    ['anthropic', 'Anthropic'],
    ['cloudflare', 'Cloudflare'],
];

const defaultBaseUrls = {
    openai: '',
    anthropic: 'https://api.anthropic.com/v1',
    cloudflare: 'https://api.cloudflare.com/client/v4',
};

const modelPlaceholders = {
    openai: 'gpt-4o-mini veya deepseek-chat',
    anthropic: 'claude-3-5-sonnet-latest',
    cloudflare: '@cf/black-forest-labs/flux-2-klein-4b',
};

const kinds = [
    ['text', 'Metin'],
    ['image', 'Görsel'],
];

const modelAllowedForDriver = (driver, kind) => {
    if (driver === 'cloudflare') {
        return kind === 'image';
    }

    if (driver === 'anthropic') {
        return kind === 'text';
    }

    return true;
};

const slugify = (value) => value
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

const normalizeDefaults = (models) => {
    const next = models.map((model) => ({ ...model }));

    kinds.forEach(([kind]) => {
        const indexes = next.flatMap((model, index) => (model.kind === kind ? [index] : []));

        if (indexes.length === 0) {
            return;
        }

        const keep = indexes.find((index) => next[index].is_default) ?? indexes[0];
        indexes.forEach((index) => {
            next[index].is_default = index === keep;
            if (index === keep) {
                next[index].is_enabled = true;
            }
        });
    });

    return next;
};

const emptyDraft = (provider) => ({
    name: provider.name,
    slug: provider.slug,
    driver: provider.driver,
    balance_format: provider.balance_format,
    base_url: provider.base_url || '',
    balance_url: provider.balance_url || '',
    is_enabled: provider.is_enabled,
    api_key: '',
    clear_api_key: false,
    admin_api_key: '',
    clear_admin_api_key: false,
    account_id: provider.account_id || '',
    models: provider.models.map((model) => ({ ...model })),
});

const blankProviderDraft = (defaultFormat) => ({
    name: '',
    slug: '',
    driver: 'openai',
    balance_format: defaultFormat || '',
    base_url: '',
    balance_url: '',
    is_enabled: true,
    api_key: '',
    clear_api_key: false,
    admin_api_key: '',
    clear_admin_api_key: false,
    account_id: '',
    models: [{ id: null, identifier: '', kind: 'text', is_enabled: true, is_default: true }],
});

const blankFormatDraft = (defaultHandler) => ({
    name: '',
    slug: '',
    handler: defaultHandler,
    description: '',
    is_enabled: true,
});

const driverLabel = (value) => drivers.find(([id]) => id === value)?.[1] || value;

function errorMessages(errors) {
    return [...new Set(Object.values(errors || {}).flatMap((value) => (Array.isArray(value) ? value : [value])).filter((value) => typeof value === 'string' && value !== ''))];
}

function Switch({ checked, disabled = false, onChange, label, tone = 'accent', spread = false, className = '' }) {
    const track = tone === 'danger' ? 'peer-checked:bg-rose-500' : 'peer-checked:bg-site-accent';
    const control = (
        <span className="relative inline-flex h-5 w-9 shrink-0">
            <input
                type="checkbox"
                role="switch"
                checked={checked}
                disabled={disabled}
                onChange={onChange}
                className="peer sr-only"
            />
            <span className={`absolute inset-0 rounded-full bg-slate-700 transition peer-focus-visible:ring-2 peer-focus-visible:ring-site-accent/40 ${track}`} />
            <span className="absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition peer-checked:translate-x-4" />
        </span>
    );

    return (
        <label className={`${spread ? 'flex w-full items-center justify-between' : 'inline-flex items-center'} gap-2.5 text-sm text-slate-200 ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${className}`}>
            {spread && label ? <span>{label}</span> : null}
            {control}
            {!spread && label ? <span>{label}</span> : null}
        </label>
    );
}

function StatusPill({ on, onLabel = 'Açık', offLabel = 'Kapalı' }) {
    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${on ? 'bg-emerald-400/10 text-emerald-300' : 'bg-slate-500/10 text-slate-400'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${on ? 'bg-emerald-400' : 'bg-slate-500'}`} />
            {on ? onLabel : offLabel}
        </span>
    );
}

function Field({ label, hint, children }) {
    return (
        <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-400">{label}</span>
            {children}
            {hint ? <p className="mt-1.5 text-xs text-slate-500">{hint}</p> : null}
        </label>
    );
}

function Panel({ title, action, children }) {
    return (
        <section className="space-y-3 rounded-xl border border-site-border bg-site-bg/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</h3>
                {action}
            </div>
            {children}
        </section>
    );
}

function ProviderForm({
    draft,
    hasApiKey = false,
    hasAdminApiKey = false,
    slugLocked = false,
    formatOptions = [],
    discoveredModels = [],
    selectedDiscoveredModels = [],
    discoveringModels = false,
    discoverError = '',
    onDiscoverModels,
    onToggleDiscoveredModel,
    onAddSelectedModels,
    onChange,
    onModelChange,
    onMakeDefault,
    onRemoveModel,
    onAddModel,
    onSave,
    onDelete,
    onCancel,
    saving = false,
    saveLabel = 'Kaydet',
}) {
    const selectedFormat = useMemo(() => formatOptions.find((item) => item.slug === draft.balance_format) || null, [formatOptions, draft.balance_format]);
    const requiresBalanceUrl = selectedFormat ? !['none', 'anthropic_analytics'].includes(selectedFormat.handler) : true;
    const [discoverKindFilter, setDiscoverKindFilter] = useState('all');
    const [discoverSearch, setDiscoverSearch] = useState('');
    useEffect(() => {
        setDiscoverKindFilter('all');
    }, [draft.driver]);
    const existingIdentifiers = useMemo(
        () => new Set(draft.models.map((model) => (model.identifier || '').trim()).filter((identifier) => identifier !== '')),
        [draft.models],
    );
    const filteredDiscoveredModels = useMemo(() => {
        const query = discoverSearch.trim().toLocaleLowerCase('tr');

        return discoveredModels.filter((model) => {
            if (!modelAllowedForDriver(draft.driver, model.kind)) {
                return false;
            }

            if (discoverKindFilter !== 'all' && model.kind !== discoverKindFilter) {
                return false;
            }

            if (query === '') {
                return true;
            }

            const haystack = `${model.name || ''} ${model.identifier || ''}`.toLocaleLowerCase('tr');

            return haystack.includes(query);
        });
    }, [discoveredModels, discoverKindFilter, discoverSearch, draft.driver]);
    const addableSelectedCount = useMemo(
        () => selectedDiscoveredModels.filter((identifier) => !existingIdentifiers.has(identifier)).length,
        [selectedDiscoveredModels, existingIdentifiers],
    );

    const apply = (patch) => {
        const next = { ...draft, ...patch };

        if (patch.driver && patch.driver !== draft.driver) {
            const currentBaseUrl = (draft.base_url || '').trim();
            const previousDefault = defaultBaseUrls[draft.driver] || '';
            const nextDefault = defaultBaseUrls[patch.driver] || '';

            // Auto-fill only when URL is empty or still equal to the previous driver's default.
            if (currentBaseUrl === '' || currentBaseUrl === previousDefault) {
                next.base_url = nextDefault;
            }
        }

        if (patch.driver === 'cloudflare') {
            next.models = normalizeDefaults(draft.models.map((model) => ({ ...model, kind: 'image' })));
        }

        if (patch.driver === 'anthropic') {
            next.models = normalizeDefaults(draft.models.map((model) => ({ ...model, kind: 'text' })));
        }

        onChange(next);
    };

    const kindLocked = draft.driver === 'cloudflare' || draft.driver === 'anthropic';
    const modelGroups = kinds
        .map(([kind, label]) => ({
            kind,
            label,
            rows: draft.models
                .map((model, index) => ({ model, index }))
                .filter(({ model }) => model.kind === kind),
        }))
        .filter((group) => group.rows.length > 0);

    return (
        <div className="space-y-4">
            <Panel title="Kimlik">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Servis adı">
                        <input type="text" value={draft.name} onChange={(event) => apply({ name: event.target.value, ...(!slugLocked ? { slug: slugify(event.target.value) } : {}) })} className={inputClass} />
                    </Field>
                    <Field label="Servis kodu">
                        <input type="text" value={draft.slug} onChange={(event) => apply({ slug: slugify(event.target.value) })} className={`${inputClass} font-mono`} />
                    </Field>
                    <Field label="Protokol">
                        <select value={draft.driver} onChange={(event) => apply({ driver: event.target.value })} className={inputClass}>
                            {drivers.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                    </Field>
                    <Switch spread className="rounded-lg border border-site-border bg-site-bg px-3.5 py-2.5 sm:mt-6" label="Servis açık" checked={draft.is_enabled} onChange={(event) => apply({ is_enabled: event.target.checked })} />
                </div>
            </Panel>

            <Panel title="Bağlantı">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field label="Temel adres">
                        <input type="url" value={draft.base_url} onChange={(event) => apply({ base_url: event.target.value })} placeholder="https://api.example.com/v1" className={inputClass} />
                    </Field>
                    <Field label="Bakiye biçimi" hint={selectedFormat?.description || ''}>
                        <select value={draft.balance_format} onChange={(event) => apply({ balance_format: event.target.value })} className={inputClass}>
                            {formatOptions.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
                        </select>
                    </Field>
                    <Field label="Bakiye adresi">
                        <input type="url" value={draft.balance_url} disabled={!requiresBalanceUrl} onChange={(event) => apply({ balance_url: event.target.value })} placeholder={!requiresBalanceUrl ? 'Bu biçimde bakiye okunmaz' : 'https://api.example.com/balance'} className={inputClass} />
                    </Field>
                </div>
            </Panel>

            <Panel title="Erişim">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field label="API anahtarı">
                        <input type="password" autoComplete="new-password" value={draft.api_key} onChange={(event) => apply({ api_key: event.target.value, clear_api_key: false })} placeholder={hasApiKey ? 'Kayıtlı anahtar duruyor' : 'API anahtarı'} className={inputClass} />
                    </Field>
                    {draft.driver === 'cloudflare' && (
                        <Field label="Hesap kimliği">
                            <input type="text" value={draft.account_id} onChange={(event) => apply({ account_id: event.target.value })} className={inputClass} />
                        </Field>
                    )}
                    {draft.driver === 'anthropic' && (
                        <Field label="Admin API anahtarı (Harcama)" hint="Opsiyonel. sk-ant-admin... anahtarı girilirse aylık harcama ve token raporları okunur.">
                            <input type="password" autoComplete="new-password" value={draft.admin_api_key || ''} onChange={(event) => apply({ admin_api_key: event.target.value, clear_admin_api_key: false })} placeholder={hasAdminApiKey ? 'Kayıtlı admin anahtarı duruyor' : 'sk-ant-admin...'} className={inputClass} />
                        </Field>
                    )}
                </div>
                {hasApiKey && (
                    <Switch tone="danger" label="Kayıtlı anahtarı sil" checked={draft.clear_api_key} onChange={(event) => apply({ clear_api_key: event.target.checked, api_key: '' })} />
                )}
                {draft.driver === 'anthropic' && hasAdminApiKey && (
                    <Switch tone="danger" label="Kayıtlı admin anahtarını sil" checked={draft.clear_admin_api_key} onChange={(event) => apply({ clear_admin_api_key: event.target.checked, admin_api_key: '' })} />
                )}
            </Panel>

            <Panel
                title={`Modeller · ${draft.models.length}`}
                action={(
                    <div className="flex items-center gap-2">
                        <button type="button" onClick={onDiscoverModels} disabled={discoveringModels} className={quietButton}>
                            <span>{discoveringModels ? 'Çekiliyor...' : 'Listeden seç'}</span>
                        </button>
                        <button type="button" onClick={onAddModel} className={quietButton}><Plus className="h-3.5 w-3.5" /><span>Model ekle</span></button>
                    </div>
                )}
            >
                {discoverError ? (
                    <p className="text-xs text-rose-300">{discoverError}</p>
                ) : null}
                {discoveredModels.length > 0 ? (
                    <div className="space-y-3 rounded-lg border border-site-border bg-site-card/60 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs text-slate-400">Sağlayıcı kataloğu</p>
                            <div className="inline-flex overflow-hidden rounded-lg border border-site-border">
                                {[
                                    ['all', 'Tümü'],
                                    ['text', 'Metin'],
                                    ['image', 'Görsel'],
                                ].filter(([value]) => value === 'all' || modelAllowedForDriver(draft.driver, value)).map(([value, label]) => (
                                    <button
                                        key={value}
                                        type="button"
                                        onClick={() => setDiscoverKindFilter(value)}
                                        className={`px-2.5 py-1 text-xs ${discoverKindFilter === value ? 'bg-site-accent font-semibold text-slate-950' : 'text-slate-300 hover:text-white'}`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <input
                            type="search"
                            value={discoverSearch}
                            onChange={(event) => setDiscoverSearch(event.target.value)}
                            placeholder="Model ara"
                            className={inputClass}
                        />
                        <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 md:grid-cols-2">
                            {filteredDiscoveredModels.map((model) => {
                                const alreadyAdded = existingIdentifiers.has((model.identifier || '').trim());

                                return (
                                    <label
                                        key={model.identifier}
                                        className={`inline-flex items-start gap-2 rounded-lg px-1 py-1 text-sm ${alreadyAdded ? 'cursor-not-allowed text-slate-500 opacity-70' : 'text-slate-300'}`}
                                        title={alreadyAdded ? 'Bu model zaten servis listesinde mevcut.' : undefined}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={alreadyAdded || selectedDiscoveredModels.includes(model.identifier)}
                                            disabled={alreadyAdded}
                                            onChange={() => onToggleDiscoveredModel(model.identifier)}
                                            className="mt-0.5 rounded border-site-border bg-site-bg text-site-accent"
                                        />
                                        <span className="min-w-0">
                                            <span className="block truncate">{model.name || model.identifier}</span>
                                            {model.name ? (
                                                <span className="block truncate font-mono text-[11px] text-slate-500">{model.identifier}</span>
                                            ) : null}
                                        </span>
                                        <span className="shrink-0 text-xs text-slate-500">{model.kind === 'image' ? 'Görsel' : 'Metin'}</span>
                                    </label>
                                );
                            })}
                            {filteredDiscoveredModels.length === 0 ? (
                                <p className="text-xs text-slate-500">Bu filtrede model yok.</p>
                            ) : null}
                        </div>
                        <div className="flex justify-end">
                            <button type="button" onClick={onAddSelectedModels} disabled={addableSelectedCount === 0} className={quietButton}>
                                <span>Seçilileri ekle{addableSelectedCount > 0 ? ` (${addableSelectedCount})` : ''}</span>
                            </button>
                        </div>
                    </div>
                ) : null}
                <div className="space-y-4">
                    {modelGroups.map((group) => (
                        <div key={group.kind} className="space-y-2">
                            {modelGroups.length > 1 ? (
                                <p className="text-xs font-medium text-slate-400">{group.label}</p>
                            ) : null}
                            {group.rows.map(({ model, index }) => (
                                <div key={`${model.id ?? 'new'}-${index}`} className="grid grid-cols-1 items-center gap-2 rounded-lg border border-site-border/80 bg-site-card/40 p-2 sm:grid-cols-[1fr_7.5rem_auto_auto_auto] sm:gap-3 sm:px-3">
                                    <input type="text" value={model.identifier} onChange={(event) => onModelChange(index, { identifier: event.target.value })} placeholder={modelPlaceholders[draft.driver] || 'model adı'} className={`${inputClass} font-mono`} />
                                    {kindLocked ? (
                                        <span className="inline-flex items-center justify-center rounded-lg border border-site-border px-3 py-2 text-xs text-slate-300">{model.kind === 'image' ? 'Görsel' : 'Metin'}</span>
                                    ) : (
                                        <select value={model.kind} onChange={(event) => onModelChange(index, { kind: event.target.value })} className={inputClass}>
                                            {kinds.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                                        </select>
                                    )}
                                    <Switch label="Açık" checked={model.is_enabled} disabled={model.is_default} onChange={(event) => onModelChange(index, { is_enabled: event.target.checked })} />
                                    <label className={`inline-flex items-center gap-2 text-sm ${model.is_default ? 'text-site-accent' : 'text-slate-300'}`}>
                                        <input type="radio" name={`${draft.slug || 'new'}-${model.kind}-default`} checked={model.is_default} onChange={() => onMakeDefault(index)} className="border-site-border bg-site-bg text-site-accent" />
                                        <span>Varsayılan</span>
                                    </label>
                                    <button type="button" onClick={() => onRemoveModel(index)} disabled={draft.models.length === 1} className="inline-flex items-center justify-center rounded-lg border border-site-border p-2 text-slate-400 hover:text-rose-300 disabled:opacity-40" aria-label="Modeli çıkar"><Trash2 className="h-4 w-4" /></button>
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            </Panel>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-site-border pt-4">
                {onDelete ? (
                    <button type="button" onClick={onDelete} className="inline-flex items-center gap-2 rounded-lg border border-site-border px-4 py-2.5 text-sm text-rose-200 hover:border-rose-400"><Trash2 className="h-4 w-4" /><span>Servisi sil</span></button>
                ) : <span />}
                <div className="flex flex-wrap items-center gap-2">
                    {onCancel && (
                        <button type="button" onClick={onCancel} className={`${quietButton} px-4 py-2.5 text-sm`}>Vazgeç</button>
                    )}
                    <button type="button" onClick={onSave} disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-site-accent px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-site-accent-hover disabled:opacity-50"><Save className="h-4 w-4" /><span>{saving ? 'Kaydediliyor...' : saveLabel}</span></button>
                </div>
            </div>
        </div>
    );
}

function FormatCard({ draft, handlerOptions, saving, open = true, onToggle, onChange, onSave, onDelete, onCancel, saveLabel = 'Kaydet' }) {
    const selectedHandler = useMemo(
        () => handlerOptions.find((item) => item.value === draft.handler) || null,
        [handlerOptions, draft.handler],
    );
    const summary = (
        <div className="flex w-full items-center justify-between gap-3 text-left">
            <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-white">{draft.name || 'Yeni biçim'}</h2>
                    <StatusPill on={draft.is_enabled} />
                </div>
                <p className="mt-1 truncate text-xs text-slate-500">
                    {selectedHandler?.label || 'İşleyici seçilmedi'}
                    {draft.slug ? ` · ${draft.slug}` : ''}
                </p>
            </div>
            {onToggle ? <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`} /> : null}
        </div>
    );

    return (
        <section className={`rounded-2xl border bg-site-card ${open && !onToggle ? 'border-site-accent/40' : 'border-site-border'}`}>
            {onToggle ? (
                <button type="button" onClick={onToggle} aria-expanded={open} className="w-full p-4 sm:p-5">{summary}</button>
            ) : (
                <div className="p-4 sm:p-5">{summary}</div>
            )}
            {open && (
                <div className="space-y-4 border-t border-site-border px-4 py-4 sm:px-5">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <Field label="Biçim adı">
                            <input type="text" value={draft.name} onChange={(event) => onChange({ ...draft, name: event.target.value, slug: draft.slug === '' ? slugify(event.target.value) : draft.slug })} className={inputClass} />
                        </Field>
                        <Field label="Biçim kodu">
                            <input type="text" value={draft.slug} onChange={(event) => onChange({ ...draft, slug: slugify(event.target.value) })} className={`${inputClass} font-mono`} />
                        </Field>
                        <Field label="İşleyici" hint={selectedHandler?.description || ''}>
                            <select value={draft.handler} onChange={(event) => onChange({ ...draft, handler: event.target.value })} className={inputClass}>
                                {handlerOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                            </select>
                        </Field>
                        <Field label="Açıklama">
                            <input type="text" value={draft.description || ''} onChange={(event) => onChange({ ...draft, description: event.target.value })} className={inputClass} />
                        </Field>
                    </div>
                    <Switch label="Biçim aktif" checked={draft.is_enabled} onChange={(event) => onChange({ ...draft, is_enabled: event.target.checked })} />
                    <div className="flex flex-wrap items-center justify-end gap-2">
                        {onDelete && <button type="button" onClick={onDelete} className="inline-flex items-center gap-2 rounded-lg border border-site-border px-4 py-2.5 text-sm text-rose-200 hover:border-rose-400"><Trash2 className="h-4 w-4" /><span>Sil</span></button>}
                        {onCancel && <button type="button" onClick={onCancel} className={`${quietButton} px-4 py-2.5 text-sm`}>Vazgeç</button>}
                        <button type="button" onClick={onSave} disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-site-accent px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-site-accent-hover disabled:opacity-50"><Save className="h-4 w-4" /><span>{saving ? 'Kaydediliyor...' : saveLabel}</span></button>
                    </div>
                </div>
            )}
        </section>
    );
}

export default function AiSettingsIndex({ providers, formats = [], format_handlers = [] }) {
    const { adminPrefix = 'admin', errors = {} } = usePage().props;
    const [drafts, setDrafts] = useState(() => Object.fromEntries(providers.map((provider) => [provider.slug, emptyDraft(provider)])));
    const [formatsDraft, setFormatsDraft] = useState(() => Object.fromEntries(formats.map((item) => [item.slug, { ...item }])));
    const [creating, setCreating] = useState(null);
    const [creatingFormat, setCreatingFormat] = useState(null);
    const [slugTouched, setSlugTouched] = useState(false);
    const [saving, setSaving] = useState('');
    const [tab, setTab] = useState('settings');
    const [visitedTabs, setVisitedTabs] = useState(() => ({ settings: true }));
    const switchTab = (nextTab) => {
        setTab(nextTab);
        setVisitedTabs((current) => (current[nextTab] ? current : { ...current, [nextTab]: true }));
    };
    const [openSlug, setOpenSlug] = useState(null);
    const [openFormat, setOpenFormat] = useState(null);
    const [discoveringKey, setDiscoveringKey] = useState('');
    const [discoveredCatalogs, setDiscoveredCatalogs] = useState({});
    const [selectedCatalogModels, setSelectedCatalogModels] = useState({});
    const [discoverErrors, setDiscoverErrors] = useState({});
    const messages = errorMessages(errors);

    const enabledFormats = useMemo(() => formats.filter((item) => item.is_enabled), [formats]);

    useEffect(() => {
        setDrafts(Object.fromEntries(providers.map((provider) => [provider.slug, emptyDraft(provider)])));
    }, [providers]);

    useEffect(() => {
        setFormatsDraft(Object.fromEntries(formats.map((item) => [item.slug, { ...item }])));
    }, [formats]);

    const updateDraft = (slug, next) => setDrafts((current) => ({ ...current, [slug]: next }));

    const updateModel = (slug, index, patch) => {
        const models = drafts[slug].models.map((model, modelIndex) => (modelIndex === index ? { ...model, ...patch } : model));
        updateDraft(slug, { ...drafts[slug], models: patch.kind ? normalizeDefaults(models) : models });
    };

    const makeDefault = (slug, index) => {
        const kind = drafts[slug].models[index].kind;
        const models = drafts[slug].models.map((model, modelIndex) => (model.kind !== kind ? model : { ...model, is_default: modelIndex === index, is_enabled: modelIndex === index ? true : model.is_enabled }));
        updateDraft(slug, { ...drafts[slug], models });
    };

    const removeModel = (slug, index) => {
        const current = drafts[slug].models;
        const removed = current[index];
        let remaining = current.filter((_, modelIndex) => modelIndex !== index);
        if (remaining.length === 0) {
            return;
        }
        if (removed?.is_default && !remaining.some((model) => model.kind === removed.kind && model.is_default)) {
            const replacement = remaining.findIndex((model) => model.kind === removed.kind);
            if (replacement >= 0) {
                remaining = remaining.map((model, modelIndex) => (modelIndex === replacement ? { ...model, is_default: true, is_enabled: true } : model));
            }
        }
        updateDraft(slug, { ...drafts[slug], models: remaining });
    };

    const addModel = (slug) => {
        const draft = drafts[slug];
        const kind = draft.driver === 'cloudflare' ? 'image' : 'text';
        updateDraft(slug, { ...draft, models: normalizeDefaults([...draft.models, { id: null, identifier: '', kind, is_enabled: true, is_default: false }]) });
    };

    const mergeDiscoveredModels = (currentModels, discovered) => {
        const existing = new Set(currentModels.map((model) => (model.identifier || '').trim()).filter((identifier) => identifier !== ''));
        const next = [...currentModels];

        discovered.forEach((model) => {
            const identifier = (model.identifier || '').trim();
            if (identifier === '' || existing.has(identifier)) {
                return;
            }
            next.push({
                id: null,
                identifier,
                kind: model.kind,
                is_enabled: true,
                is_default: false,
            });
            existing.add(identifier);
        });

        return normalizeDefaults(next);
    };

    const toggleDiscoveredModel = (key, identifier) => {
        setSelectedCatalogModels((current) => {
            const selected = current[key] || [];
            return {
                ...current,
                [key]: selected.includes(identifier)
                    ? selected.filter((item) => item !== identifier)
                    : [...selected, identifier],
            };
        });
    };

    const discoverModels = async (key, draft, providerSlug = null) => {
        setDiscoveringKey(key);
        setDiscoverErrors((current) => ({ ...current, [key]: '' }));

        try {
            const response = await window.axios.post(`/${adminPrefix}/ai-settings/models/discover`, {
                provider_slug: providerSlug,
                driver: draft.driver,
                base_url: draft.base_url,
                api_key: draft.api_key,
                account_id: draft.account_id,
            });
            const models = Array.isArray(response?.data?.models) ? response.data.models : [];
            setDiscoveredCatalogs((current) => ({ ...current, [key]: models }));
            setSelectedCatalogModels((current) => ({ ...current, [key]: [] }));
        } catch (error) {
            const message = error?.response?.data?.message || 'Model listesi alınamadı.';
            setDiscoverErrors((current) => ({ ...current, [key]: message }));
        } finally {
            setDiscoveringKey('');
        }
    };

    const saveProvider = (slug) => {
        setSaving(`provider:${slug}`);
        router.put(`/${adminPrefix}/ai-settings/${slug}`, drafts[slug], { preserveScroll: true, onFinish: () => setSaving('') });
    };

    const createProvider = () => {
        setSaving('provider:new');
        router.post(`/${adminPrefix}/ai-settings`, creating, { preserveScroll: true, onSuccess: () => { setCreating(null); setSlugTouched(false); }, onFinish: () => setSaving('') });
    };

    const removeProvider = (slug, name) => {
        if (!window.confirm(`${name} servisi ve modelleri silinsin mi?`)) {
            return;
        }
        router.delete(`/${adminPrefix}/ai-settings/${slug}`, { preserveScroll: true });
    };

    const saveFormat = (slug) => {
        setSaving(`format:${slug}`);
        router.put(`/${adminPrefix}/ai-settings/formats/${slug}`, formatsDraft[slug], { preserveScroll: true, onFinish: () => setSaving('') });
    };

    const createFormat = () => {
        setSaving('format:new');
        router.post(`/${adminPrefix}/ai-settings/formats`, creatingFormat, { preserveScroll: true, onSuccess: () => setCreatingFormat(null), onFinish: () => setSaving('') });
    };

    const deleteFormat = (slug) => {
        if (!window.confirm('Bakiye biçimi silinsin mi?')) {
            return;
        }
        router.delete(`/${adminPrefix}/ai-settings/formats/${slug}`, { preserveScroll: true });
    };

    return (
        <AdminLayout title="AI Ayarları">
            <Head title="AI Ayarları | Yönetim Paneli" />
            <div className="max-w-5xl space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="font-sans text-2xl font-bold text-white">AI Ayarları</h1>
                        <p className="mt-1 text-sm text-slate-400">Servisi aç, bağlantısını ve modellerini düzenle.</p>
                    </div>
                    {tab === 'settings' && (
                        <button type="button" onClick={() => { setOpenSlug(null); setCreating(blankProviderDraft(enabledFormats[0]?.slug || formats[0]?.slug || '')); setSlugTouched(false); }} className="inline-flex items-center gap-2 rounded-lg bg-site-accent px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-site-accent-hover"><Plus className="h-4 w-4" /><span>Servis ekle</span></button>
                    )}
                    {tab === 'formats' && (
                        <button type="button" onClick={() => { setOpenFormat(null); setCreatingFormat(blankFormatDraft(format_handlers[0]?.value || 'none')); }} className="inline-flex items-center gap-2 rounded-lg bg-site-accent px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-site-accent-hover"><Plus className="h-4 w-4" /><span>Biçim ekle</span></button>
                    )}
                </div>

                <div className="inline-flex flex-wrap gap-1 rounded-xl border border-site-border bg-site-bg/60 p-1">
                    {[
                        ['settings', 'Servisler', providers.length],
                        ['usage', 'Kullanım', null],
                        ['spending', 'Harcama', null],
                        ['formats', 'Bakiye biçimleri', formats.length],
                    ].map(([id, label, count]) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => switchTab(id)}
                            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold transition-all duration-150 active:scale-[0.98] ${tab === id ? 'bg-site-card text-white shadow-sm' : 'text-slate-400 hover:bg-site-card/40 hover:text-white'}`}
                        >
                            <span>{label}</span>
                            {count !== null ? <span className={`rounded-full px-1.5 text-[11px] transition-colors ${tab === id ? 'bg-site-bg text-slate-300' : 'text-slate-500'}`}>{count}</span> : null}
                        </button>
                    ))}
                </div>

                {messages.length > 0 && (
                    <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-sm text-rose-200 space-y-1">
                        {messages.map((message) => <p key={message}>{message}</p>)}
                    </div>
                )}

                {visitedTabs.usage && (
                    <div className={tab === 'usage' ? 'block transition-opacity duration-200' : 'hidden'}>
                        <UsagePanel adminPrefix={adminPrefix} />
                    </div>
                )}

                {visitedTabs.spending && (
                    <div className={tab === 'spending' ? 'block transition-opacity duration-200' : 'hidden'}>
                        <SpendingPanel adminPrefix={adminPrefix} />
                    </div>
                )}

                {tab === 'formats' && (
                    <div className="space-y-3">
                        {creatingFormat && (
                            <FormatCard draft={creatingFormat} handlerOptions={format_handlers} saving={saving === 'format:new'} onChange={setCreatingFormat} onSave={createFormat} onCancel={() => setCreatingFormat(null)} saveLabel="Biçim ekle" />
                        )}

                        {formats.map((item) => (
                            <FormatCard
                                key={item.slug}
                                draft={formatsDraft[item.slug] || item}
                                handlerOptions={format_handlers}
                                open={openFormat === item.slug}
                                onToggle={() => setOpenFormat((current) => (current === item.slug ? null : item.slug))}
                                saving={saving === `format:${item.slug}`}
                                onChange={(next) => setFormatsDraft((current) => ({ ...current, [item.slug]: next }))}
                                onSave={() => saveFormat(item.slug)}
                                onDelete={() => deleteFormat(item.slug)}
                            />
                        ))}
                    </div>
                )}

                {tab === 'settings' && (
                    <div className="space-y-3">
                        {creating && (
                            <section className="rounded-2xl border border-site-accent/40 bg-site-card p-4 sm:p-5">
                                <h2 className="mb-4 font-semibold text-white">Yeni servis</h2>
                                <ProviderForm
                                    draft={creating}
                                    slugLocked={slugTouched}
                                    formatOptions={enabledFormats}
                                    discoveredModels={discoveredCatalogs.new || []}
                                    selectedDiscoveredModels={selectedCatalogModels.new || []}
                                    discoveringModels={discoveringKey === 'new'}
                                    discoverError={discoverErrors.new || ''}
                                    onDiscoverModels={() => discoverModels('new', creating)}
                                    onToggleDiscoveredModel={(identifier) => toggleDiscoveredModel('new', identifier)}
                                    onAddSelectedModels={() => {
                                        const selected = new Set(selectedCatalogModels.new || []);
                                        const existing = new Set((creating.models || []).map((model) => (model.identifier || '').trim()).filter(Boolean));
                                        const rows = (discoveredCatalogs.new || []).filter((model) => selected.has(model.identifier) && !existing.has((model.identifier || '').trim()) && modelAllowedForDriver(creating.driver, model.kind));
                                        setCreating((current) => ({ ...current, models: mergeDiscoveredModels(current.models, rows) }));
                                        setSelectedCatalogModels((current) => ({ ...current, new: [] }));
                                    }}
                                    onChange={(next) => {
                                        if (!slugTouched && next.name !== creating.name) {
                                            setCreating({ ...next, slug: slugify(next.name) });
                                            return;
                                        }
                                        if (next.slug !== creating.slug) {
                                            setSlugTouched(true);
                                        }
                                        setCreating(next);
                                    }}
                                    onModelChange={(index, patch) => {
                                        const models = creating.models.map((model, modelIndex) => (modelIndex === index ? { ...model, ...patch } : model));
                                        setCreating({ ...creating, models: patch.kind ? normalizeDefaults(models) : models });
                                    }}
                                    onMakeDefault={(index) => {
                                        const kind = creating.models[index].kind;
                                        setCreating({ ...creating, models: creating.models.map((model, modelIndex) => (model.kind !== kind ? model : { ...model, is_default: modelIndex === index, is_enabled: modelIndex === index ? true : model.is_enabled })) });
                                    }}
                                    onRemoveModel={(index) => {
                                        if (creating.models.length === 1) {
                                            return;
                                        }
                                        setCreating({ ...creating, models: normalizeDefaults(creating.models.filter((_, modelIndex) => modelIndex !== index)) });
                                    }}
                                    onAddModel={() => {
                                        const kind = creating.driver === 'cloudflare' ? 'image' : 'text';
                                        setCreating({ ...creating, models: normalizeDefaults([...creating.models, { id: null, identifier: '', kind, is_enabled: true, is_default: false }]) });
                                    }}
                                    onSave={createProvider}
                                    onCancel={() => { setCreating(null); setSlugTouched(false); }}
                                    saving={saving === 'provider:new'}
                                    saveLabel="Servisi ekle"
                                />
                            </section>
                        )}

                        {providers.map((provider) => {
                            const draft = drafts[provider.slug];
                            if (!draft) {
                                return null;
                            }

                            const open = openSlug === provider.slug;
                            const enabledModels = draft.models.filter((model) => model.is_enabled && model.identifier);
                            const preview = enabledModels.slice(0, 2).map((model) => model.identifier).join(', ');

                            return (
                                <section key={provider.slug} className={`rounded-2xl border bg-site-card ${open ? 'border-site-accent/40' : 'border-site-border'}`}>
                                    <button type="button" onClick={() => setOpenSlug(open ? null : provider.slug)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 p-4 text-left sm:p-5">
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h2 className="font-semibold text-white">{draft.name || provider.name}</h2>
                                                <StatusPill on={draft.is_enabled} />
                                                <span className="rounded-md bg-site-bg px-1.5 py-0.5 text-[11px] text-slate-400">{driverLabel(draft.driver)}</span>
                                            </div>
                                            <p className="mt-1 truncate text-xs text-slate-500">
                                                {draft.models.length} model
                                                <span className="mx-1.5 text-slate-600">·</span>
                                                {provider.has_api_key || draft.api_key ? 'Anahtar kayıtlı' : 'Anahtar yok'}
                                                {preview ? <span className="text-slate-400">{` · ${preview}${enabledModels.length > 2 ? ` +${enabledModels.length - 2}` : ''}`}</span> : null}
                                            </p>
                                        </div>
                                        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
                                    </button>
                                    {open && (
                                        <div className="border-t border-site-border px-4 py-4 sm:px-5">
                                    <ProviderForm
                                        draft={draft}
                                        hasApiKey={provider.has_api_key}
                                        hasAdminApiKey={provider.has_admin_api_key}
                                        slugLocked
                                        formatOptions={enabledFormats}
                                        discoveredModels={discoveredCatalogs[provider.slug] || []}
                                        selectedDiscoveredModels={selectedCatalogModels[provider.slug] || []}
                                        discoveringModels={discoveringKey === provider.slug}
                                        discoverError={discoverErrors[provider.slug] || ''}
                                        onDiscoverModels={() => discoverModels(provider.slug, draft, provider.slug)}
                                        onToggleDiscoveredModel={(identifier) => toggleDiscoveredModel(provider.slug, identifier)}
                                        onAddSelectedModels={() => {
                                            const selected = new Set(selectedCatalogModels[provider.slug] || []);
                                            const existing = new Set(draft.models.map((model) => (model.identifier || '').trim()).filter(Boolean));
                                            const rows = (discoveredCatalogs[provider.slug] || []).filter((model) => selected.has(model.identifier) && !existing.has((model.identifier || '').trim()) && modelAllowedForDriver(draft.driver, model.kind));
                                            updateDraft(provider.slug, { ...draft, models: mergeDiscoveredModels(draft.models, rows) });
                                            setSelectedCatalogModels((current) => ({ ...current, [provider.slug]: [] }));
                                        }}
                                        onChange={(next) => updateDraft(provider.slug, next)}
                                        onModelChange={(index, patch) => updateModel(provider.slug, index, patch)}
                                        onMakeDefault={(index) => makeDefault(provider.slug, index)}
                                        onRemoveModel={(index) => removeModel(provider.slug, index)}
                                        onAddModel={() => addModel(provider.slug)}
                                        onSave={() => saveProvider(provider.slug)}
                                        onDelete={() => removeProvider(provider.slug, draft.name || provider.name)}
                                        saving={saving === `provider:${provider.slug}`}
                                    />
                                        </div>
                                    )}
                                </section>
                            );
                        })}
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
