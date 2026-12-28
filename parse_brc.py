"""Parser for Car Scanner ELM OBD2 recordings (.brc, 'CARSCANNERRECORD' v2).
Layout (little-endian, .NET BinaryWriter strings):
  header: str 'CARSCANNERRECORD', int32 version, 1 byte, str car name, str connection profile, str adapter, int64 .NET ticks
  PID def:  int32 0x00D56190, int32 pid, str name, str short, int32 unit
  sample:   int32 0x01274350, double t_seconds, int32 pid, double value
"""
import struct, sys, csv, datetime, collections

DEF, SMP = 0x00D56190, 0x01274350

def rstr(b, p):
    n = s = 0
    while True:
        c = b[p]; p += 1
        n |= (c & 0x7F) << s; s += 7
        if c < 0x80: break
    return b[p:p+n].decode('utf-8', 'replace'), p + n

def parse(path):
    b = open(path, 'rb').read()
    p = 0
    magic, p = rstr(b, p)
    ver, = struct.unpack_from('<i', b, p); p += 4
    p += 1  # unknown byte
    hdr = {'magic': magic, 'version': ver}
    hdr['car'], p = rstr(b, p)  # the car's name in Car Scanner ('My car' by default)
    hdr['profile'], p = rstr(b, p)  # the connection profile, e.g. 'Toyota OBD-II / EOBD ~2006-2009 CAN + extra sensors'
    hdr['adapter'], p = rstr(b, p)
    ticks, = struct.unpack_from('<q', b, p); p += 8
    hdr['start'] = datetime.datetime(1, 1, 1) + datetime.timedelta(microseconds=(ticks & 0x3FFFFFFFFFFFFFFF) // 10)
    pids, samples, skipped = {}, [], 0
    while p + 4 <= len(b):
        tag, = struct.unpack_from('<I', b, p)
        if tag == DEF:
            pid, = struct.unpack_from('<i', b, p + 4)
            name, q = rstr(b, p + 8)
            short, q = rstr(b, q)
            unit, = struct.unpack_from('<i', b, q)
            pids[pid] = (name, short, unit)
            p = q + 4
        elif tag == SMP and p + 24 <= len(b):
            t, pid, v = struct.unpack_from('<did', b, p + 4)
            samples.append((t, pid, v)); p += 24
        else:
            p += 1; skipped += 1
    return hdr, pids, samples, skipped

if __name__ == '__main__':
    hdr, pids, samples, skipped = parse(sys.argv[1])
    print(hdr); print('pids', len(pids), 'samples', len(samples), 'skipped bytes', skipped)
    cnt = collections.Counter(s[1] for s in samples)
    for pid, (n, sh, u) in sorted(pids.items()):
        vs = [v for t, q, v in samples if q == pid and v == v and abs(v) < 1e300]
        if vs:
            print(f'{pid:5d} u{u:<3d} {n[:55]:55s} n={cnt[pid]:6d} min={min(vs):.3f} max={max(vs):.3f} avg={sum(vs)/len(vs):.3f}')
        else:
            print(f'{pid:5d} u{u:<3d} {n[:55]:55s} n={cnt[pid]:6d} (no finite values)')
    if len(sys.argv) > 2:
        with open(sys.argv[2], 'w', newline='', encoding='utf-8') as f:
            w = csv.writer(f); w.writerow(['time_s', 'clock', 'pid', 'name', 'value'])
            for t, pid, v in samples:
                w.writerow([f'{t:.3f}', (hdr['start'] + datetime.timedelta(seconds=t)).strftime('%H:%M:%S'), pid, pids.get(pid, ('?',))[0], v])
