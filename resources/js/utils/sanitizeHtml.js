const ALLOWED_TAGS = new Set([
    'a',
    'b',
    'blockquote',
    'br',
    'code',
    'del',
    'div',
    'em',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'hr',
    'i',
    'li',
    'ol',
    'p',
    'pre',
    's',
    'span',
    'strike',
    'strong',
    'table',
    'tbody',
    'td',
    'th',
    'thead',
    'tr',
    'u',
    'ul',
]);

const DROP_SUBTREE_TAGS = new Set([
    'applet',
    'audio',
    'base',
    'button',
    'canvas',
    'embed',
    'form',
    'frame',
    'frameset',
    'head',
    'iframe',
    'input',
    'link',
    'math',
    'meta',
    'noscript',
    'object',
    'option',
    'script',
    'select',
    'source',
    'style',
    'svg',
    'template',
    'textarea',
    'title',
    'video',
]);

export function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function sanitizeLinkUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') {
        return null;
    }

    const trimmed = rawUrl.trim();
    if (!trimmed) {
        return null;
    }

    try {
        const base = typeof window !== 'undefined' ? window.location.origin : 'https://localhost';
        const parsed = new URL(trimmed, base);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
            return parsed.href;
        }
    } catch {
        return null;
    }

    return null;
}

function cleanNode(node, targetDoc) {
    if (node.nodeType === Node.TEXT_NODE) {
        return targetDoc.createTextNode(node.textContent || '');
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
        return null;
    }

    const tag = node.tagName.toLowerCase();
    if (DROP_SUBTREE_TAGS.has(tag)) {
        return null;
    }

    if (!ALLOWED_TAGS.has(tag)) {
        const fragment = targetDoc.createDocumentFragment();
        Array.from(node.childNodes).forEach((child) => {
            const cleanedChild = cleanNode(child, targetDoc);
            if (cleanedChild) {
                fragment.appendChild(cleanedChild);
            }
        });

        return fragment;
    }

    const element = targetDoc.createElement(tag);

    if (tag === 'a') {
        const safeHref = sanitizeLinkUrl(node.getAttribute('href'));
        if (safeHref) {
            element.setAttribute('href', safeHref);
            element.setAttribute('target', '_blank');
            element.setAttribute('rel', 'noopener noreferrer');
        }
    }

    if (tag !== 'br' && tag !== 'hr') {
        Array.from(node.childNodes).forEach((child) => {
            const cleanedChild = cleanNode(child, targetDoc);
            if (cleanedChild) {
                element.appendChild(cleanedChild);
            }
        });
    }

    return element;
}

/**
 * Sanitize untrusted HTML into safe formatting markup using an inert DOMParser document.
 *
 * @param {string} rawHtml
 * @returns {string}
 */
export function sanitizeRichHtml(rawHtml) {
    if (!rawHtml || typeof rawHtml !== 'string') {
        return '';
    }

    if (typeof DOMParser === 'undefined') {
        return escapeHtml(rawHtml);
    }

    const parser = new DOMParser();
    const parsedDoc = parser.parseFromString(rawHtml, 'text/html');
    const outputDoc = document.implementation.createHTMLDocument('');
    const container = outputDoc.createElement('div');

    Array.from(parsedDoc.body.childNodes).forEach((child) => {
        const cleaned = cleanNode(child, outputDoc);
        if (cleaned) {
            container.appendChild(cleaned);
        }
    });

    return container.innerHTML.trim();
}
