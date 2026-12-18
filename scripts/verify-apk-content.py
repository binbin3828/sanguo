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
# Exclude the historical audition library, including the Wagang sampler.
# Independently enumerate all ten runtime banks, so a bad glob or missing
# bank at packaging time fails before the build is accepted.
banks = {"sh-" + name + ".wav" for name in
         ("ui", "city", "officer", "order", "treasure", "join", "actions", "skills", "sword", "lance")}
battle_audio = root / "src/assets/audio/battle"
files = [p for p in files if p.parent != battle_audio or p.name in banks | {"Shanhe.txt"}]
for bank in banks:
    if not (battle_audio / bank).is_file():
        sys.exit("缺少战场音效 · " + bank)
for track in range(1, 15):
    if not (root / f"src/assets/audio/music/bgm_{track:02}.mp3").is_file():
        sys.exit(f"缺少配乐 · {track}")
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
