-- ============================================================================
-- Flyway Migration: V1__init.sql
-- Target DBMS: MariaDB 11.4 (InnoDB, utf8mb4_unicode_ci, KST)
-- Scope: 1차 MVP (admin_user, profile, category, media, post, project)
-- Note:
--   - 초기 관리자 계정(admin_user)은 보안 원칙(NFR-004)에 따라 SQL에 하드코딩하지 않고
--     애플리케이션 기동 시 환경변수로 1회 생성합니다.
--   - 2차 확장(diary, schedule, todo)은 M6 단계에서 V2 마이그레이션으로 추가합니다.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. admin_user (관리자 1인 계정, FR-016 ~ FR-019, NFR-001)
-- ----------------------------------------------------------------------------
CREATE TABLE admin_user (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    username      VARCHAR(50)  NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    failed_count  INT          NOT NULL DEFAULT 0,
    locked_until  DATETIME     NULL,
    last_login_at DATETIME     NULL,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_admin_user_username (username),
    CONSTRAINT chk_admin_user_failed_count CHECK (failed_count >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. profile (단일 행 프로필, FR-004, FR-007 ~ FR-009, FR-027)
-- ----------------------------------------------------------------------------
CREATE TABLE profile (
    id                BIGINT       NOT NULL,
    name              VARCHAR(100) NOT NULL,
    headline          VARCHAR(255) NOT NULL,
    core_competencies LONGTEXT     NOT NULL DEFAULT '[]',
    intro             TEXT         NOT NULL,
    career            TEXT         NOT NULL,
    skills            LONGTEXT     NOT NULL DEFAULT '[]',
    email             VARCHAR(255) NULL,
    github_url        VARCHAR(500) NULL,
    created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT chk_profile_singleton CHECK (id = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. category (IT Lab 카테고리, FR-011, FR-026)
-- ----------------------------------------------------------------------------
CREATE TABLE category (
    id         BIGINT      NOT NULL AUTO_INCREMENT,
    name       VARCHAR(50) NOT NULL,
    slug       VARCHAR(80) NOT NULL,
    sort_order INT         NOT NULL DEFAULT 100,
    created_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_category_name (name),
    UNIQUE KEY uk_category_slug (slug),
    KEY idx_category_sort_order (sort_order ASC, id ASC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. media (업로드 이미지 메타데이터, FR-028 ~ FR-030)
-- ----------------------------------------------------------------------------
CREATE TABLE media (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    original_name VARCHAR(255) NOT NULL,
    stored_name   VARCHAR(255) NOT NULL,
    file_path     VARCHAR(500) NOT NULL,
    content_type  VARCHAR(100) NOT NULL,
    file_size     BIGINT       NOT NULL,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_media_stored_name (stored_name),
    UNIQUE KEY uk_media_file_path (file_path),
    KEY idx_media_created_at (created_at DESC, id DESC),
    CONSTRAINT chk_media_file_size CHECK (file_size > 0 AND file_size <= 5242880),
    CONSTRAINT chk_media_content_type CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. post (IT Lab 게시글, FR-006, FR-010 ~ FR-013, FR-020 ~ FR-023)
-- ----------------------------------------------------------------------------
CREATE TABLE post (
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    category_id  BIGINT       NOT NULL,
    thumbnail_id BIGINT       NULL,
    title        VARCHAR(200) NOT NULL,
    slug         VARCHAR(150) NOT NULL,
    summary      VARCHAR(500) NULL,
    content      MEDIUMTEXT   NOT NULL,
    status       VARCHAR(20)  NOT NULL DEFAULT 'DRAFT',
    published_at DATETIME     NULL,
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_post_slug (slug),
    KEY idx_post_public_list (status, published_at DESC, id DESC),
    KEY idx_post_public_category (status, category_id, published_at DESC, id DESC),
    KEY idx_post_admin_updated (updated_at DESC, id DESC),
    KEY idx_post_category (category_id),
    KEY idx_post_thumbnail (thumbnail_id),
    CONSTRAINT fk_post_category
        FOREIGN KEY (category_id) REFERENCES category (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_post_thumbnail
        FOREIGN KEY (thumbnail_id) REFERENCES media (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT chk_post_status CHECK (status IN ('DRAFT', 'PUBLISHED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. project (포트폴리오 프로젝트, FR-005, FR-014 ~ FR-015, FR-024 ~ FR-025)
-- ----------------------------------------------------------------------------
CREATE TABLE project (
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    thumbnail_id BIGINT       NULL,
    title        VARCHAR(200) NOT NULL,
    slug         VARCHAR(150) NOT NULL,
    type         VARCHAR(20)  NOT NULL,
    summary      VARCHAR(500) NOT NULL,
    content      MEDIUMTEXT   NOT NULL,
    tech_stack   LONGTEXT     NOT NULL DEFAULT '[]',
    role         VARCHAR(100) NULL,
    start_date   DATE         NULL,
    end_date     DATE         NULL,
    github_url   VARCHAR(500) NULL,
    demo_url     VARCHAR(500) NULL,
    featured     BOOLEAN      NOT NULL DEFAULT FALSE,
    visible      BOOLEAN      NOT NULL DEFAULT FALSE,
    sort_order   INT          NOT NULL DEFAULT 100,
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_project_slug (slug),
    KEY idx_project_home_featured (visible, featured, sort_order ASC, id DESC),
    KEY idx_project_public_list (visible, sort_order ASC, id DESC),
    KEY idx_project_public_type (visible, type, sort_order ASC, id DESC),
    KEY idx_project_admin_updated (updated_at DESC, id DESC),
    KEY idx_project_thumbnail (thumbnail_id),
    CONSTRAINT fk_project_thumbnail
        FOREIGN KEY (thumbnail_id) REFERENCES media (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT chk_project_type CHECK (type IN ('DEV', 'INFRA')),
    CONSTRAINT chk_project_date_range CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- Initial Seed Data (1차 MVP 기본 데이터)
-- ============================================================================

-- 기본 프로필 (단일 행 id = 1, 관리자 화면 /admin/profile 에서 즉시 수정 가능)
INSERT INTO profile (
    id,
    name,
    headline,
    core_competencies,
    intro,
    career,
    skills,
    email,
    github_url
) VALUES (
    1,
    'BW',
    '백엔드 개발과 홈랩 인프라를 직접 설계·운영하는 엔지니어',
    '[
      {"title": "Backend Engineering", "description": "Java·Spring Boot 기반 안정적인 REST API 및 데이터 모델 설계"},
      {"title": "Homelab & Infrastructure", "description": "Proxmox VE·Docker·Nginx 기반 셀프 호스팅 및 운영 자동화"},
      {"title": "Troubleshooting & Docs", "description": "장애 원인 분석과 재현 가능한 기술 문서화"}
    ]',
    '안녕하세요. 백엔드 개발과 개인 홈랩 인프라 운영을 기록하는 공간입니다.\n\n관리자 화면(`/admin/profile`)에서 자기소개를 수정할 수 있습니다.',
    '- 경력 정보를 관리자 화면(`/admin/profile`)에서 입력해 주세요.',
    '[
      {"category": "Backend", "items": ["Java 17", "Spring Boot 3", "Spring Data JPA", "Spring Security"]},
      {"category": "Database", "items": ["MariaDB 11.4", "Flyway"]},
      {"category": "Frontend", "items": ["React"]},
      {"category": "Infra", "items": ["Proxmox VE", "Ubuntu Server", "Docker Compose", "Nginx"]}
    ]',
    NULL,
    NULL
);

-- 기본 IT Lab 카테고리 3종 (FR-011, FR-026)
INSERT INTO category (name, slug, sort_order) VALUES
    ('홈랩 구축기', 'homelab', 10),
    ('기술 문서', 'tech-docs', 20),
    ('트러블슈팅', 'troubleshooting', 30);
