import { useEffect, useRef, useState } from 'react';
import { formatSiteDate } from '../../../utils/date';
import RangeFilterBar, { monthStartIsoDate, todayIsoDate } from './RangeFilterBar';

function SpendingSkeleton() {
    return (
        <div className="space-y-4 animate-pulse">
            <div className="rounded-2xl border border-site-border bg-site-card p-5 space-y-2.5">
                <div className="h-3 w-36 rounded bg-slate-800" />
                <div className="h-9 w-40 rounded bg-slate-800" />
                <div className="h-3 w-2/3 rounded bg-slate-800/80" />
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {[0, 1].map((item) => (
                    <div key={item} className="rounded-2xl border border-site-border bg-site-card p-5 space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="h-4 w-28 rounded bg-slate-800" />
                            <div className="h-5 w-16 rounded-full bg-slate-800" />
                        </div>
                        <div className="h-9 w-32 rounded bg-slate-800" />
                        <div className="space-y-2 border-t border-site-border/70 pt-3">
                            <div className="h-3.5 w-full rounded bg-slate-800/80" />
                            <div className="h-3.5 w-4/5 rounded bg-slate-800/80" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default function SpendingPanel({ adminPrefix }) {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const [preset, setPreset] = useState('month');
    const [fromDate, setFromDate] = useState(monthStartIsoDate);
    const [fromTime, setFromTime] = useState('00:00');
    const [toDate, setToDate] = useState(todayIsoDate);
    const [toTime, setToTime] = useState('23:59');
    const [filterError, setFilterError] = useState('');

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
            setData(cacheRef.current[key]);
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
            const response = await window.axios.get(`/${adminPrefix}/ai-settings/spending`, {
                params,
                signal: controller.signal,
            });
            cacheRef.current[key] = response.data;
            setData(response.data);
        } catch (requestError) {
            if (requestError?.code === 'ERR_CANCELED' || requestError?.name === 'CanceledError' || requestError?.name === 'AbortError') {
                return;
            }
            const message = requestError?.response?.data?.message;
            setError(typeof message === 'string' && message !== '' ? message : 'Harcama verisi okunamadı. Tekrar deneyin.');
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
        setPreset('month');
        setFromDate(monthStartIsoDate());
        setFromTime('00:00');
        setToDate(todayIsoDate());
        setToTime('23:59');
        load('month', null, { force: true });
    };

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
                range={data?.range}
                fetchedAt={data?.fetched_at}
                fallbackText="Harcama verileri servislerden okunur."
            />

            {error && (
                <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p>
            )}

            {!data && busy ? (
                <SpendingSkeleton />
            ) : (
                <div className={`space-y-4 transition-opacity duration-200 ${busy ? 'opacity-60 pointer-events-none' : 'opacity-100'}`}>
                    {data?.has_spend_data && (
                        <div className="rounded-2xl border border-site-border bg-site-card p-5 transition-colors hover:border-slate-600">
                            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Toplam bilinen harcama</p>
                            <p className="mt-1.5 text-3xl font-bold text-site-accent">
                                {data.total_spend_formatted}
                                <span className="ml-2 text-sm font-medium text-slate-400">USD</span>
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                                OpenRouter toplam/anahtar harcaması ve Anthropic seçili aralık raporu dahildir. DeepSeek ve Cloudflare USD harcama geçmişi döndürmez.
                            </p>
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        {(data?.providers || []).map((provider) => {
                            const skipped = Boolean(provider.skipped);
                            const hasSpend = provider.spend_formatted !== null && provider.spend_formatted !== undefined;
                            const dailyRows = Array.isArray(provider.daily) ? provider.daily : [];
                            const maxDaily = dailyRows.reduce((max, row) => Math.max(max, Number(row.amount) || 0), 0);

                            return (
                                <article key={provider.slug} className="space-y-4 rounded-2xl border border-site-border bg-site-card p-5 transition-colors hover:border-slate-600">
                                    <div className="flex items-start justify-between gap-3">
                                        <h2 className="font-semibold text-white">{provider.name}</h2>
                                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${provider.ok ? 'bg-emerald-400/10 text-emerald-300' : skipped ? 'bg-slate-500/10 text-slate-400' : 'bg-amber-400/10 text-amber-200'}`}>
                                            <span className={`h-1.5 w-1.5 rounded-full ${provider.ok ? 'bg-emerald-400' : skipped ? 'bg-slate-500' : 'bg-amber-300'}`} />
                                            {provider.ok ? (hasSpend ? 'Okundu' : 'Sadece kullanım') : skipped ? 'Bilgi yok' : 'Okunamadı'}
                                        </span>
                                    </div>

                                    {hasSpend ? (
                                        <div>
                                            <p className="text-3xl font-bold text-site-accent">
                                                {provider.spend_formatted}
                                                <span className="ml-2 text-sm font-medium text-slate-400">{provider.unit || 'USD'}</span>
                                            </p>
                                            <p className="mt-1 text-xs text-slate-500">{provider.spend_label || 'Harcama'}</p>
                                        </div>
                                    ) : !provider.ok ? (
                                        <p className={`text-sm leading-relaxed ${skipped ? 'text-slate-400' : 'text-amber-200'}`}>
                                            {provider.message || 'Harcama verisi okunamadı.'}
                                        </p>
                                    ) : null}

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

                                    {dailyRows.length > 0 && (
                                        <div className="space-y-2 border-t border-site-border pt-3">
                                            <p className="text-xs font-medium text-slate-400">Dönem içi harcama</p>
                                            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                                                {dailyRows.map((row) => {
                                                    const percent = maxDaily > 0 ? Math.min(100, ((Number(row.amount) || 0) / maxDaily) * 100) : 0;

                                                    return (
                                                        <div key={row.date} className="space-y-1">
                                                            <div className="flex items-center justify-between gap-3 text-xs">
                                                                <span className="text-slate-400">{formatSiteDate(row.date)}</span>
                                                                <span className="font-medium text-slate-100">{row.formatted}</span>
                                                            </div>
                                                            <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                                                                <div
                                                                    className="h-1.5 rounded-full bg-site-accent transition-all duration-300"
                                                                    style={{ width: `${percent}%` }}
                                                                />
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    {provider.models?.length > 0 && (
                                        <div className="space-y-1.5 border-t border-site-border pt-3">
                                            <p className="text-xs font-medium text-slate-400">Aralıktaki modeller</p>
                                            {provider.models.map((model) => (
                                                <div key={model.name} className="flex items-center justify-between gap-3 text-xs">
                                                    <span className="truncate font-mono text-slate-300">{model.name}</span>
                                                    <span className="shrink-0 text-slate-100">{model.value}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}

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
                                </article>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
