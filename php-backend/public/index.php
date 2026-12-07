<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/vendor/autoload.php';

use Portal\Config\Database;
use Portal\Config\Env;
use Portal\Controllers\AssetController;
use Portal\Controllers\DocumentController;
use Portal\Controllers\SettingsController;
use Portal\Controllers\TemplateController;
use Portal\Core\RateLimiter;
use Portal\Core\Request;
use Portal\Core\Response;
use Portal\Core\Router;
use Portal\Core\Security;

Env::load(dirname(__DIR__) . '/.env');

set_exception_handler(static function (Throwable $e): void {
    error_log(sprintf('[%s] %s in %s:%d', get_class($e), $e->getMessage(), $e->getFile(), $e->getLine()));
    Security::applyCorsHeaders();
    $isDev = Env::get('APP_ENV', 'production') === 'development';
    Response::error(
        $isDev ? $e->getMessage() : 'An unexpected server error occurred.',
        500
    );
});

Security::enforceCorsAndHttps();

$request = Request::capture();
RateLimiter::enforce($request->clientIp());

$router = new Router();

// Health check for independent backend monitoring
$router->add('GET', '/api/health', static function (): void {
    $dbOk = false;
    try {
        Database::connection()->query('SELECT 1');
        $dbOk = true;
    } catch (Throwable) {
        $dbOk = false;
    }
    Response::json([
        'status' => $dbOk ? 'ok' : 'degraded',
        'service' => 'patrika-portal-php-api',
        'database' => $dbOk ? 'connected' : 'unavailable',
    ], $dbOk ? 200 : 503);
});

$docCtrl = new DocumentController();
$tplCtrl = new TemplateController();
$assetCtrl = new AssetController();
$settingsCtrl = new SettingsController();

// Documents
$router->add('GET', '/api/documents', [$docCtrl, 'index']);
$router->add('GET', '/api/documents/{id}', [$docCtrl, 'show']);
$router->add('POST', '/api/documents', [$docCtrl, 'create']);
$router->add('PUT', '/api/documents/{id}', [$docCtrl, 'update']);
$router->add('DELETE', '/api/documents/{id}', [$docCtrl, 'destroy']);
$router->add('POST', '/api/documents/{id}/duplicate', [$docCtrl, 'duplicate']);
$router->add('GET', '/api/documents/{id}/versions', [$docCtrl, 'versions']);
$router->add('POST', '/api/documents/{id}/switch-template', [$docCtrl, 'switchTemplate']);
$router->add('POST', '/api/documents/{id}/export/pdf', [$docCtrl, 'exportPdf']);
$router->add('POST', '/api/documents/{id}/export/docx', [$docCtrl, 'exportDocx']);
$router->add('GET', '/api/documents/{id}/export/html', [$docCtrl, 'exportHtml']);

// Templates
$router->add('GET', '/api/templates', [$tplCtrl, 'index']);
$router->add('POST', '/api/templates/import', [$tplCtrl, 'import']);
$router->add('GET', '/api/templates/{id}', [$tplCtrl, 'show']);
$router->add('POST', '/api/templates', [$tplCtrl, 'create']);
$router->add('PUT', '/api/templates/{id}', [$tplCtrl, 'update']);
$router->add('DELETE', '/api/templates/{id}', [$tplCtrl, 'destroy']);
$router->add('POST', '/api/templates/{id}/duplicate', [$tplCtrl, 'duplicate']);
$router->add('POST', '/api/templates/{id}/create-document', [$tplCtrl, 'createDocument']);

// Assets (Base64 stored in SQL Server)
$router->add('GET', '/api/assets', [$assetCtrl, 'index']);
$router->add('POST', '/api/assets/upload', [$assetCtrl, 'upload']);
$router->add('GET', '/api/assets/{id}/file', [$assetCtrl, 'file']);
$router->add('DELETE', '/api/assets/{id}', [$assetCtrl, 'destroy']);

// Application Settings
$router->add('GET', '/api/settings', [$settingsCtrl, 'show']);
$router->add('PUT', '/api/settings', [$settingsCtrl, 'update']);

$router->dispatch($request);
