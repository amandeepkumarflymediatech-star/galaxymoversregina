-- Galaxy Movers Regina MySQL 8.0 Schema

CREATE TABLE IF NOT EXISTS site_pages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  route VARCHAR(512) NOT NULL,
  slug VARCHAR(255) NOT NULL,
  page_type VARCHAR(64) NOT NULL,
  title VARCHAR(512) NULL,
  meta_description TEXT NULL,
  canonical VARCHAR(512) NULL,
  robots VARCHAR(128) NULL,
  metadata_json JSON NOT NULL,
  json_ld_json JSON NOT NULL,
  stylesheets_json JSON NOT NULL,
  inline_styles_json JSON NOT NULL,
  content_html LONGTEXT NOT NULL,
  markdown LONGTEXT NULL,
  sitemap_lastmod VARCHAR(32) NULL,
  sitemap_changefreq VARCHAR(32) NULL,
  sitemap_priority DECIMAL(3,2) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_site_pages_route (route),
  UNIQUE KEY uq_site_pages_slug (slug),
  KEY idx_site_pages_type (page_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_globals (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  config_key VARCHAR(128) NOT NULL,
  config_json JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_site_globals_key (config_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_redirects (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  source_path VARCHAR(512) NOT NULL,
  destination_path VARCHAR(512) NOT NULL,
  permanent TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_site_redirects_source (source_path)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lead_submissions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  form_type ENUM('quote', 'contact') NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NULL,
  phone VARCHAR(64) NULL,
  subject VARCHAR(255) NULL,
  service_name VARCHAR(255) NULL,
  move_type VARCHAR(128) NULL,
  pickup_address VARCHAR(512) NULL,
  dropoff_address VARCHAR(512) NULL,
  moving_date VARCHAR(64) NULL,
  comments TEXT NULL,
  payload_json JSON NOT NULL,
  email_sent TINYINT(1) NOT NULL DEFAULT 0,
  email_status VARCHAR(255) NULL,
  ip_address VARCHAR(64) NULL,
  user_agent VARCHAR(512) NULL,
  status ENUM('new', 'contacted', 'booked', 'archived') NOT NULL DEFAULT 'new',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_lead_submissions_type_created (form_type, created_at),
  KEY idx_lead_submissions_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS blog_views (
  slug VARCHAR(255) NOT NULL,
  view_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
  last_viewed_at TIMESTAMP NULL DEFAULT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
