import os, re, json, getpass, tempfile, time, subprocess, shutil, signal, sys
from pathlib import Path

domain='scenarii-prazdnikov.com'
base=Path('/opt/scenarii/current')
web=base/'web'
def run(*args, **kw):
    return subprocess.run(args,check=True,**kw)
def get(url,*args):
    return subprocess.check_output(['curl','--noproxy','*','--max-time','8','-fsS',*args,url])
def patch(old):
    root='root /var/www/'+domain+';'
    route=r'location\s+/\s*\{\s*try_files\s+\$uri\s+\$uri/\s+=404;\s*\}'
    if old.count(root)!=1 or len(re.findall(route,old))!=1 or 'proxy_pass' in old:
        raise ValueError('Unexpected nginx configuration. Nothing changed.')
    return re.sub(route,'''location / {
        try_files $uri $uri/ /index.html;
        add_header Cache-Control "no-cache" always;
    }
    location ^~ /static/ { try_files $uri =404; }
    location ~ ^/(api|pictures|avatars)/ {
        client_max_body_size 6m;
        proxy_pass http://127.0.0.1:8801;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $remote_addr;
    }''',old.replace(root,'root '+str(web)+';'))

def owner():
    result=subprocess.check_output(['mysql','-N','scenarii_db','-e','SELECT id, username FROM users LIMIT 2']).strip()
    if result==b'1\teditor':
        print('Existing editor kept')
        return
    if result or not sys.stdin.isatty():
        sys.exit('Check users or terminal. Stopped.')
    pwd=getpass.getpass('New editor password (14-72 printable ASCII characters): ')
    if not re.fullmatch('[!-~]{14,72}',pwd) or pwd!=getpass.getpass('Repeat password: '):
        sys.exit('Invalid password or mismatch. Run again.')
    run('/opt/scenarii/node/bin/node','owner.js',cwd=base/'api',input=pwd.encode(),
        user='scenarii-web',group='scenarii-web',extra_groups=[],
        env={'MYSQL_PASSWORD':Path('/root/mysql-credentials/scenarii_app.password').read_text().strip()})

def verify(index,assets):
    for name in (domain,'www.'+domain):
        def read(path):
            return get('https://'+name+path,'--resolve',name+':443:127.0.0.1')
        for path in ['/','/login','/write']:
            if read(path)!=index: raise ValueError(name+path)
        for path in assets:
            if read(path)!=(web/path[1:]).read_bytes(): raise ValueError(path)
        if json.loads(read('/api/health')).get('ok')!=True or not isinstance(json.loads(read('/api/posts')),list):
            raise ValueError('API unavailable')
        print(name,'HTTPS + React + API OK')

def main():
    if os.getuid()!=0 or (base/'SOURCE').read_text().strip()!='65de3e588e9dc5fa9643a14210c1fd28423a7780':
        sys.exit('Check installed release and permissions')
    cfg=(Path('/etc/nginx/sites-enabled')/domain).resolve(strict=True)
    if cfg.name!=domain: sys.exit('Check site symlink')
    old=cfg.read_text()
    index=(web/'index.html').read_bytes()
    assets=re.findall(r'(?:src|href)="(/static/[^"]+)"',index.decode())
    if not assets or b'noindex' not in index or not json.loads(get('http://127.0.0.1:8801/api/health')).get('ok'):
        sys.exit('Preflight failed')
    run('nginx','-t')
    already='root '+str(web)+';' in old
    if not already: new=patch(old)
    owner()
    if already:
        verify(index,assets)
        return
    backup=Path(tempfile.mkdtemp(prefix='scenarii-nginx-',dir='/root'))/domain
    shutil.copy2(cfg,backup)
    print('Backup',backup,flush=True)
    for sig in (signal.SIGHUP,signal.SIGTERM):
        signal.signal(sig,lambda *_:sys.exit(1))
    with tempfile.TemporaryDirectory(dir=cfg.parent) as tmp:
        staged=Path(tmp)/'new'
        staged.write_text(new)
        shutil.copymode(cfg,staged)
        if cfg.read_text()!=old: sys.exit('Config changed. Stopped.')
        try:
            staged.replace(cfg)
            run('nginx','-t')
            run('systemctl','reload','nginx')
            time.sleep(2)
            verify(index,assets)
        except BaseException:
            shutil.copy2(backup,staged)
            staged.replace(cfg)
            run('nginx','-t')
            run('systemctl','reload','nginx')
            print('RESTORED PREVIOUS NGINX CONFIG. Editor kept.')
            raise
if __name__=='__main__':
    main()
    print('SCENARII LIVE')
