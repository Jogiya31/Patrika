<?php
declare(strict_types=1);

namespace Portal\Controllers;

use Portal\Core\AuditLogger;
use Portal\Core\Request;
use Portal\Core\Response;
use Portal\Services\SettingsService;

final class SettingsController
{
    private SettingsService $service;

    public function __construct()
    {
        $this->service = new SettingsService();
    }

    public function show(Request $req): void
    {
        Response::json($this->service->get());
    }

    public function update(Request $req): void
    {
        $updated = $this->service->update($req->body());
        AuditLogger::log('settings', 'portal_settings', 'update', [], $req);
        Response::json($updated);
    }
}
