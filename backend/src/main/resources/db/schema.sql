-- ============================================================
-- 天空状态记录与可视化平台 · 建表脚本
-- 兼容 H2（MODE=MySQL）与 MySQL 8
-- ============================================================

-- ---------- 用户表 ----------
CREATE TABLE IF NOT EXISTS sys_user (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    username    VARCHAR(50)  NOT NULL UNIQUE,
    password    VARCHAR(128) NOT NULL COMMENT 'BCrypt 加密',
    nickname    VARCHAR(50),
    avatar      VARCHAR(255),
    email       VARCHAR(100),
    phone       VARCHAR(20),
    bio         VARCHAR(255),
    role        VARCHAR(20) DEFAULT 'USER' COMMENT 'USER / ADMIN',
    status      INT          DEFAULT 1 COMMENT '1 正常 0 禁用',
    deleted     INT          DEFAULT 0,
    created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- ---------- 拍摄点 ----------
CREATE TABLE IF NOT EXISTS shooting_point (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id      BIGINT NOT NULL,
    name         VARCHAR(64),
    city_name    VARCHAR(64),
    province     VARCHAR(64),
    latitude     DECIMAL(10, 7),
    longitude    DECIMAL(10, 7),
    coord_system VARCHAR(8) DEFAULT 'GCJ02' COMMENT 'GCJ02 高德 / WGS84 国际',
    address      VARCHAR(255),
    is_default   INT DEFAULT 0,
    deleted      INT DEFAULT 0,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------- 天空记录（核心表）----------
CREATE TABLE IF NOT EXISTS sky_record (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id          BIGINT NOT NULL,
    title            VARCHAR(100),
    description      VARCHAR(500),
    image_url        VARCHAR(255) NOT NULL,
    shoot_time       TIMESTAMP NOT NULL COMMENT '拍摄时间（EXIF 或手填）',
    point_id         BIGINT,
    city_name        VARCHAR(64),
    latitude         DECIMAL(10, 7),
    longitude        DECIMAL(10, 7),
    coord_system     VARCHAR(8) DEFAULT 'GCJ02',
    -- 以下气象字段独立成列，便于 SQL 聚合统计
    temperature      DECIMAL(5, 2)  COMMENT '气温 ℃',
    humidity         DECIMAL(5, 2)  COMMENT '相对湿度 %',
    cloud_cover      DECIMAL(5, 2)  COMMENT '总云量 %',
    cloud_low        DECIMAL(5, 2)  COMMENT '低云 %',
    cloud_mid        DECIMAL(5, 2)  COMMENT '中云 %',
    cloud_high       DECIMAL(5, 2)  COMMENT '高云 %',
    wind_speed       DECIMAL(6, 2)  COMMENT '风速 km/h',
    wind_direction   DECIMAL(6, 2)  COMMENT '风向角',
    visibility       DECIMAL(8, 2)  COMMENT '能见度 m',
    precipitation    DECIMAL(5, 2)  COMMENT '降水量 mm',
    sunrise          TIMESTAMP,
    sunset           TIMESTAMP,
    weather_desc     VARCHAR(32)  COMMENT '晴/多云/阴/雨',
    sunset_score     DECIMAL(4, 1) COMMENT '晚霞出片指数 0-100',
    ai_caption       VARCHAR(500) COMMENT 'DeepSeek 生成的描述',
    weather_json     CLOB         COMMENT '原始气象响应快照',
    fetch_status     VARCHAR(16) DEFAULT 'SUCCESS' COMMENT 'SUCCESS / FAIL',
    visibility_scope VARCHAR(16) DEFAULT 'PUBLIC' COMMENT 'PUBLIC / PRIVATE',
    featured         INT DEFAULT 0 COMMENT '是否广场精选',
    like_count       INT DEFAULT 0,
    view_count       INT DEFAULT 0,
    deleted          INT DEFAULT 0,
    created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_record_user_time ON sky_record (user_id, shoot_time);
CREATE INDEX IF NOT EXISTS idx_record_cloud     ON sky_record (cloud_cover);
CREATE INDEX IF NOT EXISTS idx_record_city      ON sky_record (city_name);
CREATE INDEX IF NOT EXISTS idx_record_scope     ON sky_record (visibility_scope, shoot_time);

-- ---------- 标签 ----------
CREATE TABLE IF NOT EXISTS sky_tag (
    id    BIGINT AUTO_INCREMENT PRIMARY KEY,
    name  VARCHAR(32) NOT NULL UNIQUE,
    color VARCHAR(16)
);

CREATE TABLE IF NOT EXISTS record_tag (
    record_id BIGINT NOT NULL,
    tag_id    BIGINT NOT NULL,
    PRIMARY KEY (record_id, tag_id)
);

-- ---------- 点赞 / 收藏 ----------
CREATE TABLE IF NOT EXISTS record_like (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT NOT NULL,
    record_id  BIGINT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_like UNIQUE (user_id, record_id)
);

CREATE TABLE IF NOT EXISTS record_favorite (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT NOT NULL,
    record_id  BIGINT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_fav UNIQUE (user_id, record_id)
);

-- ---------- 知识库 ----------
CREATE TABLE IF NOT EXISTS knowledge_article (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    category   VARCHAR(32),
    title      VARCHAR(200),
    summary    VARCHAR(500),
    content    CLOB,
    cover_url  VARCHAR(255),
    author_id  BIGINT,
    view_count INT DEFAULT 0,
    sort_no    INT DEFAULT 0,
    status     INT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------- 通知（晚霞提醒）----------
CREATE TABLE IF NOT EXISTS notification (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT NOT NULL,
    type       VARCHAR(32) COMMENT 'SUNSET / FORMAT / SYSTEM',
    title      VARCHAR(100),
    content    VARCHAR(500),
    link       VARCHAR(255),
    is_read    INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------- 操作日志 ----------
CREATE TABLE IF NOT EXISTS sys_log (
    id        BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id   BIGINT,
    operation VARCHAR(100),
    method    VARCHAR(200),
    ip        VARCHAR(64),
    params    CLOB,
    cost_ms   INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------- 系统配置 ----------
CREATE TABLE IF NOT EXISTS sys_config (
    config_key   VARCHAR(64) PRIMARY KEY,
    config_value VARCHAR(500),
    remark       VARCHAR(200)
);
