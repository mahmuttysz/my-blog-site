import { trackEvent } from '../utils/analytics';
import React from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import Navbar from '../Components/Navbar';
import Footer from '../Components/Footer';
import { formatSiteDate } from '../utils/date';

/**
 * Split the stored notice into headings and paragraphs.
 * A block that starts with "# " is a heading. Blank lines separate blocks.
 *
 * @param {string} text
 * @returns {{ title: string, paragraphs: string[] }[]}
 */
function privacyBlocks(text) {
    return String(text || '')
        .split(/\n\s*\n/)
        .map((block) => {
            const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
            if (lines.length === 0) {
                return null;
            }
            if (lines[0].startsWith('# ')) {
                return {
                    title: lines[0].slice(2).trim(),
                    paragraphs: lines.slice(1),
                };
            }

            return { title: '', paragraphs: lines };
        })
        .filter(Boolean);
}

export default function Privacy({
    profile,
    socials = [],
    content = '',
    updatedAt = null,
    initialLang = 'tr',
}) {
    const { analytics } = usePage().props;
    const lang = initialLang === 'en' ? 'en' : 'tr';
    const isTr = lang === 'tr';
    const name = profile?.name || 'Mahmut Tüysüz';
    const email = profile?.email || 'info@mahmuttuysuz.net';
    const blocks = privacyBlocks(content);
    const updatedOn = updatedAt ? formatSiteDate(updatedAt, lang) : '';

    const setLang = (next) => {
        if (next === lang) {
            return;
        }
        trackEvent('language_change', { language: next });
        router.visit(next === 'en' ? '/privacy' : '/gizlilik');
    };

    const pageTitle = isTr ? 'Gizlilik' : 'Privacy';
    const metaDescription = isTr
        ? 'Bu sitede hangi bilgilerin tutulduğu, ne kadar saklandığı ve silinmesini nasıl isteyeceğiniz.'
        : 'What this site stores, how long it keeps it, and how to ask for deletion.';
    const canonical = isTr ? '/gizlilik' : '/privacy';

    return (
        <div className="min-h-screen flex flex-col bg-site-bg text-site-text font-sans antialiased">
            <Head>
                <title>{pageTitle}</title>
                <meta name="description" content={metaDescription} />
                <link rel="canonical" href={canonical} />
            </Head>

            <Navbar lang={lang} setLang={setLang} />

            <main className="flex-1 py-10 sm:py-14">
                <div className="max-w-4xl mx-auto px-4 sm:px-6">
                    <div className="mb-6">
                        <Link
                            href={isTr ? '/' : '/?lang=en'}
                            className="inline-flex items-center gap-1.5 text-xs font-mono text-site-muted hover:text-site-accent transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            <span>{isTr ? 'Ana Sayfaya Dön' : 'Back to Home'}</span>
                        </Link>
                    </div>

                    <div className="pb-6 mb-8 border-b border-site-border">
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-site-text font-mono code-prefix">
                            {pageTitle}
                        </h1>
                        <p className="text-sm text-site-muted mt-2">
                            {metaDescription}
                        </p>
                        {updatedOn && (
                            <p className="text-xs font-mono text-site-muted mt-3">
                                {isTr ? 'Güncelleme' : 'Updated'}: {updatedOn}
                            </p>
                        )}
                    </div>

                    {blocks.length === 0 ? (
                        <p className="text-sm sm:text-base leading-relaxed text-site-muted">
                            {isTr
                                ? 'Gizlilik metni henüz yazılmadı.'
                                : 'The privacy notice has not been written yet.'}
                        </p>
                    ) : (
                        <div className="flex flex-col gap-8">
                            {blocks.map((block) => (
                                <section key={`${block.title}-${block.paragraphs[0] || 'empty'}`} className="flex flex-col gap-3">
                                    {block.title && (
                                        <h2 className="text-lg font-semibold text-site-text">
                                            {block.title}
                                        </h2>
                                    )}
                                    {block.paragraphs.map((paragraph) => (
                                        <p key={paragraph} className="text-sm sm:text-base leading-relaxed text-site-text/90">
                                            {paragraph}
                                        </p>
                                    ))}
                                </section>
                            ))}
                        </div>
                    )}

                    {analytics?.notice && (
                        <section className="mt-8 flex flex-col gap-3">
                            <h2 className="text-lg font-semibold text-site-text">{isTr ? 'Google Analytics ve analitik çerezler' : 'Google Analytics and analytics cookies'}</h2>
                            <p className="text-sm sm:text-base leading-relaxed text-site-text/90">
                                {isTr ? 'Onayınız varsa Google Analytics 4, sayfa ziyaretleri, tarayıcı ve cihaz bilgileri, yaklaşık konum ve içerik etkileşimleri hakkında istatistik oluşturur. Google tarafından işlenen veriler yurt dışında işlenebilir. _ga ve _ga_* çerezleri en fazla 180 gün için yapılandırılmıştır. Tercihinizi sayfanın altındaki Çerez tercihleri bağlantısından değiştirebilirsiniz. Reklam kişiselleştirmesi kapalıdır.' : 'With your consent, Google Analytics 4 produces statistics about page visits, browser and device information, approximate location and content interactions. Google may process data outside your country. The _ga and _ga_* cookies are configured for up to 180 days. Change your choice via Cookie preferences in the footer. Advertising personalization is disabled.'}
                            </p>
                            <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer" className="text-sm text-site-accent underline">{isTr ? 'Google verileri nasıl kullanır?' : 'How Google uses data'}</a>
                        </section>
                    )}
                    <p className="text-sm text-site-muted mt-8">
                        <a
                            href={`mailto:${email}`}
                            className="text-site-accent hover:underline"
                        >
                            {email}
                        </a>
                    </p>
                </div>
            </main>

            <Footer profile={{ ...profile, name }} lang={lang} socials={socials} />
        </div>
    );
}
