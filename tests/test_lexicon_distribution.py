import importlib.util
import json
import tempfile
import unittest
import zipfile
from pathlib import Path

spec = importlib.util.spec_from_file_location("distribution", Path(__file__).resolve().parents[1] / "scripts" / "lexicon-distribution.py")
d = importlib.util.module_from_spec(spec)
spec.loader.exec_module(d)

class DistributionTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.addCleanup(self.temp.cleanup)

    def fixture(self, version, suffix=""):
        root = self.root / ("source-" + version + suffix)
        root.mkdir()
        names = [d.ENTRY, "lexicon-core.mjs", "lexicon-paradigms.mjs", "morpheus-reader.mjs"]
        files = []
        for name in names:
            data = (name + version + suffix).encode()
            (root / name).write_bytes(data)
            files.append({"path":name,"bytes":len(data),"sha256":d.digest(data)})
        manifest = {"schema":d.SCHEMA,"version":version,"entry":d.ENTRY,"shell":names+[d.MANIFEST],"files":files,"privateDataIncluded":False}
        (root / d.MANIFEST).write_text(json.dumps(manifest),encoding="utf-8")
        return root

    def build(self, version, suffix=""):
        return d.build(self.fixture(version,suffix), self.root / ("release-" + version + suffix), "lexicon-v" + version)

    def test_deterministic_and_checked(self):
        root = self.fixture("1.0.0")
        a = d.build(root,self.root/"a")
        b = d.build(root,self.root/"b")
        self.assertEqual(a.read_bytes(),b.read_bytes())
        self.assertEqual(d.check_archive(a,d.checksum_path(a))["version"],"1.0.0")

    def test_install_update_noop_downgrade_and_prerelease(self):
        a,b,rc = [self.build(v) for v in ("1.0.0","1.1.0","1.2.0-rc.1")]
        dest=self.root/"host"/"lexicon-core"
        install=lambda x,v,**kw:d.install(x,d.checksum_path(x),dest,"lexicon-v"+v,**kw)
        with self.assertRaisesRegex(ValueError,"bootstrap"):
            install(a,"1.0.0")
        self.assertTrue(install(a,"1.0.0",bootstrap=True))
        self.assertFalse(install(a,"1.0.0"))
        self.assertTrue(install(b,"1.1.0"))
        with self.assertRaisesRegex(ValueError,"Downgrade"):
            install(a,"1.0.0")
        with self.assertRaisesRegex(ValueError,"Prerelease"):
            install(rc,"1.2.0-rc.1")
        self.assertEqual(d.check_directory(dest)["version"],"1.1.0")
        self.assertTrue(install(rc,"1.2.0-rc.1",allow_prerelease=True))

    def test_changed_same_version_and_foreign_host_files(self):
        a=self.build("1.0.0")
        b=self.build("1.0.0","other")
        dest=self.root/"lexicon-core"
        d.install(a,d.checksum_path(a),dest,"lexicon-v1.0.0",bootstrap=True)
        with self.assertRaisesRegex(ValueError,"same version"):
            d.install(b,d.checksum_path(b),dest,"lexicon-v1.0.0")
        (dest/"teacher.json").write_text("{}")
        with self.assertRaisesRegex(ValueError,"Unexpected"):
            d.install(b,d.checksum_path(b),dest,"lexicon-v1.0.0")
        self.assertTrue((dest/"teacher.json").exists())

    def test_tampering_and_path_traversal(self):
        a=self.build("1.0.0")
        checksum=d.checksum_path(a)
        with zipfile.ZipFile(a,"a") as z:
            z.writestr("lexicon-core/../escape","bad")
        with self.assertRaisesRegex(ValueError,"checksum"):
            d.check_archive(a,checksum)
        checksum.write_text(d.digest(a.read_bytes())+"  "+a.name+"\n")
        with self.assertRaisesRegex(ValueError,"Unsafe"):
            d.check_archive(a,checksum)

    def test_reject_private_and_bad_manifest(self):
        root=self.fixture("1.0.0")
        (root/"bailly.json").write_text("{}")
        with self.assertRaisesRegex(ValueError,"Private"):
            d.build(root,self.root/"out")
        (root/"bailly.json").unlink()
        (root/d.ENTRY).write_text("tampered")
        with self.assertRaisesRegex(ValueError,"Integrity"):
            d.build(root,self.root/"out")

    def test_release_selection(self):
        def release(v,**kw):
            return {"tag_name":"lexicon-v"+v,"assets":[{"name":d.asset_name(v)},{"name":d.asset_name(v)+".sha256"}],**kw}
        self.assertEqual(d.choose_release([release("1.10.0"),release("1.9.9"),release("2.0.0",draft=True),release("3.0.0-rc.1",prerelease=True),{"tag_name":"v9.0.0"}]),"lexicon-v1.10.0")
        self.assertEqual(d.choose_release([release("1.0.0-rc.1")]),"")
        self.assertEqual(d.choose_release([release("1.1.0"),release("2.0.0")],"1.0.0"),"lexicon-v1.1.0")
        self.assertEqual(d.choose_release([release("1.0.0"),release("2.0.0")],"1.0.0"),"")

    def test_major_version_requires_explicit_integration(self):
        a,b=self.build("1.0.0"),self.build("2.0.0")
        dest=self.root/"lexicon-core"
        d.install(a,d.checksum_path(a),dest,"lexicon-v1.0.0",bootstrap=True)
        with self.assertRaisesRegex(ValueError,"Major version"):
            d.install(b,d.checksum_path(b),dest,"lexicon-v2.0.0")
        self.assertEqual(d.check_directory(dest)["version"],"1.0.0")

if __name__ == "__main__":
    unittest.main()
