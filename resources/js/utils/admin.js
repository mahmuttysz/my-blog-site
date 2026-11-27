/**
 * Helper to generate dynamic admin panel URLs based on current admin prefix.
 */
export function getAdminUrl(adminPrefix, path = '') {
    const prefix = adminPrefix || 'admin';
    if (!path) return `/${prefix}`;
    const clean = path.replace(/^\//, '');
    return clean ? `/${prefix}/${clean}` : `/${prefix}`;
}
