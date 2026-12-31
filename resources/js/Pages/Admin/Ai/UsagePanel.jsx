import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Wallet } from 'lucide-react';
import { formatSiteDate } from '../../../utils/date';
import RangeFilterBar, { monthStartIsoDate, todayIsoDate } from './RangeFilterBar';

const STATUS_FILTERS = [
    ['all', 'Tümü'],
    ['ok', 'Okunan'],
    ['skipped', 'Bilgi / Bakiye yok'],
    ['error', 'Hata'],
];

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
            return {
                preset: 'custom',
                from: `${customRange?.fromDate ?? fromDate} ${(customRange?.fromTime ?? fromTime) || '00:00'}`,
                to: `${customRange?.toDate ?? toDate} ${(customRange?.toTime ?? toTime) || '23:59'}`,
            };
        }

        return { preset: nextPreset };
    };

    const load = async (nextPreset = preset, customRange = null, { force = false } = {}) => {
        const params = buildParams(nextPreset, customRange);
        const key = JSON.stringify(params);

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
            <RangeFilterBar
                preset={preset}
                onSelectPreset={selectPreset}
                fromDate={fromDate}
                setFromDate={setFromDate}
                fromTime={fromTime}
                setFromTime={setFromTime}
                toDate={toDate}
                setToDate={setToDate}
                toTime={toTime}
                setToTime={setToTime}
                onApplyCustom={applyCustomRange}
                onReset={resetFilters}
                onRefresh={() => load(preset, null, { force: true })}
                busy={busy}
                filterError={filterError}
                range={usage?.range}
                fetchedAt={usage?.fetched_at}
                fallbackText="Bakiyeler servislerden okunur."
            >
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
            </RangeFilterBar>

            {error && (
                <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p>
            )}

            {!usage && busy ? (
                <UsageSkeleton />
            ) : (
                <div className={`space-y-4 transition-opacity duration-200 ${busy ? 'opacity-60 pointer-events-none' : 'opacity-100'}`}>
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
