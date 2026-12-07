<?php
declare(strict_types=1);

namespace Portal\Controllers;

use Portal\Core\AuditLogger;
use Portal\Core\Request;
use Portal\Core\Response;
use Portal\Core\Validator;
use Portal\Services\AssetService;

final class AssetController
{
    private AssetService $service;

    public function __construct()
    {
        $this->service = new AssetService();
    }

    public function index(Request $req): void
    {
        Response::json(['items' => $this->service->list($req->query)]);
    }

    public function upload(Request $req): void
    {
        if (empty($_FILES['file'])) {
            Response::error('No file uploaded under field "file".', 400);
        }
        $category = trim((string)($_POST['category'] ?? 'logo'));
        $asset = $this->service->upload($_FILES['file'], $category);
        AuditLogger::log('asset', $asset['id'], 'upload', ['name' => $asset['originalName'], 'category' => $category], $req);
        Response::json($asset, 201);
    }

    public function file(Request $req, array $params): void
    {
        $id = (string)($params['id'] ?? '');
        if (!Validator::isUuid($id)) {
            Response::error('Invalid asset identifier.', 400);
        }
        $this->service->serveFile($id);
    }

    public function destroy(Request $req, array $params): void
    {
        $id = (string)($params['id'] ?? '');
        if (!Validator::isUuid($id)) {
            Response::error('Invalid asset identifier.', 400);
        }
        $this->service->delete($id);
        AuditLogger::log('asset', $id, 'delete', [], $req);
        Response::json(['deleted' => true, 'id' => $id]);
    }
}
