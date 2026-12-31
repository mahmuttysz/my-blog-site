import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarClock, Clock, Filter, RefreshCw, RotateCcw, Search, Wallet } from 'lucide-react';
import DatePicker from '../../../Components/DatePicker';
import { formatSiteDate, formatSiteDateTime } from '../../../utils/date';

const PRESETS = [
    ['24h', 'Son 24 saat'],
    ['today', 'Bugün'],
    ['7d', 'Son 7 gün'],
    ['30d', 'Son 30 gün'],
    ['month', 'Bu ay'],
    ['custom', 'Özel tarih-saat'],
];

const STATUS_FILTERS = [
    ['all', 'Tümü'],
    ['ok', 'Okunan'],
    ['skipped', 'Bilgi / Bakiye yok'],
    ['error', 'Hata'],
];

const todayIsoDate = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const monthStartIsoDate = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}-01`;
};

const timeInputClass = 'rounded-lg border border-site-border bg-site-bg px-3 py-2 text-sm text-slate-100 focus:border-site-accent outline-none transition-colors';

function UsageSkeleton() {
    return (
        <div className="space-y-4 animate-pulse">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[0, 1, 2, 3].map((item) => (
                    <div key={item} className="rounded-xl border border-site-border bg-site-card p-4 space-y-2.5">
                        <div className="h-3 w-24 rounded bg-slate-800" />
                        <div className="h-7 w-28 rounded bg-slate-800" />
                    </div>
                ))}
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {[0, 1, 2].map((item) => (
                    <div key={item} className="rounded-2xl border border-site-border bg-site-card p-5 space-y-4">
                        <div className="flex items-start justify-between">
                            <div className="space-y-2">
                                <div className="h-4 w-28 rounded bg-slate-800" />
                                <div className="h-3 w-20 rounded bg-slate-800/80" />
                            </div>
                            <div className="h-5 w-16 rounded-full bg-slate-800" />
                        </div>
                        <div className="h-9 w-32 rounded bg-slate-800" />
                        <div className="space-y-2 border-t border-site-border/70 pt-3">
                            <div className="h-3.5 w-full rounded bg-slate-800/80" />
                            <div className="h-3.5 w-5/6 rounded bg-slate-800/80" />
                            <div className="h-3.5 w-2/3 rounded bg-slate-800/80" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default function UsagePanel({ adminPrefix }) {
    const [usage, setUsage] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const [preset, setPreset] = useState('month');
    const [fromDate, setFromDate] = useState(monthStartIsoDate);
    const [fromTime, setFromTime] = useState('00:00');
    const [toDate, setToDate] = useState(todayIsoDate);
    const [toTime, setToTime] = useState('23:59');
    const [filterError, setFilterError] = useState('');

    const [statusFilter, setStatusFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');

    const cacheRef = useRef({});
    const abortRef = useRef(null);

    const buildParams = (nextPreset = preset, customRange = null) => {
        if (nextPreset === 'custom') {
            const fd = customRange?.fromDate ?? fromDate;
            const ft = customRange?.fromTime ?? fromTime;
            const td = customRange?.toDate ?? toDate;
            const tt = customRange?.toTime ?? toTime;

            return {
                preset: 'custom',
                from: `${fd} ${ft || '00:00'}`,
                to: `${td} ${tt || '23:59'}`,
            };
        }

        return { preset: nextPreset };
    };

    const cacheKeyFor = (params) => JSON.stringify(params);

    const load = async (nextPreset = preset, customRange = null, { force = false } = {}) => {
        const params = buildParams(nextPreset, customRange);
        const key = cacheKeyFor(params);

        if (!force && cacheRef.current[key]) {
            setError('');
            setUsage(cacheRef.current[key]);
            return;
        }

        if (abortRef.current) {
            abortRef.current.abort();
        }
        const controller = new AbortController();
        abortRef.current = controller;

        setBusy(true);
        setError('');

        try {
            const response = await window.axios.get(`/${adminPrefix}/ai-settings/usage`, {
                params,
                signal: controller.signal,
            });
            cacheRef.current[key] = response.data;
            setUsage(response.data);
        } catch (requestError) {
            if (requestError?.code === 'ERR_CANCELED' || requestError?.name === 'CanceledError' || requestError?.name === 'AbortError') {
                return;
            }
            const message = requestError?.response?.data?.message;
            setError(typeof message === 'string' && message !== '' ? message : 'Kullanım okunamadı. Tekrar deneyin.');
        } finally {
            if (abortRef.current === controller) {
                setBusy(false);
            }
        }
    };

    useEffect(() => {
        load('month');
        return () => {
            if (abortRef.current) {
                abortRef.current.abort();
            }
        };
    }, []);

    const selectPreset = (nextPreset) => {
        setFilterError('');
        setPreset(nextPreset);

        if (nextPreset !== 'custom') {
            load(nextPreset);
        }
    };

    const applyCustomRange = () => {
        setFilterError('');

        if (!fromDate || !toDate) {
            setFilterError('Başlangıç ve bitiş tarihini seçin.');
            return;
        }

        const start = new Date(`${fromDate}T${fromTime || '00:00'}:00`);
        const end = new Date(`${toDate}T${toTime || '23:59'}:00`);

        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
            setFilterError('Bitiş tarih-saati başlangıçtan sonra olmalı.');
            return;
        }

        load('custom', { fromDate, fromTime, toDate, toTime }, { force: true });
    };

    const resetFilters = () => {
        setFilterError('');
        setStatusFilter('all');
        setSearchQuery('');
        setPreset('month');
        setFromDate(monthStartIsoDate());
        setFromTime('00:00');
        setToDate(todayIsoDate());
        setToTime('23:59');
        load('month', null, { force: true });
    };

    const providers = usage?.providers || [];

    const filteredProviders = useMemo(() => {
        const q = searchQuery.trim().toLocaleLowerCase('tr');

        return providers.filter((provider) => {
            const isSkipped = !provider.ok && (Boolean(provider.skipped) || (typeof provider.message === 'string' && provider.message.includes('okunmuyor')));
            const isError = !provider.ok && !isSkipped;

            if (statusFilter === 'ok' && !provider.ok) {
                return false;
            }
            if (statusFilter === 'skipped' && !isSkipped) {
                return false;
            }
            if (statusFilter === 'error' && !isError) {
                return false;
            }

            if (q !== '') {
                const haystack = `${provider.name || ''} ${provider.slug || ''} ${provider.message || ''}`.toLocaleLowerCase('tr');
                if (!haystack.includes(q)) {
                    return false;
                }
            }

            return true;
        });
    }, [providers, statusFilter, searchQuery]);

    const summary = usage?.summary || null;

    return (
        <div className="space-y-4">
            {/* Filter Toolbar */}
            <section className="relative overflow-hidden space-y-4 rounded-2xl border border-site-border bg-site-card p-4">
                {busy && (
                    <div className="absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-site-accent/20">
                        <div className="h-full w-1/3 bg-site-accent animate-progressSlide" />
                    </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
                        <CalendarClock className="h-4 w-4 text-site-accent" />
                        <span className="font-medium text-white">Tarih ve saat filtresi</span>
                        {usage?.range?.label && (
                            <span className="rounded-full bg-site-bg px-2.5 py-0.5 text-[11px] font-medium text-slate-300 transition-colors">
                                {usage.range.label}
                                {usage.range.bucket === '1h' ? ' · Saatlik' : ' · Günlük'}
                            </span>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-slate-400">
                            {usage?.fetched_at ? `Son okuma: ${formatSiteDateTime(usage.fetched_at)}` : 'Bakiyeler servislerden okunur.'}
                        </span>
                        <button
                            type="button"
                            onClick={resetFilters}
                            disabled={busy}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-site-border px-3 py-1.5 text-xs text-slate-300 transition-all duration-150 hover:border-site-accent hover:text-white active:scale-[0.97] disabled:opacity-50"
                        >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Sıfırla</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => load(preset, null, { force: true })}
                            disabled={busy}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-site-border bg-site-bg px-3 py-1.5 text-xs font-medium text-slate-100 transition-all duration-150 hover:border-site-accent active:scale-[0.97] disabled:opacity-50"
                        >
                            <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                            <span>{busy ? 'Okunuyor...' : 'Yenile'}</span>
                        </button>
                    </div>
                </div>

                {/* Quick presets */}
                <div className="flex flex-wrap gap-1.5">
                    {PRESETS.map(([id, label]) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => selectPreset(id)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-[0.97] ${preset === id ? 'bg-site-accent text-slate-950 shadow-sm' : 'border border-site-border bg-site-bg/70 text-slate-300 hover:border-site-accent/60 hover:text-white'}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {/* Custom date & time range */}
                {preset === 'custom' && (
                    <div className="space-y-3 rounded-xl border border-site-border bg-site-bg/50 p-3.5 transition-all duration-200">
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                            <div className="space-y-1.5">
                                <span className="block text-xs font-medium text-slate-400">Başlangıç (Tarih &amp; Saat)</span>
                                <div className="grid grid-cols-[1fr_7.5rem] gap-2">
                                    <DatePicker value={fromDate} onChange={setFromDate} placeholder="Başlangıç tarihi" />
                                    <div className="relative flex items-center">
                                        <Clock className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500" />
                                        <input
                                            type="time"
                                            value={fromTime}
                                            onChange={(event) => setFromTime(event.target.value)}
                                            className={`${timeInputClass} w-full pl-8`}
                                            aria-label="Başlangıç saati"
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <span className="block text-xs font-medium text-slate-400">Bitiş (Tarih &amp; Saat)</span>
                                <div className="grid grid-cols-[1fr_7.5rem] gap-2">
                                    <DatePicker value={toDate} onChange={setToDate} placeholder="Bitiş tarihi" />
                                    <div className="relative flex items-center">
                                        <Clock className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500" />
                                        <input
                                            type="time"
                                            value={toTime}
                                            onChange={(event) => setToTime(event.target.value)}
                                            className={`${timeInputClass} w-full pl-8`}
                                            aria-label="Bitiş saati"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs text-slate-500">
                                Saatler Türkiye saatine (Europe/Istanbul) göre alınır. 48 saat ve altındaki aralıklarda saatlik kırılım istenir.
                            </p>
                            <button
                                type="button"
                                onClick={applyCustomRange}
                                disabled={busy}
                                className="inline-flex items-center gap-2 rounded-lg bg-site-accent px-4 py-2 text-xs font-bold text-slate-950 transition-all duration-150 hover:bg-site-accent-hover active:scale-[0.97] disabled:opacity-50"
                            >
                                <Filter className="h-3.5 w-3.5" />
                                <span>Aralığı uygula</span>
                            </button>
                        </div>
                        {filterError && <p className="text-xs text-rose-300">{filterError}</p>}
                    </div>
                )}

                {/* Status & search row */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-site-border pt-3">
                    <div className="flex flex-wrap gap-1.5">
                        {STATUS_FILTERS.map(([id, label]) => (
                            <button
                                key={id}
                                type="button"
                                onClick={() => setStatusFilter(id)}
                                className={`rounded-full px-3 py-1 text-xs font-medium transition-all duration-150 active:scale-[0.97] ${statusFilter === id ? 'bg-slate-200 text-slate-950' : 'border border-site-border text-slate-400 hover:border-slate-500 hover:text-white'}`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                    <div className="relative w-full sm:w-64">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                        <input
                            type="search"
                            value={searchQuery}
                            onChange={(event) => setSearchQuery(event.target.value)}
                            placeholder="Servis ara..."
                            className="w-full rounded-lg border border-site-border bg-site-bg py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-site-accent outline-none transition-colors"
                        />
                    </div>
                </div>

                {usage?.range?.from && usage?.range?.to && (
                    <p className="text-xs text-slate-500">
                        Aktif aralık: <span className="text-slate-300">{formatSiteDateTime(usage.range.from)}</span> — <span className="text-slate-300">{formatSiteDateTime(usage.range.to)}</span>
                    </p>
                )}
            </section>

            {error && (
                <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p>
            )}

            {!usage && busy ? (
                <UsageSkeleton />
            ) : (
                <div className={`space-y-4 transition-opacity duration-200 ${busy ? 'opacity-60 pointer-events-none' : 'opacity-100'}`}>
                    {/* Summary KPI Strip */}
                    {summary && (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="rounded-xl border border-site-border bg-site-card p-4 transition-colors hover:border-slate-600">
                                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Okunan servis</p>
                                <p className="mt-1 text-2xl font-bold text-white">
                                    {summary.ok_count}
                                    <span className="ml-1.5 text-sm font-normal text-slate-500">/ {summary.total_providers}</span>
                                </p>
                            </div>
                            <div className="rounded-xl border border-site-border bg-site-card p-4 transition-colors hover:border-slate-600">
                                <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                                    <Wallet className="h-3.5 w-3.5 text-site-accent" />
                                    <span>Toplam kalan bakiye</span>
                                </p>
                                <p className="mt-1 text-2xl font-bold text-site-accent">
                                    {summary.remaining_usd_formatted ?? '—'}
                                    {summary.remaining_usd_formatted ? <span className="ml-1.5 text-xs font-medium text-slate-400">USD</span> : null}
                                </p>
                            </div>
                            <div className="rounded-xl border border-site-border bg-site-card p-4 transition-colors hover:border-slate-600">
                                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Bilinen harcama</p>
                                <p className="mt-1 text-2xl font-bold text-slate-100">
                                    {summary.spend_usd_formatted ?? '—'}
                                    {summary.spend_usd_formatted ? <span className="ml-1.5 text-xs font-medium text-slate-400">USD</span> : null}
                                </p>
                            </div>
                            <div className="rounded-xl border border-site-border bg-site-card p-4 transition-colors hover:border-slate-600">
                                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Cloudflare aralık</p>
                                <p className="mt-1 text-2xl font-bold text-slate-100">
                                    {summary.period_neurons_formatted ?? '—'}
                                    {summary.period_neurons_formatted ? <span className="ml-1.5 text-xs font-medium text-slate-400">neuron</span> : null}
                                </p>
                            </div>
                        </div>
                    )}

                    {usage && !busy && filteredProviders.length === 0 && (
                        <div className="rounded-2xl border border-site-border bg-site-card p-8 text-center text-sm text-slate-400">
                            Seçili filtrelere uyan servis bulunamadı.
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                        {filteredProviders.map((provider) => {
                            const skipped = !provider.ok && (Boolean(provider.skipped) || (typeof provider.message === 'string' && provider.message.includes('okunmuyor')));

                            return (
                                <article key={provider.slug} className="flex flex-col space-y-4 rounded-2xl border border-site-border bg-site-card p-5 transition-colors hover:border-slate-600">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <h2 className="truncate font-semibold text-white">{provider.name}</h2>
                                            <span className="mt-1 inline-flex rounded-md bg-site-bg px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                                                {provider.supports_range ? 'Tarih-saat filtreli' : 'Anlık bakiye'}
                                            </span>
                                        </div>
                                        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${provider.ok ? 'bg-emerald-400/10 text-emerald-300' : skipped ? 'bg-slate-500/10 text-slate-400' : 'bg-amber-400/10 text-amber-200'}`}>
                                            <span className={`h-1.5 w-1.5 rounded-full ${provider.ok ? 'bg-emerald-400' : skipped ? 'bg-slate-500' : 'bg-amber-300'}`} />
                                            {provider.ok ? 'Okundu' : skipped ? 'Bakiye yok' : 'Okunamadı'}
                                        </span>
                                    </div>

                                    {provider.ok ? (
                                        <div>
                                            <p className="text-3xl font-bold text-site-accent">
                                                {provider.remaining ?? '—'}
                                                {provider.unit && (
                                                    <span className="ml-2 text-sm font-medium text-slate-400">{provider.unit}</span>
                                                )}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-500">{provider.remaining_label || 'Kalan'}</p>
                                        </div>
                                    ) : (
                                        <p className={`text-sm leading-relaxed ${skipped ? 'text-slate-400' : 'text-amber-200'}`}>
                                            {provider.message || 'Bakiye okunamadı.'}
                                        </p>
                                    )}

                                    {provider.used_percent !== null && provider.used_percent !== undefined && (
                                        <div className="space-y-1">
                                            <div className="flex items-center justify-between text-[11px] text-slate-400">
                                                <span>Günlük ücretsiz kota</span>
                                                <span>%{String(provider.used_percent).replace('.', ',')}</span>
                                            </div>
                                            <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                                                <div
                                                    className="h-2 rounded-full bg-site-accent transition-all duration-300"
                                                    style={{ width: `${Math.min(100, provider.used_percent)}%` }}
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {provider.lines?.length > 0 && (
                                        <dl className="space-y-2 border-t border-site-border/70 pt-3">
                                            {provider.lines.map((line) => (
                                                <div key={line.label} className="flex items-center justify-between gap-3 text-sm">
                                                    <dt className="text-slate-400">{line.label}</dt>
                                                    <dd className="font-medium text-slate-100">{line.value}</dd>
                                                </div>
                                            ))}
                                        </dl>
                                    )}

                                    {provider.models?.length > 0 && (
                                        <div className="space-y-1.5 border-t border-site-border/70 pt-3">
                                            <p className="text-xs font-medium text-slate-400">Aralıktaki modeller</p>
                                            {provider.models.map((model) => (
                                                <div key={model.name} className="flex items-center justify-between gap-3 text-xs">
                                                    <span className="truncate font-mono text-slate-300">{model.name}</span>
                                                    <span className="shrink-0 text-slate-100">{model.value}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    <div className="mt-auto space-y-1 pt-2">
                                        {provider.period && (
                                            <p className="text-xs text-slate-500">
                                                Dönem: {provider.period.includes(' / ')
                                                    ? provider.period.split(' / ').map((d) => formatSiteDate(d)).join(' – ')
                                                    : formatSiteDate(provider.period)}
                                            </p>
                                        )}

                                        {provider.ok && provider.message && (
                                            <p className="text-xs text-slate-400">{provider.message}</p>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
