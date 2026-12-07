<?php
declare(strict_types=1);

namespace Portal\Core;

final class Validator
{
    private const ALLOWED_LANGUAGES = ['hi', 'en', 'bilingual'];
    private const ALLOWED_STATUSES = ['draft', 'review', 'final', 'archived'];

    public static function isUuid(string $id): bool
    {
        return (bool)preg_match('/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/', $id);
    }

    public static function validateDocumentPayload(array $data, bool $isUpdate = false): array
    {
        $errors = [];

        if (!$isUpdate || array_key_exists('title', $data)) {
            $title = trim((string)($data['title'] ?? ''));
            if ($title === '' || mb_strlen($title) > 300) {
                $errors['title'] = 'Title must be between 1 and 300 characters.';
            }
        }

        if (array_key_exists('languageMode', $data)) {
            if (!in_array($data['languageMode'], self::ALLOWED_LANGUAGES, true)) {
                $errors['languageMode'] = 'Language mode must be hi, en, or bilingual.';
            }
        } elseif (!$isUpdate) {
            $errors['languageMode'] = 'Language mode is required.';
        }

        if (array_key_exists('status', $data) && !in_array($data['status'], self::ALLOWED_STATUSES, true)) {
            $errors['status'] = 'Status must be draft, review, final, or archived.';
        }

        foreach (['editableContent', 'layoutStructure', 'pageConfiguration'] as $jsonField) {
            if (array_key_exists($jsonField, $data) && !is_array($data[$jsonField])) {
                $errors[$jsonField] = "{$jsonField} must be a valid JSON object.";
            } elseif (!$isUpdate && !array_key_exists($jsonField, $data)) {
                $errors[$jsonField] = "{$jsonField} is required.";
            }
        }

        if ($isUpdate && array_key_exists('version', $data) && (!is_int($data['version']) || $data['version'] < 1)) {
            $errors['version'] = 'Version must be a positive integer.';
        }

        if ($errors !== []) {
            Response::error('Validation failed.', 422, $errors);
        }

        return $data;
    }

    public static function validateTemplatePayload(array $data, bool $isUpdate = false): array
    {
        $errors = [];

        if (!$isUpdate || array_key_exists('templateName', $data)) {
            $name = trim((string)($data['templateName'] ?? ''));
            if ($name === '' || mb_strlen($name) > 200) {
                $errors['templateName'] = 'Template name must be between 1 and 200 characters.';
            }
        }

        if (array_key_exists('supportedLanguages', $data)) {
            if (!is_array($data['supportedLanguages']) || $data['supportedLanguages'] === []) {
                $errors['supportedLanguages'] = 'Supported languages must be a non-empty array.';
            } else {
                foreach ($data['supportedLanguages'] as $lang) {
                    if (!in_array($lang, self::ALLOWED_LANGUAGES, true)) {
                        $errors['supportedLanguages'] = 'Invalid supported language specified.';
                        break;
                    }
                }
            }
        }

        foreach (['layoutStructure', 'defaultContent', 'pageConfiguration'] as $jsonField) {
            if (array_key_exists($jsonField, $data) && !is_array($data[$jsonField])) {
                $errors[$jsonField] = "{$jsonField} must be a valid JSON object.";
            } elseif (!$isUpdate && !array_key_exists($jsonField, $data)) {
                $errors[$jsonField] = "{$jsonField} is required.";
            }
        }

        if ($errors !== []) {
            Response::error('Template validation failed.', 422, $errors);
        }

        return $data;
    }
}
