"""Lossless layer-data migration from Forge Alpha MNGFORG1 to OpenRaster.

Requires Python 3.10+ and Pillow. Reads the legacy project without changing it.
No upload, no network access, no executable content in the output.
"""
import argparse
import io
import os
from pathlib import Path
import struct
import tempfile
import xml.etree.ElementTree as ET
import zipfile

TILE = 128
TILE_BYTES = TILE * TILE * 4
MAX_PIXELS = 16_000_000
MAX_LAYERS = 16
MAX_TILES = 3072


def exact(stream, n):
    data = stream.read(n)
    if len(data) != n:
        raise ValueError("Truncated Forge project")
    return data


def u32(stream):
    return struct.unpack("<I", exact(stream, 4))[0]


def png(image):
    buf = io.BytesIO()
    image.save(buf, format="PNG", compress_level=4)
    return buf.getvalue()


def xml_name(name):
    if any(not (c in "\t\n\r" or 0x20 <= ord(c) <= 0xD7FF
                or 0xE000 <= ord(c) <= 0xFFFD
                or 0x10000 <= ord(c) <= 0x10FFFF) for c in name):
        raise ValueError("Layer name contains a character unsupported by XML")
    return name


def convert(source, destination):
    from PIL import Image

    source, destination = Path(source), Path(destination)
    if destination.suffix.lower() != ".ora":
        raise ValueError("Destination must end in .ora")
    if destination.exists():
        raise FileExistsError(destination)
    if not destination.parent.is_dir():
        raise ValueError("Destination directory does not exist")

    # Stage in the destination directory and publish only a complete archive.
    fd, staging_name = tempfile.mkstemp(prefix=".mango-migrate-", suffix=".tmp",
                                        dir=destination.parent)
    os.close(fd)
    staging = Path(staging_name)
    try:
        with source.open("rb") as src, zipfile.ZipFile(staging, "w") as archive:
            if exact(src, 8) != b"MNGFORG1":
                raise ValueError("Not a Forge Alpha MNGFORG1 project")
            w, h, count, active = (u32(src) for _ in range(4))
            if not (0 < w <= 8192 and 0 < h <= 8192 and w*h <= MAX_PIXELS):
                raise ValueError("Canvas exceeds legacy bounds")
            if not (1 <= count <= MAX_LAYERS and active < count):
                raise ValueError("Invalid legacy layer count or active index")
            gx, gy = (w+TILE-1)//TILE, (h+TILE-1)//TILE
            archive.writestr("mimetype", b"image/openraster",
                             compress_type=zipfile.ZIP_STORED)
            root = ET.Element("image", {"w": str(w), "h": str(h),
                                      "version": "0.0.3",
                                      "name": xml_name(source.stem)})
            stack = ET.SubElement(root, "stack")
            merged = Image.new("RGBA", (w, h))
            total = 0
            for index in range(count):
                length = u32(src)
                if length > 256:
                    raise ValueError("Layer name exceeds legacy bound")
                name = xml_name(exact(src, length).decode("utf-8"))
                visible, opacity = exact(src, 2)
                if visible not in (0, 1):
                    raise ValueError("Invalid layer visibility")
                tile_count = u32(src)
                total += tile_count
                if total > MAX_TILES or tile_count > gx*gy:
                    raise ValueError("Tile budget exceeded")
                # Allocate at most one full layer plus the merged image.
                layer = Image.new("RGBA", (w, h))
                seen = set()
                for _ in range(tile_count):
                    x, y = u32(src), u32(src)
                    if x >= gx or y >= gy or (x, y) in seen:
                        raise ValueError("Invalid or duplicate tile")
                    seen.add((x, y))
                    tile = Image.frombytes("RGBA", (TILE, TILE), exact(src, TILE_BYTES))
                    ox, oy = x*TILE, y*TILE
                    cols, rows = min(TILE, w-ox), min(TILE, h-oy)
                    layer.paste(tile.crop((0, 0, cols, rows)), (ox, oy))
                # Preserve every allocated in-canvas pixel, including hidden RGB.
                if seen:
                    left = min(x for x, _ in seen)*TILE
                    top = min(y for _, y in seen)*TILE
                    right = min(w, (max(x for x, _ in seen)+1)*TILE)
                    bottom = min(h, (max(y for _, y in seen)+1)*TILE)
                    cropped = layer.crop((left, top, right, bottom))
                else:
                    left = top = 0
                    cropped = Image.new("RGBA", (1, 1))
                path = f"data/layer{index:02d}.png"
                archive.writestr(path, png(cropped), compress_type=zipfile.ZIP_STORED)
                entry = ET.Element("layer", {
                    "name": name, "src": path, "x": str(left), "y": str(top),
                    "opacity": format(opacity/255, ".17g"),
                    "visibility": "visible" if visible else "hidden",
                    "composite-op": "svg:src-over",
                    "selected": "true" if index == active else "false",
                })
                # Forge is bottom-first, OpenRaster is top-first.
                stack.insert(0, entry)
                if visible and opacity:
                    if opacity != 255:
                        layer.putalpha(layer.getchannel("A").point(
                            [(a*opacity+127)//255 for a in range(256)]))
                    merged.alpha_composite(layer)
                del layer, cropped
            if src.read(1):
                raise ValueError("Unexpected trailing legacy data")
            archive.writestr("stack.xml", ET.tostring(root, encoding="utf-8",
                                                    xml_declaration=True))
            archive.writestr("mergedimage.png", png(merged))
            merged.thumbnail((256, 256), Image.Resampling.LANCZOS)
            archive.writestr("Thumbnails/thumbnail.png", png(merged))
        # Never replace another project, including a file created during conversion.
        if os.name == "nt":
            os.rename(staging, destination)
        else:
            os.link(staging, destination)
        return count, (w, h)
    finally:
        staging.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    try:
        count, (w, h) = convert(args.source, args.destination)
    except ImportError:
        parser.exit(1, "Pillow required: install with python -m pip install Pillow\n")
    except (OSError, ValueError, struct.error) as e:
        parser.exit(1, f"Migration failed: {e}\n")
    print(f"Migrated {count} layers, {w} x {h}: {args.destination}")
    print("Original unchanged. Open the ORA in the native preview; save as a new PSD or native project.")
    print("Undo/redo history and active-layer selection may not transfer; merged preview rounding may differ.")


if __name__ == "__main__":
    main()
