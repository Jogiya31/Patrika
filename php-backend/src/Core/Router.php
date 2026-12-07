<?php
declare(strict_types=1);

namespace Portal\Core;

final class Router
{
    private array $routes = [];

    public function add(string $method, string $pattern, callable $handler): void
    {
        $regex = preg_replace('#\{([a-zA-Z0-9_]+)\}#', '(?P<$1>[^/]+)', $pattern);
        $this->routes[] = [
            'method' => strtoupper($method),
            'regex' => '#^' . $regex . '$#',
            'handler' => $handler,
        ];
    }

    public function dispatch(Request $request): void
    {
        foreach ($this->routes as $route) {
            if ($route['method'] !== $request->method) {
                continue;
            }
            if (preg_match($route['regex'], $request->path, $matches)) {
                $params = array_filter($matches, static fn($k) => is_string($k), ARRAY_FILTER_USE_KEY);
                ($route['handler'])($request, $params);
                return;
            }
        }
        Response::error('Endpoint not found.', 404);
    }
}
