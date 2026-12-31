import { getAnalyticsConsent, trackEvent } from '../utils/analytics';
import React, { useState, useEffect, useRef } from 'react';
import { Link, usePage, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Clock,
    Calendar,
    Heart,
    MessageSquare,
    Send,
    CheckCircle2,
    Loader2,
    User,
    ShieldCheck,
    BookOpen,
    ArrowRight
} from 'lucide-react';
import Footer from '../Components/Footer';
import TurnstileWidget from '../Components/TurnstileWidget';
import ThemeToggle from '../Components/ThemeToggle';
import { formatSiteDate, formatSiteDateTime } from '../utils/date';
import { ShieldAlert } from 'lucide-react';

export default function BlogDetail({ blog, comments = [], isLiked = false, recentBlogs, profile, initialLang = 'tr' }) {
    const { hpTimestamp = '' } = usePage().props;
    const lang = initialLang;
    const isTr = lang === 'tr';
    const [liked, setLiked] = useState(Boolean(isLiked));
    const [likesCount, setLikesCount] = useState(Number(blog.likes_count ?? 0));
    const [likeError, setLikeError] = useState(null);
    const likeInFlightRef = useRef(false);

    const [commentSuccessMsg, setCommentSuccessMsg] = useState(null);
    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState({});
    const [data, setDataState] = useState({
        author_name: '',
        author_email: '',
        content: '',
        _hp_field: '',
        _hp_timestamp: hpTimestamp,
        turnstile_token: '',
    });

    const setData = (key, value) => {
        setDataState((prev) => ({ ...prev, [key]: value }));
    };

    useEffect(() => {
        setLiked(Boolean(isLiked));
        setLikesCount(Number(blog.likes_count ?? 0));
    }, [blog.id, isLiked, blog.likes_count]);

    useEffect(() => {
        if (hpTimestamp) {
            setDataState((prev) => ({ ...prev, _hp_timestamp: hpTimestamp }));
        }
    }, [hpTimestamp]);

    const title = isTr ? blog.title_tr : (blog.title_en || blog.title_tr);
    const summary = isTr ? blog.summary_tr : (blog.summary_en || blog.summary_tr);
    const tagList = Array.isArray(blog.tags) ? blog.tags : [];
    const activeSlug = isTr ? blog.slug : (blog.slug_en || blog.slug);

    useEffect(() => {
        const article = document.querySelector('[itemprop="articleBody"]');
        if (!article) return;
        let activeSeconds = 0;
        let completed = false;
        const timer = setInterval(() => {
            if (getAnalyticsConsent() !== 'granted' || document.visibilityState !== 'visible' || !document.hasFocus()) { activeSeconds = 0; return; }
            activeSeconds++;
            if (!completed && activeSeconds >= 30 && article.getBoundingClientRect().bottom <= window.innerHeight
                && article.getBoundingClientRect().bottom >= 0) {
                completed = trackEvent('article_read_complete', { blog_id: blog.id, language: lang });
            }
        }, 1000);
        return () => clearInterval(timer);
    }, [blog.id, lang]);

    const handleLanguageChange = (newLang) => {
        if (newLang === lang) return;
        trackEvent('language_change', { language: newLang });
        const targetSlug = newLang === 'en' ? (blog.slug_en || blog.slug) : blog.slug;
        const targetUrl = `/blog/${targetSlug}${newLang === 'en' && targetSlug === blog.slug ? '?lang=en' : ''}`;
        router.visit(targetUrl, {
            preserveScroll: true,
            preserveState: true,
            replace: true,
            only: ['initialLang', 'head'],
            showProgress: false,
        });
    };

    const handleToggleLike = async () => {
        if (likeInFlightRef.current) return;
        likeInFlightRef.current = true;
        setLikeError(null);

        const prevLiked = liked;
        const prevCount = likesCount;
        const nextLiked = !prevLiked;
        const nextCount = Math.max(0, prevCount + (nextLiked ? 1 : -1));

        setLiked(nextLiked);
        setLikesCount(nextCount);

        try {
            const response = await window.axios.post(`/api/blog/${activeSlug}/like`);
            const serverLiked = Boolean(response.data?.is_liked);
            const serverCount = Number(response.data?.likes_count ?? nextCount);

            setLiked(serverLiked);
            setLikesCount(serverCount);
            if (serverLiked !== prevLiked) {
                trackEvent(serverLiked ? 'blog_like' : 'blog_unlike', { blog_id: blog.id, language: lang });
            }
        } catch (err) {
            setLiked(prevLiked);
            setLikesCount(prevCount);
            const status = err.response?.status;
            setLikeError(
                status === 429
                    ? (isTr ? 'Çok fazla işlem yaptınız, lütfen kısa süre bekleyin.' : 'Too many requests, please wait a moment.')
                    : (isTr ? 'Beğeni güncellenemedi, lütfen tekrar deneyin.' : 'Could not update like, please try again.')
            );
        } finally {
            likeInFlightRef.current = false;
        }
    };

    const handleCommentSubmit = async (e) => {
        e.preventDefault();
        if (processing) return;

        setProcessing(true);
        setErrors({});
        setCommentSuccessMsg(null);

        try {
            await window.axios.post(`/api/blog/${activeSlug}/comment`, data);
            trackEvent('comment_submit', { blog_id: blog.id, language: lang });
            setDataState({
                author_name: '',
                author_email: '',
                content: '',
                _hp_field: '',
                _hp_timestamp: hpTimestamp,
                turnstile_token: '',
            });
            setCommentSuccessMsg(
                isTr
                    ? 'Yorumunuz başarıyla alındı! Yönetici onayından sonra bu sayfada yayınlanacaktır.'
                    : 'Your comment has been received! It will be published on this page after admin approval.'
            );
        } catch (err) {
            const status = err.response?.status;
            if (status === 422 && err.response?.data?.errors) {
                const normalized = {};
                Object.entries(err.response.data.errors).forEach(([key, value]) => {
                    normalized[key] = Array.isArray(value) ? value[0] : String(value);
                });
                setErrors(normalized);
            } else if (status === 429) {
                setErrors({
                    bot: isTr
                        ? 'Çok sık yorum gönderdiniz. Lütfen bir dakika bekleyip tekrar deneyin.'
                        : 'Too many comment submissions. Please wait a minute and try again.',
                });
            } else {
                setErrors({
                    bot: err.response?.data?.message || (
                        isTr
                            ? 'Yorum gönderilirken bir hata oluştu. Lütfen tekrar deneyin.'
                            : 'An error occurred while submitting your comment. Please try again.'
                    ),
                });
            }
        } finally {
            setProcessing(false);
        }
    };

    return (
        <div className="min-h-screen flex flex-col bg-site-bg text-site-text font-sans antialiased">
            {/* Header / Nav */}
            <header className="sticky top-0 z-50 backdrop-blur-md bg-site-bg/90 border-b border-site-border">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <Link
                            href={isTr ? '/' : '/?lang=en'}
                            prefetch
                            className="hidden md:inline-flex items-center gap-1.5 text-xs sm:text-sm font-mono font-medium text-site-muted hover:text-site-accent transition-colors shrink-0"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            <span>{lang === 'tr' ? 'Ana Sayfa' : 'Home'}</span>
                        </Link>
                        <span className="hidden md:inline text-site-border">/</span>
                        <Link
                            href={isTr ? '/blog' : '/blog?lang=en'}
                            prefetch
                            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-mono font-medium text-site-muted hover:text-site-accent transition-colors shrink-0"
                        >
                            <BookOpen className="w-3.5 h-3.5 text-site-accent" />
                            <span className="md:hidden">Blog</span>
                            <span className="hidden md:inline">{lang === 'tr' ? 'Tüm Blog Yazıları' : 'All Blog Posts'}</span>
                        </Link>
                    </div>

                    <div className="flex items-center gap-3">
                        <ThemeToggle />

                        <div className="text-xs font-mono text-site-muted hidden sm:block">
                            mahmuttuysuz<span className="text-site-accent">.net</span>
                        </div>
                        {/* Language Selector */}
                        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-site-border rounded-lg text-xs font-mono">
                            <button
                                type="button"
                                onClick={() => handleLanguageChange('tr')}
                                className={`px-2.5 py-1 rounded transition-colors ${
                                    lang === 'tr'
                                        ? 'bg-site-accent text-slate-950 font-bold'
                                        : 'text-site-muted hover:text-site-text'
                                }`}
                            >
                                TR
                            </button>
                            <button
                                type="button"
                                onClick={() => handleLanguageChange('en')}
                                className={`px-2.5 py-1 rounded transition-colors ${
                                    lang === 'en'
                                        ? 'bg-site-accent text-slate-950 font-bold'
                                        : 'text-site-muted hover:text-site-text'
                                }`}
                            >
                                EN
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            {/* Article Content */}
            <main className="flex-1 max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 w-full overflow-x-hidden">
                <article itemScope itemType="https://schema.org/BlogPosting">
                    {/* Meta details */}
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-site-muted mb-4">
                        <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-site-accent" />
                            <time itemProp="datePublished" dateTime={blog.published_date}>
                                {formatSiteDate(blog.published_date, lang)}
                            </time>
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-site-accent" />
                            <span>{blog.read_time} {lang === 'tr' ? 'dakika' : (Number(blog.read_time) === 1 ? 'minute' : 'minutes')}</span>
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                            <MessageSquare className="w-3.5 h-3.5 text-site-accent" />
                            <span>{comments.length} {lang === 'tr' ? 'Yorum' : 'Comments'}</span>
                        </span>
                    </div>

                    {/* Title */}
                    <h1 itemProp="headline" className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white mb-6 leading-tight">
                        {title}
                    </h1>

                    {/* Cover Image */}
                    {blog.cover_image && (
                        <div className="mb-8 rounded-2xl overflow-hidden border border-site-border bg-slate-950 shadow-2xl">
                            <img
                                src={blog.cover_image}
                                loading="eager"
                                decoding="async"
                                alt={title}
                                itemProp="image"
                                className="w-full max-h-96 object-cover"
                                onError={(e) => {
                                    e.target.style.display = 'none';
                                }}
                            />
                        </div>
                    )}

                    {/* Hidden Schema Author Metadata */}
                    <span itemProp="author" itemScope itemType="https://schema.org/Person" className="hidden">
                        <span itemProp="name">Mahmut Tüysüz</span>
                    </span>

                    {/* Tags */}
                    {tagList.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-8 pb-6 border-b border-site-border">
                            {tagList.map((tag, idx) => (
                                <span
                                    key={idx}
                                    className="px-2.5 py-1 text-xs font-mono rounded bg-site-accent/10 text-site-accent border border-site-accent/20"
                                >
                                    #{tag}
                                </span>
                            ))}
                        </div>
                    )}

                    {/* Summary Box */}
                    <div itemProp="description" className="p-5 rounded-xl border border-site-accent/30 bg-site-accent/5 text-slate-200 text-base leading-relaxed mb-8 italic font-sans">
                        "{summary}"
                    </div>

                    {/* Article Body */}
                    <div itemProp="articleBody" className="text-slate-200 text-base leading-relaxed space-y-6 whitespace-pre-line font-sans">
                        {isTr
                            ? (blog.content_tr || blog.summary_tr)
                            : (blog.content_en || blog.content_tr || blog.summary_en)}
                    </div>
                </article>

                {/* Article Interactive Footer: Like & Share Bar */}
                <div className="my-10 p-5 rounded-2xl border border-site-border bg-site-card flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={handleToggleLike}
                            aria-pressed={liked}
                            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all active:scale-95 cursor-pointer ${
                                liked
                                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40 shadow-lg shadow-rose-950/30'
                                    : 'bg-site-bg border border-site-border text-site-muted hover:text-rose-400 hover:border-rose-400/40'
                            }`}
                        >
                            <Heart className={`w-4 h-4 transition-transform ${liked ? 'fill-rose-500 text-rose-500 scale-110' : ''}`} />
                            <span>{isTr ? (liked ? 'Beğendiniz' : 'Beğen') : (liked ? 'Liked' : 'Like')}</span>
                            <span className="ml-1 px-1.5 py-0.5 rounded-full bg-slate-900 border border-site-border text-[11px]">
                                {likesCount}
                            </span>
                        </button>
                        <span className="text-xs font-mono text-site-muted">
                            {isTr
                                ? `Bu makaleyi ${likesCount} kişi beğendi.`
                                : `${likesCount} ${likesCount === 1 ? 'person' : 'people'} liked this article.`}
                        </span>
                        {likeError && (
                            <span className="text-xs font-mono text-rose-400">
                                {likeError}
                            </span>
                        )}
                    </div>

                    <a
                        href="#comment-form"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-site-border text-xs font-mono text-site-muted hover:text-site-accent transition-colors"
                    >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{isTr ? 'Yorum Yaz' : 'Write a Comment'}</span>
                    </a>
                </div>

                {/* Comments Section */}
                <section className="mt-14 pt-8 border-t border-site-border">
                    <div className="flex items-center justify-between mb-8 pb-3 border-b border-site-border">
                        <h2 className="text-xl font-bold font-mono text-site-text flex items-center gap-2 code-prefix">
                            {isTr ? `Yorumlar (${comments.length})` : `Comments (${comments.length})`}
                        </h2>
                    </div>

                    {/* Approved Comments List */}
                    <div className="space-y-4 mb-12">
                        {comments.length === 0 ? (
                            <div className="p-8 text-center text-site-muted border border-site-border rounded-xl bg-site-card font-mono text-xs">
                                {isTr
                                    ? 'Bu makaleye henüz yorum yapılmamış. İlk yorumu aşağıdan siz bırakabilirsiniz!'
                                    : 'No comments yet on this article. Be the first to leave a comment below!'}
                            </div>
                        ) : (
                            comments.map((comment) => (
                                <div
                                    key={comment.id}
                                    className="p-5 rounded-xl border border-site-border bg-site-card space-y-2.5"
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-7 h-7 rounded-full bg-site-accent/15 border border-site-accent/30 text-site-accent font-mono font-bold text-xs flex items-center justify-center">
                                                {comment.author_name.charAt(0).toLocaleUpperCase(isTr ? 'tr-TR' : 'en-US')}
                                            </div>
                                            <span className="font-bold text-sm text-site-text font-mono">
                                                {comment.author_name}
                                            </span>
                                        </div>
                                        <span className="text-[11px] font-mono text-site-muted">
                                            {formatSiteDateTime(comment.created_at, lang)}
                                        </span>
                                    </div>
                                    <p className="text-sm text-site-muted leading-relaxed whitespace-pre-line pl-9">
                                        {comment.content}
                                    </p>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Comment Form */}
                    <div id="comment-form" className="p-6 rounded-2xl border border-site-border bg-site-card space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-site-border">
                            <h3 className="font-mono font-bold text-site-text text-base">
                                {isTr ? 'Bir Yorum Bırakın' : 'Leave a Comment'}
                            </h3>
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 border border-site-border text-[11px] font-mono text-site-muted">
                                <ShieldCheck className="w-3.5 h-3.5 text-site-accent" />
                                <span>{isTr ? 'Modere Edilir' : 'Moderated'}</span>
                            </div>
                        </div>

                        {commentSuccessMsg && (
                            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-start gap-2.5">
                                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                                <span>{commentSuccessMsg}</span>
                            </div>
                        )}

                        <form onSubmit={handleCommentSubmit} className="space-y-4 font-mono text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-site-muted mb-1.5">
                                        {isTr ? 'Adınız Soyadınız *' : 'Your Name *'}
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={data.author_name}
                                        onChange={(e) => setData('author_name', e.target.value)}
                                        placeholder={isTr ? 'Örn. Ahmet Yılmaz' : 'e.g. John Doe'}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:outline-none focus:border-site-accent"
                                    />
                                    {errors.author_name && (
                                        <p className="text-rose-400 text-[11px] mt-1">{errors.author_name}</p>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-site-muted mb-1.5">
                                        {isTr ? 'E-posta Adresiniz' : 'Email Address'}{' '}
                                        <span className="text-site-muted/60 font-normal">
                                            {isTr ? '(İsteğe bağlı, yayınlanmaz)' : '(Optional, not published)'}
                                        </span>
                                    </label>
                                    <input
                                        type="email"
                                        value={data.author_email}
                                        onChange={(e) => setData('author_email', e.target.value)}
                                        placeholder={isTr ? 'ahmet@example.com (opsiyonel)' : 'john@example.com (optional)'}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:outline-none focus:border-site-accent"
                                    />
                                    {errors.author_email && (
                                        <p className="text-rose-400 text-[11px] mt-1">{errors.author_email}</p>
                                    )}
                                </div>
                            </div>

                            <div>
                                <label className="block text-site-muted mb-1.5">
                                    {isTr ? 'Yorumunuz *' : 'Your Comment *'}
                                </label>
                                <textarea
                                    required
                                    rows={4}
                                    value={data.content}
                                    onChange={(e) => setData('content', e.target.value)}
                                    placeholder={
                                        isTr
                                            ? 'Makale hakkındaki düşüncelerinizi veya sorularınızı yazabilirsiniz...'
                                            : 'Share your thoughts or questions about this article...'
                                    }
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-site-border bg-site-bg text-site-text text-sm focus:outline-none focus:border-site-accent resize-y font-sans"
                                />
                                {errors.content && (
                                    <p className="text-rose-400 text-[11px] mt-1">{errors.content}</p>
                                )}
                            </div>

                            {/* Hidden Bot Honeypot */}
                            <div className="opacity-0 pointer-events-none absolute -left-[9999px]" aria-hidden="true">
                                <input
                                    type="text"
                                    name="_hp_field"
                                    tabIndex="-1"
                                    autoComplete="off"
                                    value={data._hp_field}
                                    onChange={(e) => setData('_hp_field', e.target.value)}
                                />
                            </div>

                            {/* Turnstile / Bot Verification Widget */}
                            <TurnstileWidget
                                deferUntilVisible
                                onVerify={(token) => setData('turnstile_token', token)}
                            />

                            {errors.bot && (
                                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-mono flex items-center gap-2">
                                    <ShieldAlert className="w-4 h-4 shrink-0" />
                                    <span>{errors.bot}</span>
                                </div>
                            )}

                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                                <span className="text-[11px] text-site-muted">
                                    {isTr
                                        ? 'Not: Yorumlar spam engelleme amacıyla yönetici onayından geçtikten sonra yayınlanmaktadır.'
                                        : 'Note: Comments are published after admin approval to prevent spam.'}
                                </span>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-site-accent text-slate-950 font-bold hover:bg-site-accent-hover transition-colors shadow-lg shadow-site-accent/15 disabled:opacity-50 shrink-0"
                                >
                                    {processing ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                            <span>{isTr ? 'Gönderiliyor...' : 'Submitting...'}</span>
                                        </>
                                    ) : (
                                        <>
                                            <Send className="w-4 h-4" />
                                            <span>{isTr ? 'Yorumu Gönder' : 'Submit Comment'}</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </section>

                {/* Recent Blogs */}
                {recentBlogs && recentBlogs.length > 0 && (
                    <div className="mt-16 pt-10 border-t border-site-border">
                        <div className="flex items-center justify-between gap-3 mb-6">
                            <h3 className="text-lg font-bold text-site-text font-mono code-prefix">
                                {isTr ? 'Diğer Yazılar' : 'Other Articles'}
                            </h3>
                            <Link
                                href={isTr ? '/blog' : '/blog?lang=en'}
                                prefetch
                                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-mono font-semibold text-site-accent hover:text-site-accent-hover transition-colors group shrink-0"
                            >
                                <span>{isTr ? 'Tüm Blog Yazıları' : 'All Blog Posts'}</span>
                                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                            </Link>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {recentBlogs.map((item) => (
                                <Link
                                    key={item.id}
                                    href={isTr ? `/blog/${item.slug}` : `/blog/${item.slug_en || item.slug}${(!item.slug_en || item.slug_en === item.slug) ? '?lang=en' : ''}`}
                                    prefetch
                                    className="p-4 rounded-lg border border-site-border bg-site-card hover:border-site-accent transition-all group"
                                >
                                    <div className="text-xs font-mono text-site-muted mb-1">
                                        {formatSiteDate(item.published_date, lang)}
                                    </div>
                                    <h4 className="text-sm font-semibold text-site-text group-hover:text-site-accent transition-colors line-clamp-2">
                                        {lang === 'tr' ? item.title_tr : (item.title_en || item.title_tr)}
                                    </h4>
                                </Link>
                            ))}
                        </div>
                    </div>
                )}
            </main>

            <Footer profile={profile} lang={lang} />
        </div>
    );
}
