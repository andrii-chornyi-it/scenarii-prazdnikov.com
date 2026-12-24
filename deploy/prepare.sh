#!/usr/bin/env bash
set -Eeuo pipefail
trap 'echo "Stopped at line $LINENO" >&2' ERR
[[ $EUID == 0 && $(uname -m) == x86_64 ]]
pw=/root/mysql-credentials/scenarii_app.password
if [[ ! -s $pw ]]; then echo "Missing $pw"; exit 1; fi
umask 077
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
cd "$work"
printf '[client]\nuser=scenarii_app\npassword=%s\n' "$(cat "$pw")" > client.cnf
db=(mysql --defaults-extra-file="$work/client.cnf" -h127.0.0.1 -N scenarii_db)
"${db[@]}" -e 'SELECT DATABASE()'
mysql -N scenarii_db -e 'SHOW TABLES' > tables
if grep -Ev '^(users|posts)$' tables; then echo 'Unexpected tables, stopped'; exit 1; fi
base=https://nodejs.org/dist/latest-v22.x
curl --retry 3 -fsSLo sums "$base/SHASUMS256.txt"
grep -E '^[0-9a-f]{64}  node-v22\.[0-9]+\.[0-9]+-linux-x64\.tar\.gz$' sums > selected
[[ $(wc -l < selected) == 1 ]]
file=$(awk '{print $2}' selected)
curl --retry 3 -fsSLO "https://nodejs.org/dist/$(cut -d- -f2 <<<"$file")/$file"
sha256sum -c selected
umask 022
dest=/opt/scenarii
install -d -m755 "$dest"
runtime="$dest/${file%.tar.gz}"
if [[ ! -x $runtime/bin/node ]]; then
  tar --no-same-owner -xzf "$file" -C "$dest"
fi
export PATH="$runtime/bin:$PATH"
node -v
npm -v
ln -sfnT "$runtime" "$dest/node"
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
SQL
"${db[@]}" -e 'SELECT p.id,u.username FROM posts p JOIN users u ON p.uid=u.id LIMIT 0; SHOW TABLES'
echo 'SCENARII PREPARED'
