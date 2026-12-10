import gzip
import importlib.util
import json
from pathlib import Path
import struct
import tempfile
import unittest
import zipfile

spec = importlib.util.spec_from_file_location('converter', Path(__file__).parents[1] / 'scripts/convert-bailly.py')
c = importlib.util.module_from_spec(spec); spec.loader.exec_module(c)


def fixture(seq='h', bits=32, synonyms=True):
    head = 'λόγος'
    if seq == 'h':
        a, b = '<b>λόγος</b> I. exemple <i>réf.</i>'.encode(), 'II. autre'.encode()
    elif seq == 'mPh':
        a = b'a\0' + struct.pack('>I', 3) + b'\0\xff\x01' + b'<b>x</b>'
        b = b'b\0' + struct.pack('>I', 0) + b'y'
    elif seq == 'mP':
        a, b = b'a\0\0\xff', b'b\0\x01'
    else:
        a = b'mabc\0P' + struct.pack('>I', 2) + b'\x00\xff'; b = b'h<b>z</b>\0'
    fmt = '>QI' if bits == 64 else '>II'
    idx = b''.join(head.encode() + b'\0' + struct.pack(fmt, offset, size) for offset, size in [(0,len(a)), (len(a),len(b))])
    syn = 'λόγος'.encode() + b'\0' + struct.pack('>I', 1) if synonyms else None
    ifo = ("StarDict's dict ifo file\nversion=3.0.0\nbookname=Fixture\nwordcount=2\n"
           f'idxfilesize={len(idx)}\nidxoffsetbits={bits}\nsametypesequence={seq}\nsynwordcount={int(synonyms)}\n').encode()
    return ifo, idx, a+b, syn


class ConverterTest(unittest.TestCase):
    def test_exact_unicode_markup_homographs_and_alias(self):
        r = c.convert(*fixture())
        self.assertEqual(r['audit']['homograph_groups'], 1)
        self.assertEqual(r['audit']['roundtrip_entries'], 2)
        self.assertEqual(r['entries'][0]['head'], 'λόγος')
        self.assertEqual(r['entries'][0]['fields'][0]['text'], '<b>λόγος</b> I. exemple <i>réf.</i>')
        self.assertEqual(r['synonyms'], [{'head':'λόγος', 'ordinal':1}])
        self.assertEqual(json.loads(json.dumps(r, ensure_ascii=False)), r)

    def test_64_bit_offsets(self):
        self.assertEqual(c.convert(*fixture(bits=64))['audit']['roundtrip_entries'], 2)

    def test_no_aliases(self):
        self.assertEqual(c.convert(*fixture(synonyms=False))['synonyms'], [])

    def test_explicit_types(self):
        self.assertEqual(c.convert(*fixture(seq=''))['entries'][0]['fields'][1]['base64'], 'AP8=')

    def test_mixed_sequence(self):
        self.assertEqual(c.convert(*fixture(seq='mPh'))['entries'][0]['fields'][1]['base64'], 'AP8B')

    def test_final_binary_sequence(self):
        self.assertEqual(c.convert(*fixture(seq='mP'))['entries'][0]['fields'][1]['base64'], 'AP8=')

    def test_zip_nested_and_compressed(self):
        ifo, idx, data, syn = fixture()
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / 'fixture.zip'
            with zipfile.ZipFile(p, 'w') as z:
                for name, value in [('fixture.ifo',ifo),('fixture.idx.gz',gzip.compress(idx)),('fixture.dict.dz',gzip.compress(data)),('fixture.syn',syn)]:
                    z.writestr('nested/'+name,value)
            self.assertEqual(c.read_bundle(p)['audit'],c.convert(ifo,idx,data,syn)['audit'])

    def test_wordcount_mismatch(self):
        ifo, idx, data, syn = fixture()
        with self.assertRaises(ValueError): c.convert(ifo.replace(b'wordcount=2',b'wordcount=3'),idx,data,syn)

    def test_out_of_bounds(self):
        ifo,idx,data,syn=fixture()
        with self.assertRaises(ValueError): c.convert(ifo,idx,data[:-1],syn)

    def test_bad_synonym(self):
        ifo,idx,data,syn=fixture()
        with self.assertRaises(ValueError): c.convert(ifo,idx,data,syn[:-4]+struct.pack('>I',2))

    def test_unindexed_bytes(self):
        ifo,idx,data,syn=fixture()
        with self.assertRaises(ValueError): c.convert(ifo,idx,data+b'!',syn)

    def test_invalid_utf8(self):
        ifo,idx,data,syn=fixture()
        with self.assertRaises(UnicodeDecodeError): c.convert(ifo,idx,b'\xff'+data[1:],syn)

    def test_truncated_index(self):
        ifo,idx,data,syn=fixture()
        with self.assertRaises(ValueError): c.convert(ifo,idx[:-1],data,syn)

    def test_shared_offsets(self):
        ifo,idx,data,syn=fixture()
        size=len(data)
        head='λόγος'.encode()+b'\0'
        idx=(head+struct.pack('>II',0,size))*2
        r=c.convert(ifo,idx,data,syn)
        self.assertEqual(r['audit']['covered_bytes'],size)
        self.assertEqual(r['entries'][0]['sha256'],r['entries'][1]['sha256'])


    def test_real_layout_two_dictionaries_and_license(self):
        ifo, idx, data, syn = fixture()
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / 'bundle.zip'
            license_raw = 'CC BY-NC-ND 4.0\r\n© Example'.encode()
            with zipfile.ZipFile(p, 'w') as z:
                for stem, book in [('Bailly.4.8',b'Bailly'),('biblio.2020',b'biblio.2020')]:
                    for suffix,value in [('.ifo',ifo.replace(b'bookname=Fixture',b'bookname='+book)),('.idx',idx),('.dict.dz',gzip.compress(data)),('.syn',syn)]:
                        z.writestr('bailly/'+stem+suffix,value)
                z.writestr('bailly/Bailly LICENCE.txt',license_raw)
            r=c.read_bundle(p)
            self.assertEqual(r['metadata']['bookname'],'Bailly')
            self.assertEqual(r['bibliography']['metadata']['bookname'],'biblio.2020')
            self.assertEqual(r['bibliography']['language'],'und')
            self.assertEqual(r['license_files'][0]['text'].encode(),license_raw)
            self.assertEqual(r['archive_sha256'],c.digest(p.read_bytes()))

    def test_numbered_homographs_remain_distinct(self):
        ifo, idx, data, syn = fixture(synonyms=False)
        old='λόγος'.encode()+b'\0'
        end=idx.index(b'\0')+9
        idx=idx[:end]+('λόγος ²'.encode()+b'\0')+idx[end+len(old):]
        ifo=ifo.replace(f'idxfilesize={len(fixture(synonyms=False)[1])}'.encode(),f'idxfilesize={len(idx)}'.encode())
        r=c.convert(ifo,idx,data,syn)
        self.assertEqual(r['audit']['unique_heads'],2)
        self.assertEqual(r['audit']['superscript_marked_heads'],1)
        self.assertEqual(r['audit']['numbered_base_groups'],1)
        self.assertEqual(r['audit']['numbered_base_records'],2)
        self.assertEqual(r['entries'][1]['head'],'λόγος ²')

    def test_unknown_second_dictionary_is_rejected(self):
        ifo, idx, data, syn=fixture()
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/'bundle.zip'
            with zipfile.ZipFile(p,'w') as z:
                z.writestr('one.ifo',ifo)
                z.writestr('two.ifo',ifo.replace(b'Fixture',b'Unknown'))
            with self.assertRaises(ValueError): c.read_bundle(p)


if __name__ == '__main__': unittest.main()
