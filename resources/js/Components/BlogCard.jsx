import React from 'react';
import { Link } from '@inertiajs/react';
import { Clock, ArrowRight } from 'lucide-react';
import { formatSiteDate } from '../utils/date';

export default function BlogCard({ blog, lang }) {
    const isTr = lang === 'tr';
    const blogHref = isTr
        ? `/blog/${blog.slug}`
        : `/blog/${blog.slug_en || blog.slug}${(!blog.slug_en || blog.slug_en === blog.slug) ? '?lang=en' : ''}`;

    return (
        <article className="p-6 rounded-xl border border-site-border bg-site-card hover:border-site-accent transition-all duration-200 flex flex-col justify-between group hover:-translate-y-1 hover:shadow-xl hover:shadow-cyan-950/20 overflow-hidden">
            <div>
                {/* Cover Image if available */}
                {blog.cover_image && (
                    <Link
                        href={blogHref}
                        prefetch
                        className="block -mx-6 -mt-6 mb-4 overflow-hidden bg-slate-950 aspect-[16/9]"
                    >
                        <img
                            src={blog.cover_image}
                            loading="lazy"
                            decoding="async"
                            alt={isTr ? blog.title_tr : blog.title_en}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            onError={(e) => {
                                e.target.parentElement.style.display = 'none';
                            }}
                        />
                    </Link>
                )}

                {/* Meta: Date & Read Time */}
                <div className="flex items-center gap-3 text-xs font-mono text-site-muted mb-3">
                    <span>{formatSiteDate(blog.published_date, lang)}</span>
                    <span>•</span>
                    <div className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-site-accent" />
                        <span>
                            {blog.read_time}{' '}
                            {isTr ? 'dakika' : Number(blog.read_time) === 1 ? 'minute' : 'minutes'}
                        </span>
                    </div>
                </div>

                {/* Title */}
                <h3 className="text-base sm:text-lg font-bold text-site-text group-hover:text-site-accent transition-colors mb-3 leading-snug">
                    <Link href={blogHref} prefetch>
                        {isTr ? blog.title_tr : blog.title_en}
                    </Link>
                </h3>

                {/* Summary */}
                <p className="text-site-muted text-sm leading-relaxed mb-6">
                    {isTr ? blog.summary_tr : blog.summary_en}
                </p>
            </div>

            <div>
                {/* Tags */}
                {blog.tags && blog.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-4">
                        {blog.tags.map((tag, idx) => (
                            <span
                                key={idx}
                                className="px-2 py-0.5 text-xs font-mono rounded bg-slate-900 text-site-muted border border-site-border"
                            >
                                #{tag}
                            </span>
                        ))}
                    </div>
                )}

                {/* Read More Link */}
                <Link
                    href={blogHref}
                    prefetch
                    className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-site-accent hover:text-site-accent-hover group/link"
                >
                    <span>{isTr ? 'Yazıyı Oku' : 'Read Article'}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover/link:translate-x-1" />
                </Link>
            </div>
        </article>
    );
}
