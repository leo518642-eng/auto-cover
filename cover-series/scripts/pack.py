"""Bundle verified cover files from a delivery directory. Uses the standard library."""
import json
import struct
import sys
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

if len(sys.argv)!=3:
    raise SystemExit("python3 pack.py delivery output.zip")
root = Path(sys.argv[1]).resolve()
index = root/'sizes.json'
files = [index]
for item in json.loads(index.read_text(encoding='utf8')):
    size = item['width'],item['height']
    for name in item['files']:
        p = (root/name).resolve()
        if p.parent!=root or not p.is_file():
            raise ValueError(name)
        with p.open('rb') as fp:
            data=fp.read(32)
        if p.suffix=='.png' and data[:8]==b'\x89PNG\r\n\x1a\n':
            actual=struct.unpack('>II',data[16:24])
        elif p.suffix=='.psd' and data[:4]==b'8BPS':
            actual=struct.unpack('>II',data[14:22])[::-1]
        else:
            raise ValueError('Unexpected file '+p.name)
        if size!=actual:
            raise ValueError('Dimensions '+p.name)
        files.append(p)
for p in (root/'README.txt',*(root/'fonts').glob('*')):
    if p.is_file() and p.resolve().is_relative_to(root) and p.suffix.lower() in ('.ttf','.otf','.txt','.md'):
        files.append(p)
with ZipFile(sys.argv[2], 'x', compression=ZIP_DEFLATED, compresslevel=5) as z:
    for p in files:
        z.write(p,p.relative_to(root))
with ZipFile(sys.argv[2]) as z:
    if z.testzip():
        raise ValueError("ZIP failed CRC")
    print('OK',z.namelist())
