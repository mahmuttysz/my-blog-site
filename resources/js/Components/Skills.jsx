import React from 'react';
import { Server, Layout, Database, Cloud } from 'lucide-react';

export default function Skills({ skills, lang }) {
    const isTr = lang === 'tr';

    const categoryIcons = {
        'Backend & Frameworks': Server,
        'Frontend & UI': Layout,
        'Databases & Cache': Database,
        'DevOps & Cloud': Cloud,
    };

    return (
        <section id="skills" className="py-12 border-t border-site-border/60">
            <div className="max-w-4xl mx-auto px-4 sm:px-6">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-8 pb-3 border-b border-site-border flex items-center gap-2 text-site-text font-mono code-prefix">
                    {isTr ? 'Teknoloji & Uzmanlık Alanları' : 'Skills & Tech Stack'}
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {skills.map((skillGroup, index) => {
                        const Icon = categoryIcons[skillGroup.category] || Server;
                        return (
                            <div
                                key={index}
                                className="p-6 rounded-xl border border-site-border bg-site-card hover:border-site-accent/40 transition-all duration-200"
                            >
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="p-2.5 rounded-lg bg-site-accent/10 text-site-accent">
                                        <Icon className="w-5 h-5" />
                                    </div>
                                    <h3 className="text-base font-bold text-site-text font-mono">
                                        {skillGroup.category}
                                    </h3>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {skillGroup.items.map((item, idx) => (
                                        <span
                                            key={idx}
                                            className="px-2.5 py-1 text-xs font-mono rounded bg-slate-900 border border-site-border text-site-muted hover:text-site-accent hover:border-site-accent/40 transition-colors"
                                        >
                                            {item}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
