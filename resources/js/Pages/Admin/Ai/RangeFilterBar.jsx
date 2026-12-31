import { CalendarClock, Clock, Filter, RefreshCw, RotateCcw } from 'lucide-react';
import DatePicker from '../../../Components/DatePicker';
import { formatSiteDateTime } from '../../../utils/date';

export const RANGE_PRESETS = [
    ['24h', 'Son 24 saat'],
    ['today', 'Bugün'],
    ['7d', 'Son 7 gün'],
    ['30d', 'Son 30 gün'],
    ['month', 'Bu ay'],
    ['custom', 'Özel tarih-saat'],
];

export const todayIsoDate = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

export const monthStartIsoDate = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}-01`;
};

const timeInputClass = 'rounded-lg border border-site-border bg-site-bg px-3 py-2 text-sm text-slate-100 focus:border-site-accent outline-none transition-colors';

export default function RangeFilterBar({
    preset,
    onSelectPreset,
    fromDate,
    setFromDate,
    fromTime,
    setFromTime,
    toDate,
    setToDate,
    toTime,
    setToTime,
    onApplyCustom,
    onReset,
    onRefresh,
    busy,
    filterError,
    range,
    fetchedAt,
    fallbackText = 'Veriler servislerden okunur.',
    children,
}) {
    return (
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
                    {range?.label && (
                        <span className="rounded-full bg-site-bg px-2.5 py-0.5 text-[11px] font-medium text-slate-300 transition-colors">
                            {range.label}
                            {range.bucket === '1h' ? ' · Saatlik' : ' · Günlük'}
                        </span>
                    )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-400">
                        {fetchedAt ? `Son okuma: ${formatSiteDateTime(fetchedAt)}` : fallbackText}
                    </span>
                    <button
                        type="button"
                        onClick={onReset}
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-site-border px-3 py-1.5 text-xs text-slate-300 transition-all duration-150 hover:border-site-accent hover:text-white active:scale-[0.97] disabled:opacity-50"
                    >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Sıfırla</span>
                    </button>
                    <button
                        type="button"
                        onClick={onRefresh}
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-site-border bg-site-bg px-3 py-1.5 text-xs font-medium text-slate-100 transition-all duration-150 hover:border-site-accent active:scale-[0.97] disabled:opacity-50"
                    >
                        <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                        <span>{busy ? 'Okunuyor...' : 'Yenile'}</span>
                    </button>
                </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
                {RANGE_PRESETS.map(([id, label]) => (
                    <button
                        key={id}
                        type="button"
                        onClick={() => onSelectPreset(id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-[0.97] ${preset === id ? 'bg-site-accent text-slate-950 shadow-sm' : 'border border-site-border bg-site-bg/70 text-slate-300 hover:border-site-accent/60 hover:text-white'}`}
                    >
                        {label}
                    </button>
                ))}
            </div>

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
                            onClick={onApplyCustom}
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

            {children}

            {range?.from && range?.to && (
                <p className="text-xs text-slate-500">
                    Aktif aralık: <span className="text-slate-300">{formatSiteDateTime(range.from)}</span> — <span className="text-slate-300">{formatSiteDateTime(range.to)}</span>
                </p>
            )}
        </section>
    );
}
