import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../../resources/js/utils/analytics.js', import.meta.url), 'utf8');

test('analytics is consent-gated, sanitized, deduplicated and disabled on private pages', async () => {
    const storage = new Map();
    const scripts = [];
    const callbacks = {};
    globalThis.location = { origin: 'https://example.com', hostname: 'example.com' };
    globalThis.localStorage = {
        getItem: key => storage.get(key) ?? null,
        setItem: (key, value) => storage.set(key, value),
    };
    globalThis.window = {
        location: { ...location, reload: () => { window.reloaded = true; } },
        addEventListener: () => {},
        dispatchEvent: () => {},
    };
    globalThis.document = {
        referrer: 'https://search.example/?private=secret',
        cookie: '',
        createElement: () => ({ remove() {} }),
        head: { appendChild: element => scripts.push(element) },
        addEventListener: () => {},
    };
    const router = { on: (name, cb) => { callbacks[name] = cb; } };
    const { initializeAnalytics, setAnalyticsConsent, trackEvent } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
    const config = { enabled: true, measurementId: 'G-QDKD4WF8NB' };
    const home = { component: 'Home', url: '/?email=private@example.com', props: { analytics: config } };
    const navigate = page => callbacks.navigate({ detail: { page } });
    const events = name => (window.dataLayer || []).filter(args => args[0] === 'event' && args[1] === name);
    initializeAnalytics(router, home);
    assert.equal(scripts.length, 0);
    assert.equal(trackEvent('generate_lead', { language: 'en' }), false);
    setAnalyticsConsent('denied');
    assert.equal(scripts.length, 0);
    setAnalyticsConsent('granted');
    assert.equal(scripts.length, 1);
    assert.equal(events('page_view').length, 1);
    assert.equal(events('page_view')[0][2].page_location, 'https://example.com/');
    assert.equal(events('page_view')[0][2].page_referrer, 'https://search.example/');
    navigate(home);
    assert.equal(events('page_view').length, 1);
    navigate({ component: 'Blogs', url: '/blog?search=secret&page=2', props: { analytics: config } });
    assert.equal(events('page_view').length, 2);
    assert.equal(events('page_view')[1][2].page_location, 'https://example.com/blog?page=2');
    trackEvent('blog_search', { result_count: 4, search_term: 'private@example.com' });
    assert.equal(events('blog_search')[0][2].result_count, 4);
    assert.equal(events('blog_search')[0][2].search_term, undefined);
    navigate({ component: 'Admin/Dashboard', url: '/hidden-admin', props: { analytics: config } });
    assert.equal(window['ga-disable-G-QDKD4WF8NB'], true);
    assert.equal(trackEvent('generate_lead'), false);
    navigate(home);
    assert.equal(events('page_view').length, 3);
    setAnalyticsConsent('denied');
    assert.equal(window.reloaded, true);
    assert.equal(window['ga-disable-G-QDKD4WF8NB'], true);
    assert.equal(trackEvent('generate_lead'), false);
});
