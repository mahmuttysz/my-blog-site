import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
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
    assert.match(body, /href="\/blog"/);
});
