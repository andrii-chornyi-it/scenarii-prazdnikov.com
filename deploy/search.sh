#!/usr/bin/env bash
set -Eeuo pipefail
umask 022
base=/opt/scenarii
host=scenarii-prazdnikov.com
old=$(readlink -f "$base/current")
cfg=$(readlink -f "/etc/nginx/sites-enabled/$host")
[[ $EUID = 0 && ${1:-} =~ ^[0-9a-f]{40}$ && -L $base/current ]]
[[ $(cat "$old/SOURCE") = 0f2ebc9c1ac4fa72a0c2f745d593242c1c67fb2e ]] || { echo "Unexpected release, stopped"; exit 1; }
[[ $(grep -c 'client_max_body_size 52m;' "$cfg") = 1 ]]
grep -q 'root /opt/scenarii/current/web;' "$cfg"
systemctl is-active --quiet scenarii
dir=$(mktemp -d "$base/release.XXXXXXXX")
chmod 755 "$dir"
cd "$dir"
git init -q
git fetch -q --depth=1 https://github.com/andrii-chornyi-it/scenarii-prazdnikov.com.git "$1"
[[ $(git rev-parse FETCH_HEAD) = "$1" ]]
git checkout --detach -q FETCH_HEAD
[[ $(cat SOURCE) = e8a4753b18a87c05f203156bb8194e78980ac429 ]]
[[ -z $(find api web -type l -print -quit) ]]
cmp "$old/api/package-lock.json" api/package-lock.json
cp -a "$old/api/node_modules" api/
"$base/node/bin/node" --check api/index.js
test -s web/index.html
backup=$(mktemp -d /root/scenarii-search.XXXXXXXX)
cp -p "$cfg" "$backup/nginx"
echo "$old" > "$backup/previous"
echo "Backup $backup"
switch() {
    ln -sT "$1" "$base/.switch-$$"
    mv -Tf "$base/.switch-$$" "$base/current"
}
rollback() {
    trap - ERR INT TERM HUP
    set +e
    echo "Activation failed. Restoring previous version"
    switch "$old"
    cp -p "$backup/nginx" "$cfg"
    nginx -t && systemctl reload nginx
    systemctl restart scenarii
    exit 1
}
trap rollback ERR INT TERM HUP
python3 - "$cfg" <<'PYTHON'
import sys
from pathlib import Path
cfg=Path(sys.argv[1])
s=cfg.read_text()
marker='location ~ ^/(api|pictures|avatars)/ {'
if s.count(marker)!=1: raise ValueError('Check nginx locations')
cfg.write_text(s.replace(marker,'''location = / {
        proxy_pass http://127.0.0.1:8801;
        proxy_set_header Host $host;
    }
    location ~ ^/(post/|sitemap[.]xml$|robots[.]txt$) {
        proxy_pass http://127.0.0.1:8801;
        proxy_set_header Host $host;
    }
    '''+marker))
PYTHON
nginx -t
switch "$dir"
systemctl restart scenarii
systemctl reload nginx
sleep 2
check() {
    curl --noproxy '*' -fsS --max-time 10 --resolve "$host:443:127.0.0.1" "https://$host$1"
}
check /api/health | grep -q '"ok":true'
check /write | cmp - web/index.html
check /login | cmp - web/index.html
check / | python3 -c 'import sys; s=sys.stdin.read(); assert "noindex" not in s and "canonical" in s and "/post/" in s'
check /robots.txt | grep -q 'Sitemap: https://scenarii-prazdnikov.com/sitemap.xml'
check /sitemap.xml > "$backup/map.xml"
first=$(python3 - "$backup/map.xml" <<'PYTHON'
from xml.etree import ElementTree as ET
from urllib.parse import urlparse
import sys
paths=[urlparse(v.text).path for v in ET.parse(sys.argv[1]).iterfind('.//{*}loc')]
assert '/' in paths
print(next(p for p in paths if p.startswith('/post/')))
PYTHON
)
check "$first" | python3 -c 'import sys; s=sys.stdin.read(); assert "name=\"robots\" content=\"noindex" not in s and "<article>" in s and "canonical" in s'
grep -q 'noindex' web/index.html
trap - ERR INT TERM HUP
echo 'SCENARII INDEXING READY'
echo "https://$host$first"
echo "https://$host/sitemap.xml"
