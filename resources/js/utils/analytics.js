const CONSENT_KEY = 'portfolio_analytics_consent_v1';
const PUBLIC_COMPONENTS = new Set(['Home', 'Blogs', 'BlogDetail', 'Privacy']);
const EVENT_PARAMS = {
    blog_view: ['blog_id', 'language'],
    article_read_complete: ['blog_id', 'language'],
    blog_like: ['blog_id', 'language'],
    blog_unlike: ['blog_id', 'language'],
    comment_submit: ['blog_id', 'language'],
    generate_lead: ['language'],
    blog_search: ['result_count'],
    tag_filter: ['tag_count'],
    language_change: ['language'],
    github_click: [], linkedin_click: [], whatsapp_click: [],
    project_github_click: ['project_id'], project_demo_click: ['project_id'],
    pwa_install: [],
};
let currentPage = null;
let loadedId = null;
let lastLocation = null;
let previousLocation = null;
let initialized = false;
let fallbackConsent = null;
let script = null;

export function getAnalyticsConsent() {
    try {
        const value = localStorage.getItem(CONSENT_KEY);
        return fallbackConsent ?? (['granted', 'denied'].includes(value) ? value : null);
    } catch {
        return fallbackConsent;
    }
}

function measurementId(page = currentPage) {
    const config = page?.props?.analytics;
    if (!config?.enabled || page?.props?.auth?.user || !PUBLIC_COMPONENTS.has(page?.component)) return null;
    return /^G-[A-Z0-9]+$/.test(config.measurementId || '') ? config.measurementId : null;
}

function locationFor(page) {
    const url = new URL(page.url, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    const path = url.pathname;
    const valid = (page.component === 'Home' && path === '/')
        || (page.component === 'Blogs' && path === '/blog')
        || (page.component === 'Privacy' && ['/privacy', '/gizlilik'].includes(path))
        || (page.component === 'BlogDetail' && [page.props.blog?.slug, page.props.blog?.slug_en]
            .some(slug => slug && path === '/blog/' + encodeURIComponent(slug)));
    if (!valid) return null;
    const clean = new URL(path, url.origin);
    const lang = url.searchParams.get('lang');
    if (lang === 'en' || lang === 'tr') clean.searchParams.set('lang', lang);
    const number = url.searchParams.get('page');
    if (page.component === 'Blogs' && /^[1-9]\d{0,5}$/.test(number || '')) clean.searchParams.set('page', number);
    return clean.href;
}

function initialReferrer() {
    try {
        const referrer = new URL(document.referrer);
        return ['https:', 'http:'].includes(referrer.protocol) && referrer.origin !== location.origin
            ? referrer.origin + '/' : '';
    } catch { return ''; }
}

function pageTitle(page) {
    if (page.component === 'BlogDetail') {
        const blog = page.props.blog;
        return (page.props.initialLang === 'en' ? blog?.title_en || blog?.title_tr : blog?.title_tr) || 'Blog';
    }
    return { Home: 'Portfolio', Blogs: 'Blog', Privacy: 'Privacy' }[page.component];
}

function send(name, params) {
    const id = measurementId();
    const pageLocation = id && locationFor(currentPage);
    if (!id || !pageLocation || getAnalyticsConsent() !== 'granted' || loadedId !== id || !window.gtag) return false;
    window.gtag('event', name, {
        ...params, send_to: id, page_location: pageLocation,
        page_title: pageTitle(currentPage), page_referrer: previousLocation || initialReferrer(),
    });
    return true;
}

export function trackEvent(name, params = {}) {
    if (!Object.hasOwn(EVENT_PARAMS, name)) return false;
    const filtered = {};
    for (const key of EVENT_PARAMS[name]) {
        const value = params[key];
        if (key === 'language' && ['tr', 'en'].includes(value)) filtered[key] = value;
        else if (key !== 'language' && Number.isSafeInteger(Number(value)) && Number(value) >= 0 && value != null) filtered[key] = Number(value);
    }
    return send(name, filtered);
}

function start(id, pageLocation) {
    if (loadedId === id) return true;
    if (loadedId) return false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window['ga-disable-' + id] = false;
    window.gtag('consent', 'default', {
        analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    });
    window.gtag('consent', 'update', { analytics_storage: 'granted' });
    window.gtag('js', new Date());
    window.gtag('config', id, {
        send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
        page_location: pageLocation, page_referrer: initialReferrer(), page_title: pageTitle(currentPage),
        cookie_expires: 60 * 60 * 24 * 180, cookie_update: false,
    });
    loadedId = id;
    script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    script.onerror = () => { window['ga-disable-' + id] = true; };
    document.head.appendChild(script);
    return true;
}

function stop() {
    if (loadedId) {
        window['ga-disable-' + loadedId] = true;
        // Keep the tag disabled until an eligible public page returns or a fresh document loads.
    }
    lastLocation = null;
    previousLocation = null;
}

function deleteAnalyticsCookies() {
    const domains = ['', location.hostname];
    const labels = location.hostname.split('.');
    for (let i = 1; i < labels.length - 1; i++) domains.push(labels.slice(i).join('.'));
    for (const cookie of document.cookie.split(';')) {
        const name = cookie.trim().split('=')[0];
        if (!/^_ga(?:_[A-Z0-9]+)?$/i.test(name)) continue;
        for (const domain of domains) {
            document.cookie = name + '=; Max-Age=0; path=/' + (domain ? '; domain=' + domain : '');
        }
    }
}

export function setAnalyticsConsent(value) {
    if (!['granted', 'denied'].includes(value) || !measurementId()) return;
    fallbackConsent = value;
    try { localStorage.setItem(CONSENT_KEY, value); } catch { /* private mode */ }
    if (value === 'denied') {
        stop();
        deleteAnalyticsCookies();
        // A fresh document guarantees that Google code is no longer running.
        if (loadedId) { window.location.reload(); return; }
    } else { sync(currentPage); }
    window.dispatchEvent(new Event('portfolio:analytics-consent'));
}

function sync(page) {
    currentPage = page;
    const id = measurementId(page);
    const pageLocation = id && locationFor(page);
    if (!pageLocation || getAnalyticsConsent() !== 'granted') {
        stop();
        return;
    }
    if (!start(id, pageLocation)) return;
    window['ga-disable-' + id] = false;
    if (lastLocation === pageLocation) return;
    previousLocation = lastLocation;
    lastLocation = pageLocation;
    window.gtag('set', { page_location: pageLocation, page_referrer: previousLocation || initialReferrer(), page_title: pageTitle(page) });
    send('page_view', {});
    if (page.component === 'BlogDetail') trackEvent('blog_view', {
        blog_id: page.props.blog?.id, language: page.props.initialLang,
    });
}

export function initializeAnalytics(router, initialPage) {
    if (initialized) return;
    initialized = true;
    sync(initialPage);
    router.on('navigate', event => sync(event.detail.page));
    window.addEventListener('storage', event => {
        if (event.key !== CONSENT_KEY) return;
        fallbackConsent = null;
        if (getAnalyticsConsent() !== 'granted') {
            stop();
            deleteAnalyticsCookies();
            if (loadedId) { window.location.reload(); return; }
        } else { sync(currentPage); }
        window.dispatchEvent(new Event('portfolio:analytics-consent'));
    });
    window.addEventListener('appinstalled', () => trackEvent('pwa_install'));
    document.addEventListener('click', event => {
        const link = event.target?.closest?.('a[href]');
        if (!link || link.dataset.analyticsProject) return;
        try {
            const host = new URL(link.href).hostname.toLowerCase();
            if (host === 'github.com' || host === 'www.github.com') trackEvent('github_click');
            else if (host === 'linkedin.com' || host.endsWith('.linkedin.com')) trackEvent('linkedin_click');
            else if (host === 'wa.me' || host === 'whatsapp.com' || host.endsWith('.whatsapp.com')) trackEvent('whatsapp_click');
        } catch { /* not a supported link */ }
    });
}
