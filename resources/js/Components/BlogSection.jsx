import React from 'react';
import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import BlogCard from './BlogCard';

export default function BlogSection({ blogs = [], lang }) {
    const isTr = lang === 'tr';
    const latestBlogs = blogs.slice(0, 4);

    return (
        <section id="blog" className="py-12 border-t border-site-border/60">
            <div className="max-w-4xl mx-auto px-4 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-8 pb-3 border-b border-site-border">
                    <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-site-text font-mono code-prefix">
                        {isTr ? 'Blog & Yazılar' : 'Blog & Articles'}
                    </h2>
                    <Link
                        href={isTr ? '/blog' : '/blog?lang=en'}
                        prefetch
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-mono font-semibold text-site-accent hover:text-site-accent-hover transition-colors group shrink-0"
                    >
                        <span>{isTr ? 'Tüm Blog Yazıları' : 'All Blog Posts'}</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                    </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {latestBlogs.map((blog) => (
                        <BlogCard key={blog.id} blog={blog} lang={lang} />
                    ))}
                </div>
            </div>
        </section>
    );
}
