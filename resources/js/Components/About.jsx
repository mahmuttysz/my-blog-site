import React from 'react';
import { ArrowDown, Briefcase, Award, Cpu, Code2 } from 'lucide-react';

export default function About({ profile, lang }) {
    const isTr = lang === 'tr';

    const stats = [
        {
            value: profile.experience_years || '10+',
            label_tr: 'Yıllık Deneyim',
            label_en: 'Years Experience',
            icon: Briefcase,
        },
        {
            value: profile.completed_projects || '40+',
            label_tr: 'Tamamlanan Proje',
            label_en: 'Projects Completed',
            icon: Award,
        },
        {
            value: profile.tech_stack_count || '25+',
            label_tr: 'Teknoloji & Araç',
            label_en: 'Tech & Tool Stack',
            icon: Cpu,
        },
    ];

    return (
        <section id="about" className="py-12 border-t border-site-border/60">
            <div className="max-w-4xl mx-auto px-4 sm:px-6">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-8 pb-3 border-b border-site-border flex items-center gap-2 text-site-text font-mono code-prefix">
                    {isTr ? 'Hakkımda' : 'About Me'}
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start mb-8">
                    {/* Bio Paragraphs */}
                    <div className="md:col-span-2 space-y-4 text-site-muted text-base leading-relaxed whitespace-pre-line">
                        {isTr ? profile.about_tr : profile.about_en}
                    </div>

                    {/* Quick Stats Column */}
                    <div className="space-y-4">
                        {stats.map((stat, idx) => {
                            const IconComponent = stat.icon;
                            return (
                                <div
                                    key={idx}
                                    className="p-4 rounded-xl border border-site-border bg-site-card flex items-center gap-4 hover:border-site-accent/40 transition-colors"
                                >
                                    <div className="p-3 rounded-lg bg-site-accent/10 text-site-accent">
                                        <IconComponent className="w-6 h-6" />
                                    </div>
                                    <div>
                                        <div className="text-2xl font-extrabold text-site-text font-mono">
                                            {stat.value}
                                        </div>
                                        <div className="text-xs text-site-muted font-medium">
                                            {isTr ? stat.label_tr : stat.label_en}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Jump to Contact */}
                <div className="flex justify-end">
                    <a
                        href="#contact"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-site-border bg-site-card text-site-text text-sm font-medium hover:border-site-accent hover:text-site-accent transition-all group"
                    >
                        <span>{isTr ? 'İletişim kurmak için tıklayınız' : 'Get in touch directly'}</span>
                        <span className="transition-transform group-hover:translate-y-0.5">&darr;</span>
                    </a>
                </div>
            </div>
        </section>
    );
}
