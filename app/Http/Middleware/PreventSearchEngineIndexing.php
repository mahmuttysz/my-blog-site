<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class PreventSearchEngineIndexing
{
    /**
     * Keep every response under the admin prefix out of search indexes.
     * The prefix itself is never written into public crawl files.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        return self::apply($request, $response);
    }

    public static function apply(Request $request, Response $response): Response
    {
        if (self::isAdminPath($request)) {
            $response->headers->set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
        }

        return $response;
    }

    public static function isAdminPath(Request $request): bool
    {
        $adminPrefix = trim((string) config('app.admin_prefix', 'admin'), '/');

        if ($adminPrefix === '') {
            return false;
        }

        return $request->is($adminPrefix) || $request->is($adminPrefix.'/*');
    }
}
