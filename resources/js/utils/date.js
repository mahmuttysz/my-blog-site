/**
 * Site Date and Time Formatting Utilities with Multi-language Support
 * Default: Turkish (tr-TR, Europe/Istanbul)
 * Exception: English (en-US, Europe/Istanbul) when lang === 'en'
 */

/**
 * Formats a date into a localized date string.
 * Default: "10 Kasım 2026", EN: "November 10, 2026"
 *
 * @param {string|Date|number|null|undefined} dateValue
 * @param {string} [lang='tr'] - Language code ('tr' or 'en')
 * @returns {string}
 */
export function formatSiteDate(dateValue, lang = 'tr') {
    if (!dateValue) return '';

    const isEn = lang === 'en';
    const locale = isEn ? 'en-US' : 'tr-TR';

    // Handle simple YYYY-MM-DD date strings safely to avoid UTC midnight timezone rollbacks
    if (typeof dateValue === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
        const [year, month, day] = dateValue.split('-').map(Number);
        const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
        return new Intl.DateTimeFormat(locale, {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            timeZone: 'Europe/Istanbul',
        }).format(date);
    }

    const date = new Date(dateValue);
    if (isNaN(date.getTime())) return String(dateValue);

    return new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Europe/Istanbul',
    }).format(date);
}

/**
 * Formats a date and time into a localized format.
 * Default: "21 Kasım 2026, 01:36", EN: "November 21, 2026, 01:36 AM"
 *
 * @param {string|Date|number|null|undefined} dateValue
 * @param {string} [lang='tr'] - Language code ('tr' or 'en')
 * @returns {string}
 */
export function formatSiteDateTime(dateValue, lang = 'tr') {
    if (!dateValue) return '';

    const isEn = lang === 'en';
    const locale = isEn ? 'en-US' : 'tr-TR';

    const date = new Date(dateValue);
    if (isNaN(date.getTime())) return String(dateValue);

    return new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Europe/Istanbul',
    }).format(date);
}

/**
 * Formats a date into standard short format.
 * Default: "10.11.2026", EN: "11/10/2026"
 *
 * @param {string|Date|number|null|undefined} dateValue
 * @param {string} [lang='tr'] - Language code ('tr' or 'en')
 * @returns {string}
 */
export function formatSiteDateShort(dateValue, lang = 'tr') {
    if (!dateValue) return '';

    const isEn = lang === 'en';
    const locale = isEn ? 'en-US' : 'tr-TR';

    if (typeof dateValue === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
        const [year, month, day] = dateValue.split('-').map(Number);
        const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
        return new Intl.DateTimeFormat(locale, {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            timeZone: 'Europe/Istanbul',
        }).format(date);
    }

    const date = new Date(dateValue);
    if (isNaN(date.getTime())) return String(dateValue);

    return new Intl.DateTimeFormat(locale, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'Europe/Istanbul',
    }).format(date);
}

// Backward-compatible named exports
export const formatTurkishDate = formatSiteDate;
export const formatTurkishDateTime = formatSiteDateTime;
export const formatTurkishDateShort = formatSiteDateShort;

/**
 * Formats a date and time with seconds and milliseconds for system logs.
 * Example: "27 Kas 2026 23:32:45,123"
 */
export function formatSiteDateTimeDetailed(dateValue, lang = 'tr') {
    if (!dateValue) return '';

    const locale = lang === 'en' ? 'en-US' : 'tr-TR';
    const date = new Date(dateValue);
    if (isNaN(date.getTime())) return String(dateValue);

    return new Intl.DateTimeFormat(locale, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        fractionalSecondDigits: 3,
        hour12: false,
        timeZone: 'Europe/Istanbul',
    }).format(date);
}
