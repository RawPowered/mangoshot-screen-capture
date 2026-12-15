"""Focused migration regression using synthetic legacy bytes (no customer artwork)."""
import io
from pathlib import Path
import runpy
import struct
import tempfile
import unittest
import xml.etree.ElementTree as ET
import zipfile

from PIL import Image

convert = runpy.run_path(str(Path(__file__).with_name("migrate-forge-alpha.py")))["convert"]
TILE = 128
RED = bytes([255, 0, 0, 255]) * (TILE*TILE)
BLUE = bytes([0, 0, 255, 255]) * (TILE*TILE)
HIDDEN = bytes([9, 8, 7, 0]) * (TILE*TILE)


def pack(*values):
    return struct.pack("<" + "I"*len(values), *values)


def layer(name, visibility, opacity, tiles):
    n = name.encode()
    return (pack(len(n)) + n + bytes([visibility, opacity]) + pack(len(tiles))
            + b"".join(pack(x, y) + p for x, y, p in tiles))


class Migration(unittest.TestCase):
    def test_layers_and_malformed_inputs(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source, dest = root/"art.mforge", root/"art.ora"
            data = (b"MNGFORG1" + pack(129, 130, 4, 1)
                    + layer("Bottom & red", 1, 255, [(0, 0, RED), (1, 1, RED)])
                    + layer("Blue", 1, 128, [(0, 0, BLUE)])
                    + layer("Hidden", 0, 255, [(1, 1, HIDDEN)])
                    + layer("Blank", 1, 0, []))
            source.write_bytes(data)
            self.assertEqual(convert(source, dest), (4, (129, 130)))
            self.assertEqual(source.read_bytes(), data)
            with zipfile.ZipFile(dest) as z:
                self.assertIsNone(z.testzip())
                self.assertEqual(z.infolist()[0].filename, "mimetype")
                self.assertEqual(z.infolist()[0].compress_type, zipfile.ZIP_STORED)
                layers = list(ET.fromstring(z.read("stack.xml")).find("stack"))
                self.assertEqual([x.get("name") for x in layers],
                                 ["Blank", "Hidden", "Blue", "Bottom & red"])
                self.assertEqual(layers[2].get("selected"), "true")
                self.assertEqual(layers[1].get("visibility"), "hidden")
                self.assertAlmostEqual(float(layers[2].get("opacity")), 128/255)

                def img(name):
                    with Image.open(io.BytesIO(z.read(name))) as image:
                        return image.copy()

                self.assertEqual(img("data/layer02.png").size, (1, 2))
                self.assertEqual(img("data/layer02.png").getpixel((0, 0)), (9, 8, 7, 0))
                self.assertEqual(img("mergedimage.png").getpixel((0, 0)), (127, 0, 128, 255))
                self.assertEqual(img("mergedimage.png").getpixel((128, 129)), (255, 0, 0, 255))
                self.assertEqual(img("data/layer03.png").size, (1, 1))
            original = dest.read_bytes()
            with self.assertRaises(FileExistsError):
                convert(source, dest)
            self.assertEqual(dest.read_bytes(), original)
            invalid = [data[:-1], data+b"x",
                       b"MNGFORG1"+pack(129, 130, 1, 0)+layer("dup", 1, 255, [(0, 0, RED), (0, 0, BLUE)]),
                       b"MNGFORG1"+pack(9000, 1, 1, 0),
                       b"MNGFORG1"+pack(129, 130, 1, 0)+layer("bad\x00", 1, 255, [])]
            for index, bad in enumerate(invalid):
                source.write_bytes(bad)
                out = root/f"bad{index}.ora"
                with self.subTest(case=index), self.assertRaises(ValueError):
                    convert(source, out)
                self.assertFalse(out.exists())
                self.assertFalse(list(root.glob(".mango-migrate-*")))


if __name__ == "__main__":
    unittest.main()
