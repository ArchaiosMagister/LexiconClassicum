#!/usr/bin/env python3
"""Lossless private StarDict -> JSON conversion. Standard library only."""
import argparse
import base64
import collections
import gzip
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import struct
import tempfile
import unicodedata
import zipfile

SOURCE = 'https://chaerephon.e-monsite.com/pages/litterature/grec-ancien/bailly2020.html'
SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹'


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def metadata(raw):
    lines = raw.decode('utf-8').removeprefix('\ufeff').splitlines()
    require(lines and lines[0] == "StarDict's dict ifo file", 'Invalid IFO header')
    meta = {}
    for line in lines[1:]:
        if not line.strip():
            continue
        key, sep, value = line.partition('=')
        require(sep and key and key not in meta, 'Invalid or duplicate IFO field: ' + line)
        meta[key] = value
    require(meta.get('version') in ('2.4.2', '3.0.0'), 'Unsupported StarDict version')
    require(bool(meta.get('bookname')), 'Missing bookname')
    return meta


def number(meta, name, default=None):
    value = meta.get(name, default)
    require(value is not None and str(value).isascii() and str(value).isdigit(), 'Invalid IFO number: ' + name)
    return int(value)


def index_records(data, bits, synonym=False):
    fmt = '>I' if synonym else ('>QI' if bits == 64 else '>II')
    size = struct.calcsize(fmt)
    pos = 0
    while pos < len(data):
        end = data.find(b'\0', pos)
        require(end > pos and end + 1 + size <= len(data), 'Truncated index record at ' + str(pos))
        head = data[pos:end].decode('utf-8')
        values = struct.unpack_from(fmt, data, end + 1)
        yield (head, *values)
        pos = end + 1 + size


def fields(payload, sequence):
    pos = 0
    out = []
    remaining = list(sequence) if sequence else None
    if remaining is not None:
        require(all(t.isascii() and t.isalpha() for t in remaining), 'Invalid type sequence')
    while (bool(remaining) if remaining is not None else pos < len(payload)):
        if remaining is not None:
            kind = remaining.pop(0)
        else:
            kind = chr(payload[pos]); pos += 1
        require(kind.isascii() and kind.isalpha(), 'Invalid field type')
        final = remaining is not None and not remaining
        if final:
            data = payload[pos:]; pos = len(payload)
        elif kind.islower():
            end = payload.find(b'\0', pos)
            require(end >= 0, 'Unterminated text field')
            data = payload[pos:end]; pos = end + 1
        else:
            require(pos + 4 <= len(payload), 'Truncated binary length')
            length = struct.unpack_from('>I', payload, pos)[0]; pos += 4
            require(pos + length <= len(payload), 'Truncated binary field')
            data = payload[pos:pos + length]; pos += length
        out.append({'type': kind, 'text': data.decode('utf-8')} if kind.islower() else
                   {'type': kind, 'base64': base64.b64encode(data).decode('ascii')})
    require(pos == len(payload), 'Unconsumed payload bytes')
    return out


def serialize_fields(items, sequence):
    chunks = []
    if sequence:
        require(''.join(f['type'] for f in items) == sequence, 'Field sequence mismatch')
    for i, field in enumerate(items):
        kind = field['type']
        data = field['text'].encode('utf-8') if kind.islower() else base64.b64decode(field['base64'], validate=True)
        if not sequence:
            chunks.append(kind.encode('ascii'))
        if sequence and i == len(items) - 1:
            chunks.append(data)
        elif kind.islower():
            chunks.extend((data, b'\0'))
        else:
            chunks.extend((struct.pack('>I', len(data)), data))
    return b''.join(chunks)


def convert(ifo, idx, data, syn=None):
    meta = metadata(ifo)
    bits = number(meta, 'idxoffsetbits', 32)
    require(bits in (32, 64) and (bits == 32 or meta['version'] == '3.0.0'), 'Invalid offset width')
    require(number(meta, 'idxfilesize') == len(idx), 'Index byte count mismatch')
    sequence = meta.get('sametypesequence', '')
    rows = list(index_records(idx, bits))
    require(len(rows) == number(meta, 'wordcount') and rows, 'Word count mismatch')
    aliases = list(index_records(syn or b'', 32, True))
    require(len(aliases) == number(meta, 'synwordcount', 0), 'Synonym count mismatch')
    require(all(0 <= target < len(rows) for _, target in aliases), 'Invalid synonym target')
    entries, spans, counts, types = [], [], collections.Counter(), collections.Counter()
    for ordinal, (head, offset, size) in enumerate(rows):
        require(offset <= len(data) and size <= len(data) - offset, 'Out-of-range article ' + str(ordinal))
        payload = data[offset:offset + size]
        items = fields(payload, sequence)
        require(serialize_fields(items, sequence) == payload, 'Lossy article ' + str(ordinal))
        entries.append({'ordinal': ordinal, 'head': head, 'offset': offset, 'size': size, 'sha256': digest(payload), 'fields': items})
        spans.append((offset, offset + size)); counts[head] += 1; types.update(f['type'] for f in items)
    covered = 0
    for start, end in sorted(spans):
        require(start <= covered, 'Unindexed dictionary bytes starting at ' + str(covered))
        covered = max(covered, end)
    require(covered == len(data), 'Unindexed final dictionary bytes')
    fmt = '>QI' if bits == 64 else '>II'
    require(b''.join(e['head'].encode('utf-8') + b'\0' + struct.pack(fmt, e['offset'], e['size']) for e in entries) == idx, 'Index round-trip mismatch')
    require(b''.join(h.encode('utf-8') + b'\0' + struct.pack('>I', n) for h, n in aliases) == (syn or b''), 'Synonym round-trip mismatch')
    marked = 0
    base_counts = collections.Counter()
    for head, _, _ in rows:
        m = re.search(r'\s+([' + SUPERSCRIPTS + r']+) len(entries), 'unique_heads': len(counts), 'homograph_groups': sum(n > 1 for n in counts.values()),
              'homograph_records': sum(n for n in counts.values() if n > 1), 'superscript_marked_heads': marked,
              'numbered_base_groups': sum(n > 1 for n in base_counts.values()),
              'numbered_base_records': sum(n for n in base_counts.values() if n > 1), 'synonyms': len(aliases),
              'dictionary_bytes': len(data), 'covered_bytes': covered, 'roundtrip_entries': len(entries),
              'field_types': dict(types), 'empty_articles': sum(not e['size'] for e in entries)}
    sources = {'ifo': ifo, 'idx': idx, 'dict': data}
    if syn is not None:
        sources['syn'] = syn
    return {'schema': 'lexicon-classicum/stardict-1', 'language': 'grc', 'source_url': SOURCE,
            'ifo_text': ifo.decode('utf-8'), 'metadata': meta,
            'source_files': {k: {'size': len(v), 'sha256': digest(v)} for k, v in sources.items()},
            'entries': entries, 'synonyms': [{'head': h, 'ordinal': n} for h, n in aliases], 'audit': report}


def read_bundle(path):
    def load(names, read):
        ifos = [n for n in names if n.lower().endswith('.ifo') and not PurePosixPath(n).name.startswith('._')]
        require(ifos, 'No IFO found')
        def load_one(ifo):
            stem = ifo[:-4]
            def pick(suffixes, optional=False):
                found = [stem + s for s in suffixes if stem + s in names]
                if optional and not found:
                    return None
                require(len(found) == 1, 'Missing or ambiguous file: ' + stem + str(suffixes))
                raw = read(found[0])
                return gzip.decompress(raw) if found[0].endswith(('.gz', '.dz')) else raw
            result = convert(read(ifo), pick(('.idx', '.idx.gz')), pick(('.dict', '.dict.dz', '.dict.gz')), pick(('.syn', '.syn.gz'), True))
            result['source_stem'] = stem
            return result
        if len(ifos) == 1:
            result = load_one(ifos[0])
        else:
            books = collections.defaultdict(list)
            for name in ifos:
                books[metadata(read(name))['bookname']].append(name)
            require(set(books) == {'Bailly', 'biblio.2020'} and all(len(v) == 1 for v in books.values()), 'Unexpected or ambiguous dictionaries: ' + str(list(books)))
            result = load_one(books['Bailly'][0])
            bibliography = load_one(books['biblio.2020'][0])
            bibliography['language'] = 'und'
            result['bibliography'] = bibliography
        license_names = [n for n in names if n.lower().endswith('.txt') and re.search(r'licen[cs]e', PurePosixPath(n).name, re.I)]
        result['license_files'] = [{'path': n, 'sha256': digest(raw), 'text': raw.decode('utf-8')} for n in license_names for raw in [read(n)]]
        return result
    if path.is_file() and zipfile.is_zipfile(path):
        with zipfile.ZipFile(path) as archive:
            names = [f.filename for f in archive.infolist() if not f.is_dir()]
            require(len(set(names)) == len(names), 'Duplicate archive member')
            result = load(names, archive.read)
            result['archive_members'] = [{'path': f.filename, 'size': f.file_size, 'crc32': f'{f.CRC:08x}'} for f in archive.infolist() if not f.is_dir()]
            result['archive_sha256'] = digest(path.read_bytes())
            return result
    require(path.is_dir(), 'Supply a ZIP or directory containing the StarDict files')
    names = [p.relative_to(path).as_posix() for p in path.rglob('*') if p.is_file()]
    return load(names, lambda name: (path / name).read_bytes())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path, help='Private local bailly.json; never commit or distribute')
    args = parser.parse_args()
    require(not args.output.exists(), 'Refusing to overwrite existing output')
    result = read_bundle(args.source)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    tmp = None
    try:
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=args.output.parent, delete=False) as handle:
            tmp = Path(handle.name)
            json.dump(result, handle, ensure_ascii=False, separators=(',', ':'))
            handle.write('\n')
        os.link(tmp, args.output)
    finally:
        if tmp is not None:
            tmp.unlink(missing_ok=True)
    report = {'dictionary': result['audit']}
    if 'bibliography' in result:
        report['bibliography'] = result['bibliography']['audit']
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
, head)
        marked += bool(m)
        base_counts[unicodedata.normalize('NFC', head[:m.start()] if m else head)] += 1
    report = {'entries': len(entries), 'unique_heads': len(counts), 'homograph_groups': sum(n > 1 for n in counts.values()),
              'homograph_records': sum(n for n in counts.values() if n > 1), 'synonyms': len(aliases),
              'dictionary_bytes': len(data), 'covered_bytes': covered, 'roundtrip_entries': len(entries),
              'field_types': dict(types), 'empty_articles': sum(not e['size'] for e in entries)}
    sources = {'ifo': ifo, 'idx': idx, 'dict': data}
    if syn is not None:
        sources['syn'] = syn
    return {'schema': 'lexicon-classicum/stardict-1', 'language': 'grc', 'source_url': SOURCE,
            'ifo_text': ifo.decode('utf-8'), 'metadata': meta,
            'source_files': {k: {'size': len(v), 'sha256': digest(v)} for k, v in sources.items()},
            'entries': entries, 'synonyms': [{'head': h, 'ordinal': n} for h, n in aliases], 'audit': report}


def read_bundle(path):
    def load(names, read):
        ifos = [n for n in names if n.lower().endswith('.ifo') and not PurePosixPath(n).name.startswith('._')]
        require(len(ifos) == 1, 'Expected one IFO, found: ' + str(ifos))
        ifo = ifos[0]; stem = ifo[:-4]
        def pick(suffixes, optional=False):
            found = [stem + s for s in suffixes if stem + s in names]
            if optional and not found:
                return None
            require(len(found) == 1, 'Missing or ambiguous file: ' + str(suffixes))
            raw = read(found[0])
            return gzip.decompress(raw) if found[0].endswith(('.gz', '.dz')) else raw
        return convert(read(ifo), pick(('.idx', '.idx.gz')), pick(('.dict', '.dict.dz', '.dict.gz')), pick(('.syn', '.syn.gz'), True))
    if path.is_file() and zipfile.is_zipfile(path):
        with zipfile.ZipFile(path) as archive:
            names = [f.filename for f in archive.infolist() if not f.is_dir()]
            require(len(set(names)) == len(names), 'Duplicate archive member')
            result = load(names, archive.read)
            result['archive_members'] = [{'path': f.filename, 'size': f.file_size, 'crc32': f'{f.CRC:08x}'} for f in archive.infolist() if not f.is_dir()]
            return result
    require(path.is_dir(), 'Supply a ZIP or directory containing the StarDict files')
    names = [p.relative_to(path).as_posix() for p in path.rglob('*') if p.is_file()]
    return load(names, lambda name: (path / name).read_bytes())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path, help='Private local bailly.json; never commit or distribute')
    args = parser.parse_args()
    require(not args.output.exists(), 'Refusing to overwrite existing output')
    result = read_bundle(args.source)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    tmp = None
    try:
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=args.output.parent, delete=False) as handle:
            tmp = Path(handle.name)
            json.dump(result, handle, ensure_ascii=False, separators=(',', ':'))
            handle.write('\n')
        # Atomic publication without overwriting an existing file.
        os.link(tmp, args.output)
    finally:
        if tmp is not None:
            tmp.unlink(missing_ok=True)
    print(json.dumps(result['audit'], ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
