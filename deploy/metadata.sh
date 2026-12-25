#!/usr/bin/env bash
set -Eeuo pipefail
umask 022
base=/opt/scenarii
host=scenarii-prazdnikov.com
old=$(readlink -f "$base/current")
cfg=$(readlink -f "/etc/nginx/sites-enabled/$host")
[[ $EUID = 0 && ${1:-} =~ ^[0-9a-f]{40}$ && -L $base/current ]]
case "$(cat "$old/SOURCE")" in
  0df885ef32e70d70d99ef682475db47fe8712e84) echo 'Scenarii already updated'; exit 0 ;;
  0f2ebc9c1ac4fa72a0c2f745d593242c1c67fb2e|898a8464d22a4d746a709abdb30119f49bd60917|e8a4753b18a87c05f203156bb8194e78980ac429) ;;
  *) echo "Check Scenarii version $(cat "$old/SOURCE")"; exit 1 ;;
esac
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
[[ $(cat SOURCE) = 0df885ef32e70d70d99ef682475db47fe8712e84 ]]
[[ -z $(find api web -type l -print -quit) ]]
cmp "$old/api/package-lock.json" api/package-lock.json
cp -a "$old/api/node_modules" api/
"$base/node/bin/node" --check api/index.js
test -s web/index.html
backup=$(mktemp -d /root/scenarii-credits.XXXXXXXX)
install -m640 -g scenarii-web /etc/stock-photos/registry.json api/licenses.json
media=/srv/media/scenarii
if [[ -d "$media/pictures" ]]; then cp -a "$media/pictures" "$backup/"; fi
runuser -u scenarii-web -- /usr/bin/python3 -Es api/rights.py "$media"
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
    systemctl restart scenarii
    exit 1
}
trap rollback ERR INT TERM HUP
switch "$dir"
systemctl restart scenarii
sleep 2
check() {
    curl --noproxy '*' -fsS --max-time 10 --resolve "$host:443:127.0.0.1" "https://$host$1"
}
check /api/health | grep -q '"ok":true'
check /write | cmp - web/index.html
check /login | cmp - web/index.html
curl -fsS http://127.0.0.1:8801/sitemap.xml >"$backup/map.xml"
curl -fsS http://127.0.0.1:8801/api/posts >"$backup/posts.json"
grep -q 'noindex' web/index.html
trap - ERR INT TERM HUP
echo 'SCENARII CREDITS OK'
