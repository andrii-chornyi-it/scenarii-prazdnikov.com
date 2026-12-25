from credits import extract,packet,stamp
from PIL import Image,ImageOps
from pathlib import Path
import os,json,sys,re,tempfile

def save(path,data):
    with tempfile.NamedTemporaryFile(mode='w',dir=path.parent,delete=False) as tmp:
        json.dump(data,tmp,ensure_ascii=True)
    os.replace(tmp.name,path)

def prepare(src,web):
    dest=src.with_suffix('.json')
    if dest.exists():return
    m=extract(src)
    full=web.with_name(web.stem+'-full.webp')
    with Image.open(src,formats=['JPEG','PNG']) as im:
        if max(im.size)<=16383 and im.width*im.height<=100000000:
            with ImageOps.exif_transpose(im) as out:
                out.info.clear()
                tmp=src.with_suffix('.full.tmp')
                try:
                    out.save(tmp,'WEBP',quality=90,method=3,xmp=packet(m))
                    tmp.replace(full)
                finally:tmp.unlink(missing_ok=True)
    stamp(web,m)
    save(dest,{'embedded':m,'artist':m['artist'] if m['agency'] else '', 'stock':m['stock'],'alt':'','full':full.exists(),'agency':m['agency']})

if __name__=='__main__':
    os.umask(0o077)
    root=Path(sys.argv[1])
    if len(sys.argv)==2:
        for src in (root/'originals').glob('*'):
            if src.is_symlink() or src.suffix not in ('.jpg','.png') or not re.fullmatch('[a-f0-9-]{36}',src.stem):continue
            web=root/'pictures'/(src.stem+'.webp')
            if web.is_file() and not web.is_symlink():prepare(src,web)
    else:
        web=root/'pictures'/sys.argv[2]
        dest=root/'originals'/web.with_suffix('.json').name
        m=json.loads(dest.read_text())
        m.update(json.loads(sys.argv[3]))
        fields={**m['embedded'],**m}
        stamp(web,fields)
        if m['full']:stamp(web.with_name(web.stem+'-full.webp'),fields)
        save(dest,m)
