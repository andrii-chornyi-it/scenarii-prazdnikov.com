import os, sys, warnings
from pathlib import Path
from PIL import Image, ImageOps

def process(src, dst, limit):
    Image.MAX_IMAGE_PIXELS = 100_000_000
    warnings.simplefilter("error",Image.DecompressionBombWarning)
    try:
        with Image.open(src, formats=['JPEG','PNG']) as im:
            if max(im.size)>30000 or getattr(im,'is_animated',False):
                return 2
            fmt = im.format
            im.thumbnail((limit,limit),Image.Resampling.LANCZOS)
            im = ImageOps.exif_transpose(im)
            out = im.convert('RGBA' if 'A' in im.getbands() or 'transparency' in im.info else 'RGB')
            out.info.clear()
    except (OSError,ValueError,SyntaxError,Image.DecompressionBombWarning,Image.DecompressionBombError):
        return 2
    private = src.with_suffix('.jpg' if fmt=='JPEG' else '.png')
    temp = src.with_suffix('.webp')
    try:
        out.save(temp,'WEBP',quality=84,method=4)
        src.replace(private)
        temp.replace(dst)
        if limit==1920:
            from rights import prepare
            prepare(private,dst)
    except Exception:
        dst.unlink(missing_ok=True)
        private.unlink(missing_ok=True)
        raise
    finally:
        temp.unlink(missing_ok=True)
    return 0

if __name__=='__main__':
    os.umask(0o077)
    sys.exit(process(Path(sys.argv[1]),Path(sys.argv[2]),int(sys.argv[3])))
