-- ============================================================================
-- Patrika Studio — Microsoft SQL Server Database Schema (SQL Server 2019+)
-- Login-free internal correspondence & bilingual document portal
-- Note: No authentication, user, password, or session tables are created.
-- ============================================================================

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID(N'dbo.TemplateCategories', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.TemplateCategories (
        CategoryId      INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_TemplateCategories PRIMARY KEY,
        Slug            NVARCHAR(64) NOT NULL CONSTRAINT UQ_TemplateCategories_Slug UNIQUE,
        Name            NVARCHAR(120) NOT NULL,
        Description     NVARCHAR(500) NULL,
        SortOrder       INT NOT NULL CONSTRAINT DF_TemplateCategories_SortOrder DEFAULT (0),
        CreatedAt       DATETIME2(3) NOT NULL CONSTRAINT DF_TemplateCategories_CreatedAt DEFAULT (SYSUTCDATETIME())
    );
END;
GO

IF OBJECT_ID(N'dbo.Templates', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Templates (
        TemplateId          UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_Templates_Id DEFAULT (NEWSEQUENTIALID()) CONSTRAINT PK_Templates PRIMARY KEY,
        Slug                NVARCHAR(100) NOT NULL CONSTRAINT UQ_Templates_Slug UNIQUE,
        TemplateName        NVARCHAR(200) NOT NULL,
        CategoryId          INT NOT NULL CONSTRAINT FK_Templates_Category FOREIGN KEY REFERENCES dbo.TemplateCategories(CategoryId),
        DocumentType        NVARCHAR(80) NOT NULL,
        Description         NVARCHAR(1000) NOT NULL,
        SupportedLanguages  NVARCHAR(80) NOT NULL, -- JSON array string e.g. '["hi","en","bilingual"]'
        LayoutStructure     NVARCHAR(MAX) NOT NULL,
        DefaultContent      NVARCHAR(MAX) NOT NULL,
        PageConfiguration   NVARCHAR(MAX) NOT NULL,
        ThumbnailData       NVARCHAR(MAX) NULL,
        TemplateVersion     INT NOT NULL CONSTRAINT DF_Templates_Version DEFAULT (1),
        IsBuiltIn           BIT NOT NULL CONSTRAINT DF_Templates_IsBuiltIn DEFAULT (0),
        IsDefault           BIT NOT NULL CONSTRAINT DF_Templates_IsDefault DEFAULT (0),
        CreatedAt           DATETIME2(3) NOT NULL CONSTRAINT DF_Templates_CreatedAt DEFAULT (SYSUTCDATETIME()),
        UpdatedAt           DATETIME2(3) NOT NULL CONSTRAINT DF_Templates_UpdatedAt DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT CK_Templates_SupportedLanguages_Json CHECK (ISJSON(SupportedLanguages) = 1),
        CONSTRAINT CK_Templates_LayoutStructure_Json CHECK (ISJSON(LayoutStructure) = 1),
        CONSTRAINT CK_Templates_DefaultContent_Json CHECK (ISJSON(DefaultContent) = 1),
        CONSTRAINT CK_Templates_PageConfiguration_Json CHECK (ISJSON(PageConfiguration) = 1)
    );
    CREATE INDEX IX_Templates_CategoryId ON dbo.Templates(CategoryId);
    CREATE INDEX IX_Templates_UpdatedAt ON dbo.Templates(UpdatedAt DESC);
END;
GO

IF OBJECT_ID(N'dbo.Documents', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Documents (
        DocumentId          UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_Documents_Id DEFAULT (NEWSEQUENTIALID()) CONSTRAINT PK_Documents PRIMARY KEY,
        Title               NVARCHAR(300) NOT NULL,
        TemplateId          UNIQUEIDENTIFIER NULL CONSTRAINT FK_Documents_Template FOREIGN KEY REFERENCES dbo.Templates(TemplateId) ON DELETE SET NULL,
        DocumentType        NVARCHAR(80) NOT NULL,
        LanguageMode        NVARCHAR(20) NOT NULL CONSTRAINT CK_Documents_LanguageMode CHECK (LanguageMode IN (N'hi', N'en', N'bilingual')),
        Status              NVARCHAR(30) NOT NULL CONSTRAINT DF_Documents_Status DEFAULT (N'draft') CONSTRAINT CK_Documents_Status CHECK (Status IN (N'draft', N'review', N'final', N'archived')),
        EditableContent     NVARCHAR(MAX) NOT NULL,
        LayoutStructure     NVARCHAR(MAX) NOT NULL,
        PageConfiguration   NVARCHAR(MAX) NOT NULL,
        Version             INT NOT NULL CONSTRAINT DF_Documents_Version DEFAULT (1),
        CreatedAt           DATETIME2(3) NOT NULL CONSTRAINT DF_Documents_CreatedAt DEFAULT (SYSUTCDATETIME()),
        UpdatedAt           DATETIME2(3) NOT NULL CONSTRAINT DF_Documents_UpdatedAt DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT CK_Documents_EditableContent_Json CHECK (ISJSON(EditableContent) = 1),
        CONSTRAINT CK_Documents_LayoutStructure_Json CHECK (ISJSON(LayoutStructure) = 1),
        CONSTRAINT CK_Documents_PageConfiguration_Json CHECK (ISJSON(PageConfiguration) = 1)
    );
    CREATE INDEX IX_Documents_UpdatedAt ON dbo.Documents(UpdatedAt DESC);
    CREATE INDEX IX_Documents_Status_Lang ON dbo.Documents(Status, LanguageMode);
    CREATE INDEX IX_Documents_TemplateId ON dbo.Documents(TemplateId);
END;
GO

IF OBJECT_ID(N'dbo.DocumentVersions', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DocumentVersions (
        VersionId           BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_DocumentVersions PRIMARY KEY,
        DocumentId          UNIQUEIDENTIFIER NOT NULL CONSTRAINT FK_DocumentVersions_Document FOREIGN KEY REFERENCES dbo.Documents(DocumentId) ON DELETE CASCADE,
        VersionNumber       INT NOT NULL,
        Title               NVARCHAR(300) NOT NULL,
        LanguageMode        NVARCHAR(20) NOT NULL,
        EditableContent     NVARCHAR(MAX) NOT NULL,
        LayoutStructure     NVARCHAR(MAX) NOT NULL,
        PageConfiguration   NVARCHAR(MAX) NOT NULL,
        ChangeSummary       NVARCHAR(300) NULL,
        CreatedAt           DATETIME2(3) NOT NULL CONSTRAINT DF_DocumentVersions_CreatedAt DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT UQ_DocumentVersions_Doc_Ver UNIQUE (DocumentId, VersionNumber),
        CONSTRAINT CK_DocumentVersions_Content_Json CHECK (ISJSON(EditableContent) = 1),
        CONSTRAINT CK_DocumentVersions_Layout_Json CHECK (ISJSON(LayoutStructure) = 1),
        CONSTRAINT CK_DocumentVersions_PageCfg_Json CHECK (ISJSON(PageConfiguration) = 1)
    );
    CREATE INDEX IX_DocumentVersions_DocumentId ON dbo.DocumentVersions(DocumentId, VersionNumber DESC);
END;
GO

IF OBJECT_ID(N'dbo.Assets', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Assets (
        AssetId             UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_Assets_Id DEFAULT (NEWSEQUENTIALID()) CONSTRAINT PK_Assets PRIMARY KEY,
        OriginalName        NVARCHAR(255) NOT NULL,
        StoredFileName      NVARCHAR(255) NULL,
        RelativePath        NVARCHAR(500) NULL,
        MimeType            NVARCHAR(100) NOT NULL,
        FileExtension       NVARCHAR(16) NOT NULL,
        FileSizeBytes       BIGINT NOT NULL CONSTRAINT CK_Assets_FileSize CHECK (FileSizeBytes > 0),
        AssetCategory       NVARCHAR(50) NOT NULL CONSTRAINT CK_Assets_Category CHECK (AssetCategory IN (N'logo', N'letterhead', N'photo', N'illustration', N'signature', N'seal')),
        WidthPx             INT NULL,
        HeightPx            INT NULL,
        Sha256Hash          CHAR(64) NOT NULL,
        Base64Content       NVARCHAR(MAX) NOT NULL,
        CreatedAt           DATETIME2(3) NOT NULL CONSTRAINT DF_Assets_CreatedAt DEFAULT (SYSUTCDATETIME())
    );
    CREATE INDEX IX_Assets_Category ON dbo.Assets(AssetCategory, CreatedAt DESC);
END;
GO

IF OBJECT_ID(N'dbo.DocumentAssets', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DocumentAssets (
        DocumentId  UNIQUEIDENTIFIER NOT NULL CONSTRAINT FK_DocumentAssets_Document FOREIGN KEY REFERENCES dbo.Documents(DocumentId) ON DELETE CASCADE,
        AssetId     UNIQUEIDENTIFIER NOT NULL CONSTRAINT FK_DocumentAssets_Asset FOREIGN KEY REFERENCES dbo.Assets(AssetId) ON DELETE CASCADE,
        AttachedAt  DATETIME2(3) NOT NULL CONSTRAINT DF_DocumentAssets_AttachedAt DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT PK_DocumentAssets PRIMARY KEY (DocumentId, AssetId)
    );
END;
GO

IF OBJECT_ID(N'dbo.TemplateAssets', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.TemplateAssets (
        TemplateId  UNIQUEIDENTIFIER NOT NULL CONSTRAINT FK_TemplateAssets_Template FOREIGN KEY REFERENCES dbo.Templates(TemplateId) ON DELETE CASCADE,
        AssetId     UNIQUEIDENTIFIER NOT NULL CONSTRAINT FK_TemplateAssets_Asset FOREIGN KEY REFERENCES dbo.Assets(AssetId) ON DELETE CASCADE,
        AttachedAt  DATETIME2(3) NOT NULL CONSTRAINT DF_TemplateAssets_AttachedAt DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT PK_TemplateAssets PRIMARY KEY (TemplateId, AssetId)
    );
END;
GO

IF OBJECT_ID(N'dbo.AppSettings', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.AppSettings (
        SettingKey      NVARCHAR(100) NOT NULL CONSTRAINT PK_AppSettings PRIMARY KEY,
        SettingValue    NVARCHAR(MAX) NOT NULL,
        UpdatedAt       DATETIME2(3) NOT NULL CONSTRAINT DF_AppSettings_UpdatedAt DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT CK_AppSettings_Json CHECK (ISJSON(SettingValue) = 1)
    );
END;
GO

IF OBJECT_ID(N'dbo.AuditLogs', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.AuditLogs (
        AuditLogId      BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_AuditLogs PRIMARY KEY,
        EntityType      NVARCHAR(50) NOT NULL,
        EntityId        NVARCHAR(100) NULL,
        Action          NVARCHAR(80) NOT NULL,
        DetailsJson     NVARCHAR(MAX) NULL,
        ClientIp        NVARCHAR(64) NULL,
        UserAgent       NVARCHAR(400) NULL,
        CreatedAt       DATETIME2(3) NOT NULL CONSTRAINT DF_AuditLogs_CreatedAt DEFAULT (SYSUTCDATETIME())
    );
    CREATE INDEX IX_AuditLogs_CreatedAt ON dbo.AuditLogs(CreatedAt DESC);
    CREATE INDEX IX_AuditLogs_Entity ON dbo.AuditLogs(EntityType, EntityId);
END;
GO
