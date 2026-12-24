#!/usr/bin/env bash
set -Eeuo pipefail
umask 022
base=/opt/scenarii
host=scenarii-prazdnikov.com
old=$(readlink -f "$base/current")
cfg=$(readlink -f "/etc/nginx/sites-enabled/$host")
[[ $EUID = 0 && ${1:-} =~ ^[0-9a-f]{40}$ && -L $base/current ]]
[[ $(cat "$old/SOURCE") = 65de3e588e9dc5fa9643a14210c1fd28423a7780 ]] || { echo "Unexpected release, stopped"; exit 1; }
[[ $(grep -c 'client_max_body_size 6m;' "$cfg") = 1 ]]
grep -q 'root /opt/scenarii/current/web;' "$cfg"
systemctl is-active --quiet scenarii
if ! /usr/bin/python3 -c 'from PIL import features; assert features.check("webp")' 2>/dev/null; then
    apt-get update -qq
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends python3-pil
fi
/usr/bin/python3 -c 'from PIL import features; assert features.check("webp")'
dir=$(mktemp -d "$base/release.XXXXXXXX")
chmod 755 "$dir"
cd "$dir"
git init -q
git fetch -q --depth=1 https://github.com/andrii-chornyi-it/scenarii-prazdnikov.com.git "$1"
[[ $(git rev-parse FETCH_HEAD) = "$1" ]]
git checkout --detach -q FETCH_HEAD
[[ $(cat SOURCE) = 0f2ebc9c1ac4fa72a0c2f745d593242c1c67fb2e ]]
[[ -z $(find api web -type l -print -quit) ]]
cmp "$old/api/package-lock.json" api/package-lock.json
cp -a "$old/api/node_modules" api/
"$base/node/bin/node" --check api/index.js
test -s web/index.html
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
chown scenarii-web:scenarii-web "$tmp"
runuser -u scenarii-web -- /usr/bin/python3 -c 'from PIL import Image; import sys; Image.new("RGB",(2400,600)).save(sys.argv[1],"JPEG")' "$tmp/check.part"
runuser -u scenarii-web -- /usr/bin/python3 api/photo.py "$tmp/check.part" "$tmp/public.webp" 1920
test -s "$tmp/check.jpg"
test -s "$tmp/public.webp"
echo "WEBP OK"
backup=$(mktemp -d /root/scenarii-photo.XXXXXXXX)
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
sed -i 's/client_max_body_size 6m;/client_max_body_size 52m;/' "$cfg"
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
test "$(curl --noproxy '*' -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:8801/originals/check.jpg)" = 404
trap - ERR INT TERM HUP
echo 'SCENARII PHOTOS READY'
