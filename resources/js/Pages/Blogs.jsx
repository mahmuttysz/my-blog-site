import { trackEvent } from '../utils/analytics';
import React, { useEffect, useRef, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { ArrowLeft, Search, BookOpen, ChevronLeft, ChevronRight } from 'lucide-react';
import Navbar from '../Components/Navbar';
import BlogCard from '../Components/BlogCard';
import Footer from '../Components/Footer';

export default function Blogs({
    profile,
    blogs,
    allTags = [],
    filters = {},
    socials = [],
    initialLang = 'tr',
}) {
    const lang = initialLang;
    const [searchQuery, setSearchQuery] = useState(filters.search || '');
    const [selectedTags, setSelectedTags] = useState(Array.isArray(filters.tags) ? filters.tags : []);
    const isFirstRender = useRef(true);

    const isTr = lang === 'tr';
    const introDescription = isTr
        ? 'Yazılım geliştirme, DevOps, Laravel, React, Docker ve bulut mimarileri üzerine teknik makaleler.'
        : 'Technical articles on software engineering, DevOps, Laravel, React, Docker, and cloud architectures.';
    const items = blogs?.data || [];
    const currentPage = blogs?.current_page || 1;
    const lastPage = blogs?.last_page || 1;
    const total = blogs?.total ?? items.length;

    const applyFilters = (nextSearch, nextTags) => {
        const params = {};
        if (nextSearch.trim()) {
            params.search = nextSearch.trim();
        }
        if (nextTags.length > 0) {
            params.tags = nextTags.join(',');
        }
        if (lang === 'en') {
            params.lang = 'en';
        }
        router.get('/blog', params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            only: ['blogs', 'filters'],
            showProgress: false,
            onSuccess: (page) => {
                if (nextSearch.trim()) trackEvent('blog_search', { result_count: page.props.blogs?.total });
                if (nextTags.length) trackEvent('tag_filter', { tag_count: nextTags.length });
            },
        });
    };

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }
        const timer = setTimeout(() => {
            applyFilters(searchQuery, selectedTags);
        }, 300);

        return () => clearTimeout(timer);
    }, [searchQuery]);

    const handleTagClick = (tag) => {
        if (!tag) {
            setSelectedTags([]);
            applyFilters(searchQuery, []);
            return;
        }
        const nextTags = selectedTags.includes(tag)
            ? selectedTags.filter((t) => t !== tag)
            : [...selectedTags, tag];
        setSelectedTags(nextTags);
        applyFilters(searchQuery, nextTags);
    };

    const pageNumbers = Array.from({ length: lastPage }, (_, idx) => idx + 1);

    const buildPageUrl = (pageNum) => {
        const params = new URLSearchParams();
        if (searchQuery.trim()) {
            params.set('search', searchQuery.trim());
        }
        if (selectedTags.length > 0) {
            params.set('tags', selectedTags.join(','));
        }
        if (lang === 'en') {
            params.set('lang', 'en');
        }
        if (pageNum > 1) {
            params.set('page', String(pageNum));
        }
        const qs = params.toString();
        return qs ? `/blog?${qs}` : '/blog';
    };

    return (
        <div className="min-h-screen flex flex-col bg-site-bg text-site-text font-sans antialiased">
            <Navbar lang={lang} setLang={(next) => {
                if (next === lang) return;
                trackEvent('language_change', { language: next });
                const params = new URLSearchParams(buildPageUrl(currentPage).split('?')[1] || '');
                if (next === 'en') params.set('lang', 'en');
                else params.delete('lang');
                router.get('/blog', Object.fromEntries(params), {
                    preserveScroll: true,
                    preserveState: true,
                    only: ['initialLang', 'head'],
                    showProgress: false,
                });
            }} />

            <main className="flex-1 py-10 sm:py-14">
                <div className="max-w-4xl mx-auto px-4 sm:px-6">
                    {/* Back to Home */}
                    <div className="mb-6">
                        <Link
                            href={isTr ? '/' : '/?lang=en'}
                            prefetch
                            className="inline-flex items-center gap-1.5 text-xs font-mono text-site-muted hover:text-site-accent transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            <span>{isTr ? 'Ana Sayfaya Dön' : 'Back to Home'}</span>
                        </Link>
                    </div>

                    {/* Page Header */}
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-site-border">
                        <div>
                            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-site-text font-mono code-prefix">
                                Blog
                            </h1>
                            <p className="text-sm text-site-muted mt-2">
                                {introDescription}
                            </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-site-border bg-site-card text-xs font-mono text-site-muted">
                            <BookOpen className="w-3.5 h-3.5 text-site-accent" />
                            <span>
                                {total} {isTr ? 'Yazı' : 'Posts'}
                            </span>
                        </span>
                    </div>

                    {/* Search & Tag Filter */}
                    <div className="space-y-4 mb-8">
                        <div className="relative">
                            <Search className="w-4 h-4 text-site-muted absolute left-3.5 top-3" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder={isTr ? 'Yazılarda ara...' : 'Search articles...'}
                                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-site-border bg-site-card text-site-text text-sm focus:outline-none focus:border-site-accent transition-colors"
                            />
                        </div>

                        {allTags.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() => handleTagClick('')}
                                    className={`px-3 py-1 rounded-full text-xs font-mono border transition-colors cursor-pointer ${
                                        selectedTags.length === 0
                                            ? 'bg-site-accent text-slate-950 border-site-accent font-bold'
                                            : 'border-site-border bg-site-card text-site-muted hover:text-site-text'
                                    }`}
                                >
                                    {isTr ? 'Tümü' : 'All'}
                                </button>
                                {allTags.map((tag) => {
                                    const isSelected = selectedTags.includes(tag);
                                    return (
                                        <button
                                            key={tag}
                                            type="button"
                                            onClick={() => handleTagClick(tag)}
                                            aria-pressed={isSelected}
                                            className={`px-3 py-1 rounded-full text-xs font-mono border transition-colors cursor-pointer ${
                                                isSelected
                                                    ? 'bg-site-accent text-slate-950 border-site-accent font-bold'
                                                    : 'border-site-border bg-site-card text-site-muted hover:text-site-text'
                                            }`}
                                        >
                                            #{tag}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Articles Grid */}
                    {items.length > 0 ? (
                        <>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {items.map((blog) => (
                                    <BlogCard key={blog.id} blog={blog} lang={lang} />
                                ))}
                            </div>

                            {/* Pagination (4 per page) */}
                            {lastPage > 1 && (
                                <nav
                                    aria-label={isTr ? 'Sayfalama' : 'Pagination'}
                                    className="mt-10 flex flex-wrap items-center justify-center gap-2"
                                >
                                    {currentPage > 1 ? (
                                        <Link
                                            href={buildPageUrl(currentPage - 1)}
                                            prefetch
                                            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-site-border bg-site-card text-xs font-mono text-site-muted hover:text-site-accent hover:border-site-accent transition-colors"
                                        >
                                            <ChevronLeft className="w-4 h-4" />
                                            <span>{isTr ? 'Önceki' : 'Previous'}</span>
                                        </Link>
                                    ) : (
                                        <span className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-site-border/50 bg-site-card/40 text-xs font-mono text-site-muted/40 cursor-not-allowed">
                                            <ChevronLeft className="w-4 h-4" />
                                            <span>{isTr ? 'Önceki' : 'Previous'}</span>
                                        </span>
                                    )}

                                    {pageNumbers.map((pageNum) => (
                                        <Link
                                            key={pageNum}
                                            href={buildPageUrl(pageNum)}
                                            prefetch
                                            aria-current={pageNum === currentPage ? 'page' : undefined}
                                            className={`px-3.5 py-2 rounded-lg border text-xs font-mono transition-colors ${
                                                pageNum === currentPage
                                                    ? 'bg-site-accent text-slate-950 border-site-accent font-bold'
                                                    : 'border-site-border bg-site-card text-site-muted hover:text-site-accent hover:border-site-accent'
                                            }`}
                                        >
                                            {pageNum}
                                        </Link>
                                    ))}

                                    {currentPage < lastPage ? (
                                        <Link
                                            href={buildPageUrl(currentPage + 1)}
                                            prefetch
                                            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-site-border bg-site-card text-xs font-mono text-site-muted hover:text-site-accent hover:border-site-accent transition-colors"
                                        >
                                            <span>{isTr ? 'Sonraki' : 'Next'}</span>
                                            <ChevronRight className="w-4 h-4" />
                                        </Link>
                                    ) : (
                                        <span className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-site-border/50 bg-site-card/40 text-xs font-mono text-site-muted/40 cursor-not-allowed">
                                            <span>{isTr ? 'Sonraki' : 'Next'}</span>
                                            <ChevronRight className="w-4 h-4" />
                                        </span>
                                    )}
                                </nav>
                            )}
                        </>
                    ) : (
                        <div className="p-10 rounded-xl border border-site-border bg-site-card text-center text-sm text-site-muted">
                            {isTr ? 'Aramanızla eşleşen yazı bulunamadı.' : 'No articles matched your filter.'}
                        </div>
                    )}
                </div>
            </main>

            <Footer profile={profile} lang={lang} socials={socials} />
        </div>
    );
}
