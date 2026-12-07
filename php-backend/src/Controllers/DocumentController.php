<?php
declare(strict_types=1);

namespace Portal\Controllers;

use Portal\Core\AuditLogger;
use Portal\Core\Request;
use Portal\Core\Response;
use Portal\Core\Validator;
use Portal\Services\DocumentService;
use Portal\Services\ExportService;

final class DocumentController
{
    private DocumentService $service;

    public function __construct()
    {
        $this->service = new DocumentService();
    }

    public function index(Request $req): void
    {
        Response::json($this->service->list($req->query));
    }

    public function show(Request $req, array $params): void
    {
        $id = $this->requireUuid($params['id'] ?? '');
        Response::json($this->service->get($id));
    }

    public function create(Request $req): void
    {
        $payload = Validator::validateDocumentPayload($req->body(), false);
        $doc = $this->service->create($payload);
        AuditLogger::log('document', $doc['id'], 'create', ['title' => $doc['title']], $req);
        Response::json($doc, 201);
    }

    public function update(Request $req, array $params): void
    {
        $id = $this->requireUuid($params['id'] ?? '');
        $payload = Validator::validateDocumentPayload($req->body(), true);
        $doc = $this->service->update($id, $payload);
        AuditLogger::log('document', $id, 'update', ['version' => $doc['version']], $req);
        Response::json($doc);
    }

    public function destroy(Request $req, array $params): void
    {
        $id = $this->requireUuid($params['id'] ?? '');
        $this->service->delete($id);
        AuditLogger::log('document', $id, 'delete', [], $req);
        Response::json(['deleted' => true, 'id' => $id]);
    }

    public function duplicate(Request $req, array $params): void
    {
        $id = $this->requireUuid($params['id'] ?? '');
        $copy = $this->service->duplicate($id);
        AuditLogger::log('document', $copy['id'], 'duplicate', ['sourceId' => $id], $req);
        Response::json($copy, 201);
    }

    public function versions(Request $req, array $params): void
    {
        $id = $this->requireUuid($params['id'] ?? '');
        Response::json(['versions' => $this->service->versions($id)]);
    }

    public function switchTemplate(Request $req, array $params): void
    {
        $id = $this->requireUuid($params['id'] ?? '');
        $body = $req->body();
        if (empty($body['targetTemplateId']) || !Validator::isUuid((string)$body['targetTemplateId'])) {
            Response::error('Valid targetTemplateId is required.', 422);
        }
        $result = $this->service->switchTemplate($id, $body);
        AuditLogger::log('document', $result['id'], 'switch_template', [
            'sourceDocumentId' => $id,
            'targetTemplateId' => $body['targetTemplateId'],
            'saveMode' => $body['saveMode'] ?? 'new_document',
        ], $req);
        Response::json($result);
    }

    public function exportPdf(Request $req, array $params): void
    {
        $id = $this->requireUuid($params['id'] ?? '');
        $doc = $this->service->get($id);
        $scope = (string)($req->body()['scope'] ?? $req->query['scope'] ?? 'all');
        $exporter = new ExportService();
        $pdfBinary = $exporter->exportPdf($doc, $scope);
        AuditLogger::log('document', $id, 'export_pdf', ['scope' => $scope], $req);
        Response::download($pdfBinary, $doc['title'] . '.pdf', 'application/pdf');
    }

    public function exportDocx(Request $req, array $params): void
    {
        $id = $this->requireUuid($params['id'] ?? '');
        $doc = $this->service->get($id);
        $scope = (string)($req->body()['scope'] ?? $req->query['scope'] ?? 'all');
        $exporter = new ExportService();
        $docxBinary = $exporter->exportDocx($doc, $scope);
        AuditLogger::log('document', $id, 'export_docx', ['scope' => $scope], $req);
        Response::download(
            $docxBinary,
            $doc['title'] . '.docx',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        );
    }

    public function exportHtml(Request $req, array $params): void
    {
        $id = $this->requireUuid($params['id'] ?? '');
        $doc = $this->service->get($id);
        $scope = (string)($req->query['scope'] ?? 'all');
        $download = ($req->query['download'] ?? '') === '1';
        $exporter = new ExportService();
        $html = $exporter->exportHtml($doc, $scope);
        AuditLogger::log('document', $id, 'export_html', ['scope' => $scope], $req);
        Response::html($html, $download, $doc['title'] . '.html');
    }

    private function requireUuid(string $id): string
    {
        if (!Validator::isUuid($id)) {
            Response::error('Invalid document identifier.', 400);
        }
        return $id;
    }
}
