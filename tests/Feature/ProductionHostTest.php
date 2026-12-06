<?php

namespace Tests\Feature;

use Tests\TestCase;

class ProductionHostTest extends TestCase
{
    public function test_nginx_closes_connections_addressed_to_a_bare_ip(): void
    {
        $config = (string) file_get_contents(base_path('docker/nginx/default.conf'));
        $blocks = $this->serverBlocks($config);

        $this->assertCount(2, $blocks);

        $ipBlock = $blocks[0];
        $this->assertStringContainsString('listen 80;', $ipBlock);
        $this->assertStringNotContainsString('default_server', $ipBlock);
        $this->assertStringContainsString('return 444;', $ipBlock);
        $this->assertStringNotContainsString('root ', $ipBlock);

        $patterns = $this->hostPatterns($ipBlock);
        $this->assertNotSame([], $patterns);

        foreach (['193.164.4.206', '127.0.0.1', '::1', '[2001:db8::1]'] as $host) {
            $this->assertTrue($this->hostMatches($host, $patterns), $host);
        }

        foreach (['mahmuttuysuz.net', 'www.mahmuttuysuz.net', 'localhost'] as $host) {
            $this->assertFalse($this->hostMatches($host, $patterns), $host);
        }

        $siteBlock = $blocks[1];
        $this->assertStringContainsString('listen 80 default_server;', $siteBlock);
        $this->assertStringContainsString('server_name _;', $siteBlock);
        $this->assertStringContainsString('root /var/www/html/public;', $siteBlock);
    }

    /**
     * @return list<string>
     */
    private function serverBlocks(string $config): array
    {
        preg_match_all('/server\s*\{(?:[^{}]|\{[^{}]*\})*\}/', $config, $matches);

        return $matches[0];
    }

    /**
     * Nginx server_name regexes use one leading "~". "~*" is not valid there.
     *
     * @return list<string>
     */
    private function hostPatterns(string $serverBlock): array
    {
        preg_match_all('/~(\^\S+)/', $serverBlock, $matches);

        return array_map(fn (string $pattern): string => rtrim($pattern, ';'), $matches[1]);
    }

    /**
     * @param  list<string>  $patterns
     */
    private function hostMatches(string $host, array $patterns): bool
    {
        foreach ($patterns as $pattern) {
            if (preg_match('/'.$pattern.'/i', $host) === 1) {
                return true;
            }
        }

        return false;
    }
}
