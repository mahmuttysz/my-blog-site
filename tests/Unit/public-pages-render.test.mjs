import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { createInertiaApp } from '@inertiajs/react';
import { renderToString } from 'react-dom/server';

let vite;
let renderPage;

before(async () => {
    vite = await createServer({
        configFile: false,
        appType: 'custom',
        server: { middlewareMode: true, watch: null, ws: false },
    });
    renderPage = await createInertiaApp({
        resolve: (name) => vite.ssrLoadModule(`/resources/js/Pages/${name}.jsx`),
        serverHead: true,
    });
});

after(async () => {
    await vite?.close();
});

const article = {
    id: 1,
    slug: 'ornek-yazi',
    slug_en: 'example-article',
    title_tr: 'Örnek yazı',
    title_en: 'Example article',
    summary_tr: 'Türkçe özet',
    summary_en: 'English summary',
    published_date: '2026-12-01',
    read_time: 3,
    tags: ['Laravel'],
    cover_image: '/storage/blog/example.webp',
};

async function renderBlogIndex(lang, posts) {
    const url = lang === 'en' ? '/blog?lang=en' : '/blog';
    const canonical = '<link rel="canonical" href="https://example.com' + url + '" data-inertia="canonical">';
    const page = {
        component: 'Blogs',
        url,
        version: 'test',
        props: {
            initialLang: lang,
            profile: { name: 'Mahmut Tüysüz' },
            blogs: { data: posts, current_page: 1, last_page: 2, total: posts.length },
            allTags: ['Laravel'],
            filters: { search: '', tags: [] },
            analytics: { enabled: false },
            head: [canonical],
        },
    };

    const result = await renderPage(page, renderToString);
    assert.ok(result.head.includes(canonical), 'Server-provided canonical must remain intact');
    return result.body;
}

test('Turkish blog index renders the introduction, article, and pagination', async () => {
    const html = await renderBlogIndex('tr', [article]);
    assert.match(html, /Yazılım geliştirme, DevOps, Laravel, React, Docker ve bulut mimarileri üzerine teknik makaleler\./);
    assert.match(html, /Örnek yazı/);
    assert.match(html, /href="\/blog\/ornek-yazi"/);
    assert.match(html, /href="\/blog\?page=2"/);
    assert.match(html, /loading="lazy"/);
});

test('English blog index renders the translated introduction and links', async () => {
    const html = await renderBlogIndex('en', [article]);
    assert.match(html, /Technical articles on software engineering, DevOps, Laravel, React, Docker, and cloud architectures\./);
    assert.match(html, /Example article/);
    assert.match(html, /href="\/blog\/example-article"/);
    assert.match(html, /href="\/blog\?lang=en&amp;page=2"/);
});

test('Blog index renders its empty state instead of a blank screen', async () => {
    const html = await renderBlogIndex('tr', []);
    assert.match(html, /Aramanızla eşleşen yazı bulunamadı\./);
});


for (const lang of ['tr', 'en']) {
    test(`Privacy page renders its ${lang} introduction and analytics notice`, async () => {
        const url = lang === 'en' ? '/privacy' : '/gizlilik';
        const { body } = await renderPage({
            component: 'Privacy',
            url,
            version: 'test',
            props: {
                initialLang: lang,
                profile: { name: 'Mahmut Tüysüz' },
                content: '# Notice\nExample content.',
                analytics: { enabled: true, notice: true },
            },
        }, renderToString);

        assert.match(body, lang === 'tr'
            ? /Bu sitede hangi bilgilerin tutulduğu, ne kadar saklandığı ve silinmesini nasıl isteyeceğiniz\./
            : /What this site stores, how long it keeps it, and how to ask for deletion\./);
        assert.match(body, lang === 'tr'
            ? /Google Analytics ve analitik çerezler/
            : /Google Analytics and analytics cookies/);
        assert.match(body, lang === 'tr' ? /Çerez tercihleri/ : /Cookie preferences/);
    });
}

test('Blog detail still renders the article and return link', async () => {
    const { body } = await renderPage({
        component: 'BlogDetail',
        url: '/blog/ornek-yazi',
        version: 'test',
        props: {
            initialLang: 'tr',
            profile: { name: 'Mahmut Tüysüz' },
            blog: { ...article, content_tr: 'Makale içeriği' },
            comments: [],
            recentBlogs: [],
            analytics: { enabled: false },
        },
    }, renderToString);
    assert.match(body, /itemProp="articleBody"[^>]*>Makale içeriği<\/div>/i);
    assert.match(body, /href="\/blog"/);
});

test('Home still renders hero priority and blog link', async () => {
    const { body } = await renderPage({
        component: 'Home',
        url: '/',
        version: 'test',
        props: {
            initialLang: 'tr',
            profile: { name: 'Mahmut Tüysüz' },
            skills: [],
            projects: [],
            experiences: [],
            blogs: [article],
            branding: { banner_url: '/storage/banner.webp' },
            heroImage: { src: '/storage/banner.webp', srcSet: '/storage/banner.webp 768w' },
            analytics: { enabled: false },
        },
    }, renderToString);
    assert.match(body, /fetchPriority="high"/i);
    assert.match(body, /srcSet="\/storage\/banner\.webp 768w"/i);
    assert.match(body, /sizes="100vw"/);
    assert.match(body, /loading="eager"/);
    assert.match(body, /hero-banner-scrim[^"]*bg-slate-950\/30/);
    assert.match(body, /hero-banner-gradient[^"]*from-slate-950\/60/);
    assert.match(body, /hero-status[^"]*bg-emerald-950\/80 text-emerald-300/);
    assert.match(body, /hero-text[^"]*drop-shadow-/);
    assert.match(body, /hero-primary-cta[^"]*bg-site-accent text-slate-950/);
    assert.match(body, /href="\/blog"/);
});

function mobileNav(html) {
    const match = html.match(/<nav\b[^>]*class="[^"]*public-mobile-navigation\s[^"]*"[^>]*>[\s\S]*?<\/nav>/);
    assert.ok(match, 'Public page must include the shared mobile navigation');
    assert.match(match[0], /md:hidden/);
    assert.match(match[0], /aria-expanded="false"/);
    assert.match(match[0], /aria-controls="[^"]+"/);
    assert.match(match[0], /<div[^>]*hidden=""[^>]*public-mobile-navigation-panel/);
    assert.doesNotMatch(html, /aria-label="Toggle menu"/);
    return match[0];
}

function assertNavLink(nav, href, label, current) {
    const link = [...nav.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].find(([markup]) => markup.includes('href="' + href + '"'));
    assert.ok(link, 'Missing mobile link: ' + href);
    assert.ok(link[0].includes('>' + label + '</span>'), 'Missing translated label: ' + label);
    if (current) assert.ok(link[0].includes('aria-current="' + current + '"'), 'Expected current link: ' + href);
}

for (const lang of ['tr', 'en']) {
    const tr = lang === 'tr';
    const home = tr ? '/' : '/?lang=en';
    const blog = tr ? '/blog' : '/blog?lang=en';
    const privacy = tr ? '/gizlilik' : '/privacy';
    for (const [component, url, currentHref, currentType] of [
        ['Home', home + '#projects', '#projects', 'location'],
        ['Blogs', blog, blog, 'page'],
        ['BlogDetail', tr ? '/blog/ornek-yazi' : '/blog/example-article', blog, 'location'],
        ['Privacy', privacy, privacy, 'page'],
    ]) {
        test(`Mobile navigation keeps all routes and marks the current section: ${component} (${lang})`, async () => {
            const { body } = await renderPage({
                component, url, version: 'test',
                props: {
                    initialLang: lang,
                    profile: { name: 'Mahmut Tüysüz' },
                    skills: [], projects: [], experiences: [],
                    blogs: component === 'Blogs' ? { data: [article] } : [article],
                    blog: { ...article, content_tr: 'Makale içeriği', content_en: 'Article content' },
                    comments: [], recentBlogs: [], content: '# Notice',
                    analytics: { enabled: true, notice: true },
                },
            }, renderToString);
            const nav = mobileNav(body);
            const sectionPrefix = component === 'Home' ? '' : home;
            const items = [
                [sectionPrefix + '#hero', tr ? 'Ana Sayfa' : 'Home'],
                [sectionPrefix + '#about', tr ? 'Hakkımda' : 'About'],
                [sectionPrefix + '#projects', tr ? 'Projeler' : 'Projects'],
                [blog, 'Blog'],
                [sectionPrefix + '#contact', tr ? 'İletişim' : 'Contact'],
                [sectionPrefix + '#skills', tr ? 'Yetenekler' : 'Skills'],
                [sectionPrefix + '#experiences', tr ? 'Deneyimler' : 'Experience'],
                [sectionPrefix + '#blog', tr ? 'Son yazılar' : 'Latest posts'],
                [privacy, tr ? 'Gizlilik' : 'Privacy'],
            ];
            for (const [href, label] of items) {
                assertNavLink(nav, href, label, href === currentHref ? currentType : undefined);
            }
            assert.match(nav, tr ? /Mobil ana menü/ : /Mobile main navigation/);
            assert.match(body, tr ? /Çerez tercihleri/ : /Cookie preferences/);
            if (component === 'Privacy') assert.match(nav, /aria-current="true"/);
            if (component !== 'BlogDetail') assert.match(body, /<nav class="hidden md:flex/);
        });
    }
}

test('Mobile navigation respects disabled privacy links', async () => {
    const { body } = await renderPage({
        component: 'Home', url: '/', version: 'test',
        props: {
            initialLang: 'tr', profile: {}, skills: [], projects: [], experiences: [], blogs: [],
            privacyActive: false, analytics: { enabled: false },
        },
    }, renderToString);
    const nav = mobileNav(body);
    assert.doesNotMatch(nav, /href="\/gizlilik"/);
    assertNavLink(nav, '#hero', 'Ana Sayfa', 'location');
});


test('Hero without a banner keeps its fallback and theme-specific text styling', async () => {
    const { body } = await renderPage({
        component: 'Home', url: '/?lang=en', version: 'test',
        props: {
            initialLang: 'en',
            profile: { name: 'Mahmut Tüysüz', title_en: 'Software engineer', subtitle_en: 'Developing applications' },
            skills: [], projects: [], experiences: [], blogs: [],
            analytics: { enabled: false },
        },
    }, renderToString);
    assert.match(body, /tech-grid-pattern/);
    assert.match(body, /radial-glow/);
    assert.doesNotMatch(body, /hero-banner-(scrim|gradient)/);
    assert.match(body, /hero-text[^"]*text-site-text/);
    assert.match(body, /Available for new projects &amp; roles/);
    assert.match(body, /View Projects/);
});

test('Hero light styling is scoped and solid status/CTA colors meet normal text contrast', () => {
    const css = readFileSync(new URL('../../resources/css/app.css', import.meta.url), 'utf8');
    const rule = (selector) => {
        const start = css.indexOf(selector + ' {');
        assert.notEqual(start, -1, 'Missing CSS rule: ' + selector);
        return css.slice(start, css.indexOf('}', start));
    };
    const heroRule = (name) => rule('html:not(.dark) #hero .' + name);
    assert.match(heroRule('hero-banner-scrim'), /background-color:[^;]+!important/);
    assert.match(heroRule('hero-banner-gradient'), /linear-gradient\([\s\S]*var\(--site-bg\)/);
    assert.match(heroRule('hero-text'), /filter: none/);
    const color = (declarations, property) => {
        const match = declarations.match(new RegExp('(?:^|[;{]\\s*)' + property + ':\\s*(#[0-9a-f]{6})', 'i'));
        assert.ok(match, 'Missing ' + property);
        return match[1];
    };
    const luminance = (hex) => {
        const channels = hex.slice(1).match(/../g).map((part) => {
            const v = parseInt(part, 16) / 255;
            return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        });
        return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    };
    const contrast = (a, b) => {
        const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
        return (values[0] + 0.05) / (values[1] + 0.05);
    };
    const palette = rule(':root');
    const badge = heroRule('hero-status');
    const ctaText = color(heroRule('hero-primary-cta'), 'color');
    assert.ok(contrast(color(badge, 'color'), color(badge, 'background-color')) >= 4.5);
    assert.ok(contrast(ctaText, color(palette, '--site-accent')) >= 4.5);
    assert.ok(contrast(ctaText, color(palette, '--site-accent-hover')) >= 4.5);
});
