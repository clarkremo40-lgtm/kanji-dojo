import sys, zipfile, struct
src, dst = sys.argv[1], sys.argv[2]
zin = zipfile.ZipFile(src)
with open(dst, 'wb') as f:
    zout = zipfile.ZipFile(f, 'w')
    for zi in zin.infolist():
        data = zin.read(zi.filename)
        ni = zipfile.ZipInfo(zi.filename, zi.date_time)
        stored = zi.filename == 'resources.arsc' or zi.filename.endswith('.so') or zi.compress_type == 0
        ni.compress_type = zipfile.ZIP_STORED if stored else zipfile.ZIP_DEFLATED
        ni.external_attr = zi.external_attr
        if stored:
            off = f.tell() + 30 + len(zi.filename.encode())
            pad = (-off) % 4
            ni.extra = b'\x00' * pad if pad else b''
        zout.writestr(ni, data)
    zout.close()
