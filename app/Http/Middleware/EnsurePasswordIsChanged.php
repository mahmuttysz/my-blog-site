<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePasswordIsChanged
{
    /**
     * Keep a production session on the profile page until the default password is replaced.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (
            app()->isProduction()
            && $user?->must_change_password
            && ! $request->routeIs([
                'admin.profile.edit',
                'admin.profile.update',
                'admin.profile.password',
                'admin.logout',
            ])
        ) {
            return redirect()
                ->route('admin.profile.edit')
                ->with('error', 'Yayın ortamında varsayılan yönetici şifresi kullanılamaz. Önce şifrenizi değiştirin.');
        }

        return $next($request);
    }
}
