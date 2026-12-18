"""Compare the signed game's packaged WebView tree against this checkout."""
from pathlib import Path
import sys
from zipfile import ZipFile

root = Path(__file__).resolve().parent.parent
files = [root / name for name in ("index.html", "styles.css", "data/dat.xml", "src/main.js")]
files.extend((root / "src/game").glob("*.js"))
for folder in ("src/assets", "src/jade"):
    files.extend(p for p in (root / folder).rglob("*")
                 if p.is_file() and not any(part.startswith(".") for part in p.relative_to(root).parts))
expected = {f.relative_to(root).as_posix(): f for f in files}
prefix = "assets/www/"
with ZipFile(sys.argv[1]) as archive:
    seen = set()
    for info in archive.infolist():
        if not info.filename.startswith(prefix) or info.is_dir():
            continue
        name = info.filename[len(prefix):]
        if not info.flag_bits & 0x800:
            # Android stores the bytes as UTF-8 even when the ZIP flag is unset.
            name = name.encode("cp437").decode("utf-8")
        if name in seen or name not in expected or archive.read(info) != expected[name].read_bytes():
            sys.exit("资源重复、多余或与源码不符 · " + name)
        seen.add(name)
    if seen != set(expected):
        sys.exit("缺少资源 · " + "、".join(sorted(set(expected) - seen)))
    print(f"已逐字节核对 {len(seen)} 项网页资源")
