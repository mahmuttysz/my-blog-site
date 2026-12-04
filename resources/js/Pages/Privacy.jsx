import React from 'react';
import { Head, Link, router } from '@inertiajs/react';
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
