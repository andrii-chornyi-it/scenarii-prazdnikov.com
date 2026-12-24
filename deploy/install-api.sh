#!/usr/bin/env bash
set -Eeuo pipefail
trap 'echo "Stopped at line $LINENO" >&2' ERR
umask 022
base=/opt/scenarii
pw=/root/mysql-credentials/scenarii_app.password
export PATH="$base/node/bin:$PATH"
[[ $EUID = 0 && -x $base/node/bin/node && -s $pw ]]
[[ ${1:-} =~ ^[0-9a-f]{40}$ ]]
if [[ -e $base/current || -e /etc/systemd/system/scenarii.service || -n $(ss -H -ltn 'sport = :8801') ]]; then
  echo 'Existing installation or port 8801 busy. Stopped.'; exit 1
fi
cd "$base"
dir=$(mktemp -d "$base/release.XXXXXXXX")
chmod 755 "$dir"
cd "$dir"
git init -q
git fetch -q --depth=1 https://github.com/andrii-chornyi-it/scenarii-prazdnikov.com.git "$1"
[[ $(git rev-parse FETCH_HEAD) = "$1" ]]
git checkout --detach -q FETCH_HEAD
test -s web/index.html
test -s api/index.js
[[ -z $(find api web -type l -print -quit) ]]
if ! id scenarii-web >/dev/null 2>&1; then
  useradd --system --user-group --home-dir /nonexistent --shell /usr/sbin/nologin scenarii-web
fi
[[ $(id -u scenarii-web) != 0 && $(id -gn scenarii-web) = scenarii-web ]]
install -d -o scenarii-web -g scenarii-web -m 750 /srv/media/scenarii
cd api
install -d -o scenarii-web -g scenarii-web node_modules .npm-cache
runuser -u scenarii-web -- env PATH="$PATH" npm ci --omit=dev --ignore-scripts --no-audit --no-fund --cache="$dir/api/.npm-cache" --loglevel=error
chown -hR root:root node_modules
cd ..
mysql scenarii_db <<'SQL'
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
SQL
ln -sT "$dir" "$base/current"
cat >/etc/systemd/system/scenarii.service <<'UNIT'
[Unit]
Description=Scenarii API
After=mysql.service network.target
Wants=mysql.service

[Service]
User=scenarii-web
Group=scenarii-web
WorkingDirectory=/opt/scenarii/current/api
ExecStart=/opt/scenarii/node/bin/node index.js
Environment=NODE_ENV=production
LoadCredential=mysql:/root/mysql-credentials/scenarii_app.password
Environment=MYSQL_PASSWORD_FILE=%d/mysql
EnvironmentFile=-/etc/scenarii.env
Restart=on-failure
RestartSec=5
NoNewPrivileges=yes
PrivateTmp=yes
ProtectHome=yes
ProtectSystem=strict
ReadWritePaths=/srv/media/scenarii
UMask=0027

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now scenarii.service
curl --retry 10 --retry-connrefused --retry-delay 1 -fsS http://127.0.0.1:8801/api/health
echo
echo 'SCENARII API READY'
