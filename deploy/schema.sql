CREATE TABLE IF NOT EXISTS users (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(45) NOT NULL UNIQUE,
  email VARCHAR(255) NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  img VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS posts (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  `desc` MEDIUMTEXT NOT NULL,
  img VARCHAR(255) NULL,
  cat VARCHAR(64) NOT NULL,
  date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  uid INT NOT NULL,
  INDEX by_category (cat, date),
  CONSTRAINT post_author FOREIGN KEY (uid) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET @migration = IF(EXISTS(
  SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
    AND table_name='posts' AND column_name='publication'
), 'SELECT 1', 'ALTER TABLE posts ADD COLUMN publication ENUM(''full'',''excerpt'') NOT NULL DEFAULT ''full''');
PREPARE stmt FROM @migration;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
