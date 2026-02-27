CREATE TABLE IF NOT EXISTS cocktails (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(255) NULL,
  image_path VARCHAR(255) NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ingredients (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  default_pump_id INT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pumps (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(50) NOT NULL,
  gpio_pin INT NULL,
  controller_channel VARCHAR(50) NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS cocktail_steps (
  id INT PRIMARY KEY AUTO_INCREMENT,
  cocktail_id INT NOT NULL,
  step_index INT NOT NULL,
  ingredient_id INT NOT NULL,
  pump_id INT NOT NULL,
  amount_ml INT NOT NULL,
  duration_ms INT NULL,
  note VARCHAR(255) NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_cocktail_steps (cocktail_id, step_index),
  CONSTRAINT fk_cocktail_steps_cocktail FOREIGN KEY (cocktail_id) REFERENCES cocktails(id),
  CONSTRAINT fk_cocktail_steps_ingredient FOREIGN KEY (ingredient_id) REFERENCES ingredients(id),
  CONSTRAINT fk_cocktail_steps_pump FOREIGN KEY (pump_id) REFERENCES pumps(id)
);

CREATE TABLE IF NOT EXISTS jobs (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  cocktail_id INT NOT NULL,
  status ENUM('queued','running','done','error','canceled') NOT NULL DEFAULT 'queued',
  progress INT NOT NULL DEFAULT 0,
  message VARCHAR(255) NULL,
  started_at DATETIME NULL,
  finished_at DATETIME NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_jobs_cocktail FOREIGN KEY (cocktail_id) REFERENCES cocktails(id)
);
