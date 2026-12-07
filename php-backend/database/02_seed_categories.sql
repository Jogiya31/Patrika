-- ============================================================================
-- Seed Template Categories & Default Application Settings for SQL Server
-- Note: Built-in templates are seeded automatically on first API boot or via
--       php-backend/bin/seed_templates.php using the shared template definitions.
-- ============================================================================

MERGE dbo.TemplateCategories AS target
USING (VALUES
    (N'newsletter',     N'Newsletter',              N'Multi-page institutional and division newsletters', 1),
    (N'government',     N'Government & Official',   N'Official government letters, office memoranda, and circulars', 2),
    (N'business',       N'Business Correspondence', N'Formal corporate and external correspondence', 3),
    (N'notices',        N'Notices & Invitations',   N'Public notices, circulars, and formal meeting invitations', 4),
    (N'administrative', N'Administrative',          N'General administrative correspondence and internal notes', 5)
) AS source (Slug, Name, Description, SortOrder)
ON target.Slug = source.Slug
WHEN MATCHED THEN
    UPDATE SET Name = source.Name, Description = source.Description, SortOrder = source.SortOrder
WHEN NOT MATCHED THEN
    INSERT (Slug, Name, Description, SortOrder) VALUES (source.Slug, source.Name, source.Description, source.SortOrder);
GO

MERGE dbo.AppSettings AS target
USING (VALUES
    (N'portal_settings', N'{"organizationName":"Data Analytics Informatics Division","organizationNameHi":"डेटा एनालिटिक्स इंफॉर्मेटिक्स डिवीजन","phone":"011-24305708","email":"nic-davd@nic.in","defaultLanguageMode":"bilingual","defaultPageSize":"A4","autosaveIntervalMs":2000,"pdfDpi":300,"enableAuditLogging":true,"networkAccessNote":"Login-free internal office portal. Restrict access at IIS / network firewall level."}')
) AS source (SettingKey, SettingValue)
ON target.SettingKey = source.SettingKey
WHEN NOT MATCHED THEN
    INSERT (SettingKey, SettingValue) VALUES (source.SettingKey, source.SettingValue);
GO
