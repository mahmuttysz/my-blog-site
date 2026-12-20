{!! '<'.'?xml version="1.0" encoding="UTF-8"?>' !!}
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
    <!-- Homepage (TR) -->
    <url>
        <loc>{{ url('/') }}</loc>
        <lastmod>{{ $latestDate }}</lastmod>
        <changefreq>daily</changefreq>
        <priority>1.0</priority>
        <xhtml:link rel="alternate" hreflang="tr" href="{{ url('/') }}"/>
        <xhtml:link rel="alternate" hreflang="en" href="{{ url('/?lang=en') }}"/>
        <xhtml:link rel="alternate" hreflang="x-default" href="{{ url('/') }}"/>
    </url>

    <!-- Homepage (EN) -->
    <url>
        <loc>{{ url('/?lang=en') }}</loc>
        <lastmod>{{ $latestDate }}</lastmod>
        <changefreq>daily</changefreq>
        <priority>0.9</priority>
        <xhtml:link rel="alternate" hreflang="tr" href="{{ url('/') }}"/>
        <xhtml:link rel="alternate" hreflang="en" href="{{ url('/?lang=en') }}"/>
        <xhtml:link rel="alternate" hreflang="x-default" href="{{ url('/') }}"/>
    </url>

    @if ($privacyActive)
    <!-- Privacy notice -->
    <url>
        <loc>{{ url('/gizlilik') }}</loc>
        <lastmod>{{ $latestDate }}</lastmod>
        <changefreq>yearly</changefreq>
        <priority>0.3</priority>
        <xhtml:link rel="alternate" hreflang="tr" href="{{ url('/gizlilik') }}"/>
        <xhtml:link rel="alternate" hreflang="en" href="{{ url('/privacy') }}"/>
        <xhtml:link rel="alternate" hreflang="x-default" href="{{ url('/gizlilik') }}"/>
    </url>
    <url>
        <loc>{{ url('/privacy') }}</loc>
        <lastmod>{{ $latestDate }}</lastmod>
        <changefreq>yearly</changefreq>
        <priority>0.3</priority>
        <xhtml:link rel="alternate" hreflang="tr" href="{{ url('/gizlilik') }}"/>
        <xhtml:link rel="alternate" hreflang="en" href="{{ url('/privacy') }}"/>
        <xhtml:link rel="alternate" hreflang="x-default" href="{{ url('/gizlilik') }}"/>
    </url>
    @endif

    <!-- Blog Listing Page -->
    <url>
        <loc>{{ url('/blog') }}</loc>
        <lastmod>{{ $latestDate }}</lastmod>
        <changefreq>daily</changefreq>
        <priority>0.9</priority>
        <xhtml:link rel="alternate" hreflang="tr" href="{{ url('/blog') }}"/>
        <xhtml:link rel="alternate" hreflang="en" href="{{ url('/blog?lang=en') }}"/>
        <xhtml:link rel="alternate" hreflang="x-default" href="{{ url('/blog') }}"/>
    </url>

    <url>
        <loc>{{ url('/blog?lang=en') }}</loc>
        <lastmod>{{ $latestDate }}</lastmod>
        <changefreq>daily</changefreq>
        <priority>0.9</priority>
        <xhtml:link rel="alternate" hreflang="tr" href="{{ url('/blog') }}"/>
        <xhtml:link rel="alternate" hreflang="en" href="{{ url('/blog?lang=en') }}"/>
        <xhtml:link rel="alternate" hreflang="x-default" href="{{ url('/blog') }}"/>
    </url>

    <!-- Articles / Blogs (Turkish & English with dedicated slugs) -->
    @foreach ($blogs as $blog)
        @php
            $trUrl = url('/blog/' . $blog->slug);
            $enSlug = ! empty($blog->slug_en) ? $blog->slug_en : $blog->slug;
            $enUrl = url('/blog/' . $enSlug . ($enSlug === $blog->slug ? '?lang=en' : ''));
            $lastmod = $blog->updated_at ? $blog->updated_at->toIso8601String() : \Carbon\Carbon::parse($blog->published_date)->toIso8601String();
        @endphp
        <!-- Turkish Version -->
        <url>
            <loc>{{ $trUrl }}</loc>
            <lastmod>{{ $lastmod }}</lastmod>
            <changefreq>weekly</changefreq>
            <priority>0.8</priority>
            <xhtml:link rel="alternate" hreflang="tr" href="{{ $trUrl }}"/>
            <xhtml:link rel="alternate" hreflang="en" href="{{ $enUrl }}"/>
            <xhtml:link rel="alternate" hreflang="x-default" href="{{ $trUrl }}"/>
        </url>

        <!-- English Version with English slug -->
        @if ($enUrl !== $trUrl)
        <url>
            <loc>{{ $enUrl }}</loc>
            <lastmod>{{ $lastmod }}</lastmod>
            <changefreq>weekly</changefreq>
            <priority>0.8</priority>
            <xhtml:link rel="alternate" hreflang="tr" href="{{ $trUrl }}"/>
            <xhtml:link rel="alternate" hreflang="en" href="{{ $enUrl }}"/>
            <xhtml:link rel="alternate" hreflang="x-default" href="{{ $trUrl }}"/>
        </url>
        @endif
    @endforeach
</urlset>
