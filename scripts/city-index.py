"""Build the private city index from verified ip2region v3 XDB files (no visitor data)."""
import gzip
import hashlib
import json
from pathlib import Path
import struct
import sys

REVISION = 'cbedc5162f6f6731ce94ce9b11af3205f5ccbe0d'
DIGESTS = {
    4: 'b2a4513fb7f0a2fb4c7e17f47cb6628f5c7bf9a701678ebd49d09636ec861996',
    6: 'ff19d609aed160428dc1070af2a9bcd1ddefbb2e74704086f6da701e4ef586f4',
}
EMPTY = ('', '', '')


def location(text):
    country, region, city, _, _ = ('' if s in ('0', '-') else s.strip() for s in text.split('|'))
    if country == '中国':
        if region in ('北京市', '上海市', '天津市', '重庆市', '香港特别行政区', '澳门特别行政区'):
            region, city = '', region.removesuffix('特别行政区')
        if city.endswith(('区', '县', '镇', '街道')) and not city.endswith('地区'):
            return EMPTY
    return (country, region, city) if country and city else EMPTY


def boundaries(path, version, cities):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != DIGESTS[version]:
        raise ValueError(f'Unexpected checksum for {path.name} at {REVISION}')
    header, _, _, start, last, family, pointer = struct.unpack_from('<HHIIIHH', data)
    width = 4 if version == 4 else 16
    step, order = 2 * width + 6, 'little' if version == 4 else 'big'
    if (header, family, pointer) != (3, version, 4) or last + step != len(data):
        raise ValueError('Unsupported XDB index')
    out = bytearray()
    last_code = None
    cursor = 0

    def append(ip, code):
        nonlocal last_code
        if code != last_code:
            out.extend(ip.to_bytes(width, 'big'))
            out.extend(code.to_bytes(2, 'big'))
            last_code = code

    for at in range(start, last + 1, step):
        first = int.from_bytes(data[at:at+width], order)
        end = int.from_bytes(data[at+width:at+2*width], order)
        if first < cursor or first > end:
            raise ValueError('Unsorted XDB segment')
        if first > cursor:
            append(cursor, 0)
        size, offset = struct.unpack_from('<HI', data, at + 2 * width)
        label = location(data[offset:offset+size].decode())
        append(first, cities.setdefault(label, len(cities)))
        cursor = end + 1
    if cursor < 1 << (width * 8):
        append(cursor, 0)
    return out


if __name__ == '__main__':
    source = Path(sys.argv[1])
    target = Path(__file__).resolve().parents[1] / 'vendor/ip2region/cities.bin.gz'
    cities = {EMPTY: 0}
    v4, v6 = (boundaries(source / f'ip2region_v{v}.xdb', v, cities) for v in (4, 6))
    # Network-order boundaries + uint16 dictionary index. Zero covers gaps and unknowns.
    body = struct.pack('>4sII', b'CITY', len(v4), len(v6)) + v4 + v6
    body += json.dumps(list(cities), ensure_ascii=False, separators=(',', ':')).encode()
    content = gzip.compress(body, compresslevel=7, mtime=0)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(content)
    print(len(cities)-1, 'cities,', len(v4)//6, 'IPv4 and', len(v6)//18, 'IPv6 segments,', len(content), 'bytes')
