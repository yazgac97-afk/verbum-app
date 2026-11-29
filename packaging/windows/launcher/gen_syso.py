#!/usr/bin/env python3
"""Writes rsrc_windows_amd64.syso: a COFF object with a .rsrc section (application icon from an .ico
file + an asInvoker manifest). Go's linker merges *.syso files into the exe. No third-party tools.
Usage: python3 gen_syso.py verbum.ico rsrc_windows_amd64.syso"""
import struct, sys

RT_ICON, RT_GROUP_ICON, RT_MANIFEST = 3, 14, 24
LANG = 0x0409
MANIFEST = b'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
  <assemblyIdentity type="win32" name="Verbum.Launcher" version="1.0.0.0"/>
  <trustInfo xmlns="urn:schemas-microsoft-com:asm.v3"><security><requestedPrivileges>
    <requestedExecutionLevel level="asInvoker" uiAccess="false"/>
  </requestedPrivileges></security></trustInfo>
</assembly>
'''

def read_ico(path):
    d = open(path, 'rb').read()
    res, typ, n = struct.unpack_from('<HHH', d, 0)
    assert res == 0 and typ == 1 and n > 0, 'not an .ico file'
    out = []
    for i in range(n):
        w, h, cc, r, planes, bits, size, off = struct.unpack_from('<BBBBHHII', d, 6 + 16 * i)
        out.append(((w, h, cc, r, planes, bits), d[off:off + size]))
    return out

def build(ico_path):
    icons = read_ico(ico_path)
    grp = struct.pack('<HHH', 0, 1, len(icons)) + b''.join(
        struct.pack('<BBBBHHIH', w, h, cc, r, planes, bits, len(data), i + 1) for i, ((w, h, cc, r, planes, bits), data) in enumerate(icons))
    # tree: {type: {id: data}}  (ids and types sorted ascending, as Windows requires)
    tree = {RT_ICON: {i + 1: data for i, (_, data) in enumerate(icons)}, RT_GROUP_ICON: {1: grp}, RT_MANIFEST: {1: MANIFEST}}
    types = sorted(tree)
    dir_size = lambda n: 16 + 8 * n
    # layout: root dir, type dirs, name dirs, language dirs, data entries, then data
    off = dir_size(len(types))
    type_off, name_off, lang_off = {}, {}, {}
    for t in types: type_off[t] = off; off += dir_size(len(tree[t]))
    for t in types:
        for i in sorted(tree[t]): name_off[(t, i)] = off; off += dir_size(1)
    entry_off = {}
    for t in types:
        for i in sorted(tree[t]): entry_off[(t, i)] = off; off += 16
    data_off = {}
    for t in types:
        for i in sorted(tree[t]):
            off = (off + 7) & ~7; data_off[(t, i)] = off; off += len(tree[t][i])
    buf = bytearray(off); relocs = []
    def put_dir(at, entries):
        struct.pack_into('<IIHHHH', buf, at, 0, 0, 0, 0, 0, len(entries))
        for k, (ident, target, is_dir) in enumerate(entries):
            struct.pack_into('<II', buf, at + 16 + 8 * k, ident, target | (0x80000000 if is_dir else 0))
    put_dir(0, [(t, type_off[t], True) for t in types])
    for t in types:
        put_dir(type_off[t], [(i, name_off[(t, i)], True) for i in sorted(tree[t])])
        for i in sorted(tree[t]):
            put_dir(name_off[(t, i)], [(LANG, entry_off[(t, i)], False)])
            e = entry_off[(t, i)]
            struct.pack_into('<IIII', buf, e, data_off[(t, i)], len(tree[t][i]), 0, 0)  # RVA fixed by relocation
            relocs.append(e)
            buf[data_off[(t, i)]:data_off[(t, i)] + len(tree[t][i])] = tree[t][i]
    return bytes(buf), relocs

def coff(raw, relocs):
    hdr, sec = 20, 40
    raw_ptr = hdr + sec
    rel_ptr = raw_ptr + len(raw)
    sym_ptr = rel_ptr + 10 * len(relocs)
    out = struct.pack('<HHIIIHH', 0x8664, 1, 0, sym_ptr, 1, 0, 0)
    out += struct.pack('<8sIIIIIIHHI', b'.rsrc', 0, 0, len(raw), raw_ptr, rel_ptr, 0, len(relocs), 0, 0x40000040)
    out += raw
    out += b''.join(struct.pack('<IIH', r, 0, 3) for r in relocs)  # IMAGE_REL_AMD64_ADDR32NB against symbol 0
    out += struct.pack('<8sIhHBB', b'.rsrc', 0, 1, 0, 3, 0)          # section symbol, IMAGE_SYM_CLASS_STATIC
    out += struct.pack('<I', 4)                                      # empty string table
    return out

if __name__ == '__main__':
    raw, relocs = build(sys.argv[1])
    open(sys.argv[2], 'wb').write(coff(raw, relocs))
    print('wrote', sys.argv[2], len(raw), 'bytes of resources,', len(relocs), 'entries')
