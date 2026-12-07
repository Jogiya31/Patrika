<?php
declare(strict_types=1);

namespace Portal\Controllers;

use Portal\Core\AuditLogger;
use Portal\Core\Request;
use Portal\Core\Response;
use Portal\Core\Validator;
use Portal\Services\TemplateService;

final class TemplateController
{
    private TemplateService $service;

    public function __construct()
    {
        $this->service = new TemplateService();
    }

    public function index(Request $req): void
    {
        Response::json(['items' => $this->service->list($req->query)]);
    }

    public function show(Request $req, array $params): void
    {
        $id = $this->requireUuid($params['id'] ?? '');
        Response::json($this->service->get($id));
    }

    public function create(Request $req): void
    {
        $payload = Validator::validateTemplatePayload($req->body(), false);
        $tpl = $this->service->create($payload);
        AuditLogger::log('template', $tpl['id'], 'create', ['name' => $tpl['templateName']], $req);
        Response::json($tpl, 201);
    }

    public function import(Request $req): void
    {
        $body = $req->body();
        $rawList = [];
        if (isset($body['templates']) && is_array($body['templates'])) {
            $rawList = $body['templates'];
        } elseif (isset($body['items']) && is_array($body['items'])) {
            $rawList = $body['items'];
        } elseif (array_is_list($body) && count($body) > 0) {
            $rawList = $body;
        } else {
            $rawList = [$body];
        }

        if ($rawList === []) {
            Response::error('No templates provided for import.', 422);
        }

        $imported = [];
        foreach ($rawList as $idx => $item) {
            if (!is_array($item)) {
                Response::error('Imported template #' . ($idx + 1) . ' must be a valid object.', 422);
            }
            $name = trim((string)($item['templateName'] ?? $item['name'] ?? $item['title'] ?? ''));
            $pages = $item['defaultContent']['pages'] ?? $item['editableContent']['pages'] ?? $item['pages'] ?? [];
            if ($name === '' || !is_array($pages) || $pages === []) {
                Response::error('Imported template #' . ($idx + 1) . ' must include a name and at least one page.', 422);
            }

            $normalized = [
                'templateName' => $name,
                'categorySlug' => (string)($item['categorySlug'] ?? 'administrative'),
                'documentType' => (string)($item['documentType'] ?? 'Imported Template'),
                'description' => (string)($item['description'] ?? 'Imported reusable template.'),
                'supportedLanguages' => $item['supportedLanguages'] ?? (isset($item['languageMode']) ? [$item['languageMode']] : ['bilingual', 'hi', 'en']),
                'layoutStructure' => is_array($item['layoutStructure'] ?? null) ? $item['layoutStructure'] : ['gridSnapPx' => 8, 'themePrimary' => '#5B3B8C', 'themeAccent' => '#0F172A'],
                'defaultContent' => ['pages' => $pages],
                'pageConfiguration' => is_array($item['pageConfiguration'] ?? null)
                    ? $item['pageConfiguration']
                    : ['size' => 'A4', 'orientation' => 'portrait', 'margins' => ['top' => 15, 'right' => 15, 'bottom' => 15, 'left' => 15], 'showPageNumbers' => true],
                'isDefault' => !empty($item['isDefault']),
            ];

            Validator::validateTemplatePayload($normalized, false);
            $tpl = $this->service->create($normalized);
            AuditLogger::log('template', $tpl['id'], 'import', ['name' => $tpl['templateName']], $req);
            $imported[] = $tpl;
        }

        Response::json(['importedCount' => count($imported), 'items' => $imported], 201);
    }

    public function update(Request $req, array $params): void
    {
        $id = $this->requireUuid($params['id'] ?? '');
        $payload = Validator::validateTemplatePayload($req->body(), true);
        $tpl = $this->service->update($id, $payload);
        AuditLogger::log('template', $id, 'update', ['name' => $tpl['templateName']], $req);
        Response::json($tpl);
    }

    public function destroy(Request $req, array $params): void
    {
        $id = $this->requireUuid($params['id'] ?? '');
        $this->service->delete($id);
        AuditLogger::log('template', $id, 'delete', [], $req);
        Response::json(['deleted' => true, 'id' => $id]);
    }

    public function duplicate(Request $req, array $params): void
    {
        $id = $this->requireUuid($params['id'] ?? '');
        $copy = $this->service->duplicate($id);
        AuditLogger::log('template', $copy['id'], 'duplicate', ['sourceId' => $id], $req);
        Response::json($copy, 201);
    }

    public function createDocument(Request $req, array $params): void
    {
        $id = $this->requireUuid($params['id'] ?? '');
        $doc = $this->service->createDocument($id, $req->body());
        AuditLogger::log('document', $doc['id'], 'create_from_template', ['templateId' => $id], $req);
        Response::json($doc, 201);
    }

    private function requireUuid(string $id): string
    {
        if (!Validator::isUuid($id)) {
            Response::error('Invalid template identifier.', 400);
        }
        return $id;
    }
}
