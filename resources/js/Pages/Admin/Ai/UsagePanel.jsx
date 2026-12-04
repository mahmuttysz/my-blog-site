import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { formatSiteDate, formatSiteDateTime } from '../../../utils/date';

export default function UsagePanel({ adminPrefix }) {
    const [usage, setUsage] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const load = async () => {
        setBusy(true);
        setError('');

        try {
            const response = await window.axios.get(`/${adminPrefix}/ai-settings/usage`);
            setUsage(response.data);
        } catch (requestError) {
            const message = requestError?.response?.data?.message;
            setError(typeof message === 'string' && message !== '' ? message : 'Kullanım okunamadı. Tekrar deneyin.');
        } finally {
            setBusy(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-400">
                    {usage?.fetched_at ? `Son okuma: ${formatSiteDateTime(usage.fetched_at)}` : 'Bakiyeler servislerden okunur.'}
                </p>
                <button
                    type="button"
                    onClick={load}
                    disabled={busy}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-site-border text-sm text-slate-200 hover:border-site-accent disabled:opacity-50"
                >
                    <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                    <span>{busy ? 'Okunuyor...' : 'Yenile'}</span>
                </button>
            </div>

            {error && (
                <p className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-sm text-rose-200">{error}</p>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {(usage?.providers || []).map((provider) => {
                    const skipped = !provider.ok && typeof provider.message === 'string' && provider.message.includes('okunmuyor');

                    return (
                    <article key={provider.slug} className="space-y-4 rounded-2xl border border-site-border bg-site-card p-5">
                        <div className="flex items-start justify-between gap-3">
                            <h2 className="font-semibold text-white">{provider.name}</h2>
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${provider.ok ? 'bg-emerald-400/10 text-emerald-300' : skipped ? 'bg-slate-500/10 text-slate-400' : 'bg-amber-400/10 text-amber-200'}`}>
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
                                <p className="mt-1 text-xs text-slate-500">Kalan</p>
                            </div>
                        ) : (
                            <p className={`text-sm leading-relaxed ${skipped ? 'text-slate-400' : 'text-amber-200'}`}>{provider.message || 'Bakiye okunamadı.'}</p>
                        )}

                        {provider.used_percent !== null && provider.used_percent !== undefined && (
                            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                                <div
                                    className="h-2 rounded-full bg-site-accent"
                                    style={{ width: `${Math.min(100, provider.used_percent)}%` }}
                                />
                            </div>
                        )}

                        {provider.lines?.length > 0 && (
                            <dl className="space-y-2">
                                {provider.lines.map((line) => (
                                    <div key={line.label} className="flex items-center justify-between gap-3 text-sm">
                                        <dt className="text-slate-400">{line.label}</dt>
                                        <dd className="text-slate-100 font-medium">{line.value}</dd>
                                    </div>
                                ))}
                            </dl>
                        )}

                        {provider.models?.length > 0 && (
                            <div className="space-y-1.5">
                                <p className="text-xs font-medium text-slate-400">Bugünkü modeller</p>
                                {provider.models.map((model) => (
                                    <div key={model.name} className="flex items-center justify-between gap-3 text-xs">
                                        <span className="text-slate-300 font-mono truncate">{model.name}</span>
                                        <span className="text-slate-100 shrink-0">{model.value}</span>
                                    </div>
                                ))}
                            </div>
                        )}

                        {provider.period && (
                            <p className="text-xs text-slate-500">Dönem: {formatSiteDate(provider.period)}</p>
                        )}

                        {provider.ok && provider.message && (
                            <p className="text-xs text-slate-400">{provider.message}</p>
                        )}
                    </article>
                    );
                })}
            </div>
        </div>
    );
}
