import { trackEvent } from '../utils/analytics';
import React, { useState } from 'react';
import { ExternalLink, FolderGit2 } from 'lucide-react';
import { GithubIcon } from './Icons';

export default function Projects({ projects, lang }) {
    const isTr = lang === 'tr';
    const [selectedCategory, setSelectedCategory] = useState('all');

    const categories = [
        { id: 'all', tr: 'Tümü', en: 'All' },
        { id: 'laravel', tr: 'Laravel & PHP', en: 'Laravel & PHP' },
        { id: 'dotnet', tr: 'C# / .NET', en: 'C# / .NET' },
        { id: 'nodejs', tr: 'Node.js', en: 'Node.js' },
        { id: 'tools', tr: 'Araçlar & Modüller', en: 'Tools & Modules' },
    ];

    const filteredProjects = selectedCategory === 'all'
        ? projects
        : projects.filter(p => p.category === selectedCategory || (selectedCategory === 'laravel' && (p.category === 'php' || p.category === 'laravel')));

    return (
        <section id="projects" className="py-12 border-t border-site-border/60">
            <div className="max-w-4xl mx-auto px-4 sm:px-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8 pb-3 border-b border-site-border">
                    <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-site-text font-mono code-prefix">
                        {isTr ? 'Projeler' : 'Projects'}
                    </h2>

                    {/* Filter Pills */}
                    <div className="flex flex-wrap gap-2">
                        {categories.map((cat) => (
                            <button
                                key={cat.id}
                                onClick={() => setSelectedCategory(cat.id)}
                                className={`px-3 py-1 text-xs font-mono rounded-md border transition-all ${
                                    selectedCategory === cat.id
                                        ? 'bg-site-accent/15 border-site-accent text-site-accent font-semibold'
                                        : 'bg-site-card border-site-border text-site-muted hover:text-site-text hover:border-site-border-light'
                                }`}
                            >
                                {isTr ? cat.tr : cat.en}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Project Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {filteredProjects.map((project) => (
                        <div
                            key={project.id}
                            className="bg-site-card border border-site-border p-6 rounded-xl flex flex-col justify-between transition-all duration-200 hover:border-site-accent hover:-translate-y-1 hover:shadow-xl hover:shadow-cyan-950/20 group"
                        >
                            <div>
                                <div className="flex items-start justify-between gap-3 mb-3">
                                    <div className="flex items-center gap-2">
                                        <FolderGit2 className="w-5 h-5 text-site-accent shrink-0" />
                                        <h3 className="text-lg font-bold text-site-text group-hover:text-site-accent transition-colors">
                                            {isTr ? project.title_tr : project.title_en}
                                        </h3>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        {project.github_url && (
                                            <a
                                                href={project.github_url}
                                                data-analytics-project="true"
                                                onClick={() => trackEvent('project_github_click', { project_id: project.id })}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                aria-label="GitHub Repository"
                                                className="text-site-muted hover:text-site-accent transition-colors p-1"
                                            >
                                                <GithubIcon className="w-4 h-4" />
                                            </a>
                                        )}
                                        {project.live_url && (
                                            <a
                                                href={project.live_url}
                                                data-analytics-project="true"
                                                onClick={() => trackEvent('project_demo_click', { project_id: project.id })}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                aria-label="Live Demo"
                                                className="text-site-muted hover:text-site-accent transition-colors p-1"
                                            >
                                                <ExternalLink className="w-4 h-4" />
                                            </a>
                                        )}
                                    </div>
                                </div>
                                <p className="text-site-muted text-sm leading-relaxed mb-6">
                                    {isTr ? project.description_tr : project.description_en}
                                </p>
                            </div>

                            {/* Tech Badges */}
                            {project.tags && project.tags.length > 0 && (
                                <div className="flex flex-wrap gap-2 pt-2 border-t border-site-border/40">
                                    {project.tags.map((tag, idx) => (
                                        <span
                                            key={idx}
                                            className="bg-site-accent/10 border border-site-accent/20 text-site-accent text-xs px-2.5 py-0.5 rounded font-mono font-medium"
                                        >
                                            {tag}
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
