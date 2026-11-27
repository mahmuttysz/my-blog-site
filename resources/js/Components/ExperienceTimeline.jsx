import React from 'react';
import { Calendar, Building2 } from 'lucide-react';

export default function ExperienceTimeline({ experiences, lang }) {
    const isTr = lang === 'tr';

    const formatPeriod = (exp) => {
        if (isTr && exp.period_tr) return exp.period_tr;
        if (!isTr && exp.period_en) return exp.period_en;
        if (!exp.start_date) return '';

        const formatDate = (dateStr, locale) => {
            if (!dateStr) return '';
            const [y, m, d] = dateStr.split('T')[0].split('-');
            const date = new Date(Number(y), (Number(m) || 1) - 1, Number(d) || 1);
            return date.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
        };

        const start = formatDate(exp.start_date, isTr ? 'tr-TR' : 'en-US');
        if (!exp.end_date) {
            return `${start} — ${isTr ? 'Devam Ediyor' : 'Present'}`;
        }
        const end = formatDate(exp.end_date, isTr ? 'tr-TR' : 'en-US');
        return `${start} — ${end}`;
    };

    return (
        <section id="experiences" className="py-12 border-t border-site-border/60">
            <div className="max-w-4xl mx-auto px-4 sm:px-6">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-12 pb-3 border-b border-site-border flex items-center gap-2 text-site-text font-mono code-prefix">
                    {isTr ? 'Deneyimler' : 'Work Experience'}
                </h2>

                <div className="relative border-l-2 border-site-border pl-6 ml-3 space-y-12">
                    {experiences.map((exp) => (
                        <div key={exp.id} className="timeline-dot group">
                            {/* Role & Company Header */}
                            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 mb-2">
                                <h3 className="text-lg font-bold text-site-text group-hover:text-site-accent transition-colors">
                                    {isTr ? exp.role_tr : exp.role_en}
                                </h3>
                                <div className="inline-flex items-center gap-1.5 text-xs text-site-muted font-mono bg-site-card border border-site-border px-2.5 py-1 rounded-md shrink-0">
                                    <Calendar className="w-3.5 h-3.5 text-site-accent" />
                                    <span>{formatPeriod(exp)}</span>
                                    {!exp.end_date && (
                                        <span className="inline-flex items-center gap-1 ml-1 px-1.5 py-0.2 rounded text-[10px] font-sans font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                            <span>{isTr ? 'Aktif' : 'Active'}</span>
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Company Name */}
                            <div className="flex items-center gap-2 text-sm font-semibold text-site-accent font-mono mb-4">
                                <Building2 className="w-4 h-4 shrink-0" />
                                <span>{exp.company}</span>
                            </div>

                            {/* Description */}
                            <div className="text-site-muted text-sm leading-relaxed whitespace-pre-line mb-4 bg-site-card/50 p-4 rounded-lg border border-site-border/50">
                                {isTr ? exp.description_tr : exp.description_en}
                            </div>

                            {/* Tech Stack */}
                            {exp.technologies && exp.technologies.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                    {exp.technologies.map((tech, idx) => (
                                        <span
                                            key={idx}
                                            className="px-2 py-0.5 text-xs font-mono rounded bg-slate-900/80 text-site-muted border border-site-border/60"
                                        >
                                            {tech}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
