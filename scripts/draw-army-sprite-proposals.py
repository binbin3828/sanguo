#!/usr/bin/env python3
"""Draw six tactical soldier sprites and the visual review sheet."""

from pathlib import Path


OUT = Path(__file__).resolve().parents[1] / "docs/assets/army-sprite-review"
GAME_OUT = Path(__file__).resolve().parents[1] / "src/assets/images/army"
INK = "#253638"
SKIN = "#edc99f"
STEEL = "#c7d5c6"
GOLD = "#e7bd72"
CLOTH = "#497c78"


ART = {
    "cavalry": f'''
<path d="M13 43L5 34l5-2 9 9" fill="#614a3d" stroke="{INK}" stroke-width="2"/>
<path d="M15 39l1 17h5l3-14m14 0 2 14h5l3-18" fill="#77533e" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>
<path d="M12 35l7-7 22 1 8 8-5 9H20l-8-5z" fill="#926747" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>
<path d="M42 32l6-12 7-3 5 8-3 10-9 2" fill="#a97953" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>
<path d="M50 18l-1-7 4 2 2 5m1 0 2-7 3 5-1 7" fill="#684838" stroke="{INK}" stroke-width="1.5"/>
<path d="M54 27h6m-6 4h5" stroke="{INK}" stroke-width="2"/><circle cx="55" cy="22" r="1.8" fill="{INK}"/>
<path d="M23 27h20v8H21z" fill="#b44f46" stroke="{INK}" stroke-width="2"/>
<path d="M30 19l-3 14 8 3 5-13-5-5" fill="{CLOTH}" stroke="{INK}" stroke-width="2"/>
<path d="M30 22l-8 11 4 2 9-8m5-6 5 14-4 2-8-12" fill="{SKIN}" stroke="{INK}" stroke-width="2"/>
<path d="M28 15l-1-5 6-5 7 3 1 8-5 5-5-2" fill="{SKIN}" stroke="{INK}" stroke-width="2"/>
<path d="M25 11l7-8 9 4 2 7-17-1" fill="{STEEL}" stroke="{INK}" stroke-width="2"/>
<path d="M41 9l7-4m-6 30 13-27" stroke="{GOLD}" stroke-width="3" stroke-linecap="square"/>
''',
    "infantry": f'''
<path d="M28 43l-3 15h7l4-14m2-1 4 15h7l-3-17" fill="#565b5b" stroke="{INK}" stroke-width="2"/>
<path d="M24 26l6-6 15 2 5 21-7 5H26l-4-8z" fill="{CLOTH}" stroke="{INK}" stroke-width="2"/>
<path d="M29 21l-1-8 5-6h8l5 6-2 8-8 4z" fill="{SKIN}" stroke="{INK}" stroke-width="2"/>
<path d="M27 14l3-10 13 1 5 10-8-2-5 4z" fill="{STEEL}" stroke="{INK}" stroke-width="2"/>
<path d="M26 28l-8 8m26-8 7 8" stroke="{SKIN}" stroke-width="6" stroke-linecap="square"/>
<path d="M7 27l10-5 11 5v15c0 9-6 14-11 16-6-2-11-7-11-16z" fill="#b6c3b6" stroke="{INK}" stroke-width="2"/>
<path d="M17 25v28m-8-16h17" stroke="#688b88" stroke-width="3"/>
<path d="M52 11v47" stroke="#8a6349" stroke-width="3"/><path d="M48 11l4-8 4 8z" fill="{STEEL}" stroke="{INK}" stroke-width="1.5"/>
''',
    "archer": f'''
<path d="M28 43l-4 15h7l5-14m3-1 4 15h7l-4-18" fill="#6b5a45" stroke="{INK}" stroke-width="2"/>
<path d="M26 25l7-6 13 5 3 19-8 5H27l-4-9z" fill="#60805c" stroke="{INK}" stroke-width="2"/>
<path d="M40 22l5-4 6 10-7 5" fill="#a9764b" stroke="{INK}" stroke-width="2"/><path d="M44 16l2-8m0 11 5-9" stroke="{GOLD}" stroke-width="2"/>
<path d="M29 20l-1-8 6-6 8 2 4 6-2 9-8 3z" fill="{SKIN}" stroke="{INK}" stroke-width="2"/>
<path d="M26 13l6-10 11 3 4 7-8 2-5-2z" fill="#6b724d" stroke="{INK}" stroke-width="2"/>
<path d="M27 29L17 30m22-3-13 4" stroke="{SKIN}" stroke-width="5" stroke-linecap="square"/>
<path d="M15 7C4 14 4 48 15 57" fill="none" stroke="#9b643e" stroke-width="5"/>
<path d="M15 7l1 50" stroke="{STEEL}" stroke-width="1.5"/>
<path d="M14 31h39m-8-5 8 5-8 5" fill="none" stroke="{GOLD}" stroke-width="3" stroke-linejoin="round"/>
''',
    "navy": f'''
<path d="M7 41h50l-6 15H17z" fill="#916443" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>
<path d="M12 46h42M19 52h30" stroke="#d0a773" stroke-width="2"/>
<path d="M31 25l-5 17h20l-3-16-6-7" fill="{CLOTH}" stroke="{INK}" stroke-width="2"/>
<path d="M29 18l1-8 6-5 9 3 2 7-5 9-8 2z" fill="{SKIN}" stroke="{INK}" stroke-width="2"/>
<path d="M27 12l8-10 12 5 2 7-13-1-7 3z" fill="#536d71" stroke="{INK}" stroke-width="2"/>
<path d="M29 30l-15 8m27-7 14 4" stroke="{SKIN}" stroke-width="5" stroke-linecap="square"/>
<path d="M14 36L3 58m47-30 11 27" stroke="{GOLD}" stroke-width="3"/>
<path d="M2 59c4-2 8-2 12 0 4-2 8-2 12 0 4-2 8-2 12 0 4-2 8-2 12 0 4-2 8-2 12 0" fill="none" stroke="#87c9c9" stroke-width="2"/>
''',
    "elite": f'''
<path d="M12 34l-8 6-1 13 9-5 5-11m0 6-2 15h6l5-13m14 0 1 13h6l3-16" fill="#42434b" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>
<path d="M10 33l12-5 18 1 8-11 7 3 6 11-3 6-9-2-4 11H14z" fill="#727e82" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>
<path d="M47 22l1-8 6 5 4-3 1 8m-8 5 8-2M13 36h29m-28 5h25m-15-7v12m10-13v13" fill="none" stroke="#c0c9bd" stroke-width="2"/>
<path d="M15 46h28" stroke="#a95549" stroke-width="3"/>
<path d="M25 18l7-5 8 5-2 13-7 5-9-7z" fill="#9aa8a9" stroke="{INK}" stroke-width="2"/>
<path d="M30 14l-1-7 6-4 7 4 1 6-7 4z" fill="{SKIN}" stroke="{INK}" stroke-width="2"/>
<path d="M27 9l6-7 9 3 3 5-10 2-3 5-5-2z" fill="{STEEL}" stroke="{INK}" stroke-width="2"/>
<path d="M32 3l-9 2-5 5 10-2 7-4" fill="#a95549" stroke="{INK}" stroke-width="1.5"/>
<path d="M25 25l8 2 6-5" fill="none" stroke="{SKIN}" stroke-width="3"/>
<circle cx="56" cy="27" r="1.5" fill="{INK}"/>
<g transform="translate(50 12) rotate(-39)" stroke-linejoin="round">
<path d="M-54 0H6" stroke="{INK}" stroke-width="3.5"/>
<path d="M-54 0H6" stroke="#b1885c" stroke-width="2"/>
<path d="M-9 0v5.5M0 0v5.5" stroke="{STEEL}" stroke-width="2"/>
<path d="M-15 10Q-12 3.5-4.5 4.5T6 10Q-4.5 6.5-15 10ZM2 0l4-2.4L13 0 6 2.4z" fill="{STEEL}" stroke="{INK}" stroke-width="1.3"/>
<path d="M-12 0q0 5-4 9l-1-4z" fill="#b64b3c"/>
</g>
''',
    "mystic": f'''
<path d="M16 27L9 57h46l-8-31-12-8z" fill="#6a6780" stroke="{INK}" stroke-width="2"/>
<path d="M20 28l-4 26m28-27 6 27M22 45h28" stroke="#b9a37a" stroke-width="2"/>
<path d="M25 20l-2-9 8-8 11 5 3 10-7 9z" fill="{SKIN}" stroke="{INK}" stroke-width="2"/>
<path d="M20 20l3-14 10-6 13 6 4 15-10 1-7-13-5 13z" fill="#4d596d" stroke="{INK}" stroke-width="2"/>
<path d="M22 29L9 37m36-8 11 8" stroke="{SKIN}" stroke-width="5"/>
<path d="M7 30v27m-4-28h8m-6 10h5" stroke="{GOLD}" stroke-width="3"/>
<circle cx="7" cy="23" r="6" fill="#83b7b0" stroke="{INK}" stroke-width="2"/>
<path d="M48 31h13v15H48z" fill="#dbc28e" stroke="{INK}" stroke-width="2"/>
<path d="M51 34h7m-7 4h7" stroke="#7c6658" stroke-width="1.5"/>
''',
}

NAMES = {
    "cavalry": "骑兵 · 骑士与战马", "infantry": "步兵 · 盾与长矛", "archer": "弓兵 · 挽弓射手",
    "navy": "水军 · 船上士兵", "elite": "极兵 · 重甲铁骑", "mystic": "玄兵 · 阵法术士",
}


def sprite(art):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 64 64" shape-rendering="crispEdges">
<ellipse cx="32" cy="59" rx="24" ry="3" fill="#132621" opacity=".28"/>
{art}
</svg>\n'''


OUT.mkdir(parents=True, exist_ok=True)
GAME_OUT.mkdir(parents=True, exist_ok=True)
for key, art in ART.items():
    (OUT / f"{key}.svg").write_text(sprite(art), encoding="utf-8")
    (GAME_OUT / f"{key}.svg").write_text(sprite(art), encoding="utf-8")

cards = []
for index, (key, art) in enumerate(ART.items()):
    x = 24 + index % 3 * 276
    y = 54 + index // 3 * 194
    cards.append(f'''<g transform="translate({x} {y})">
<rect width="254" height="174" rx="13" fill="#263c35" stroke="#b79763" stroke-width="2"/>
<rect x="12" y="12" width="108" height="108" rx="7" fill="#789167"/>
<path d="M12 91h108v29H12" fill="#647d59"/>
<g transform="translate(21 16) scale(1.38)"><ellipse cx="32" cy="59" rx="24" ry="3" fill="#132621" opacity=".28"/>{art}</g>
<rect x="178" y="38" width="43" height="43" rx="5" fill="#789167"/>
<g transform="translate(184 44) scale(.5)"><ellipse cx="32" cy="59" rx="24" ry="3" fill="#132621" opacity=".28"/>{art}</g>
<text x="136" y="26" fill="#f1d29e" font-size="16" font-weight="700">{NAMES[key].split(' · ')[0]}</text>
<text x="135" y="102" fill="#dce6d0" font-size="11">右侧为地图格实际大小</text>
<text x="14" y="149" fill="#dce6d0" font-size="13">{NAMES[key].split(' · ')[1]}</text>
</g>''')

sheet = f'''<svg xmlns="http://www.w3.org/2000/svg" width="860" height="450" viewBox="0 0 860 450">
<rect width="860" height="450" fill="#172a24"/>
<text x="24" y="31" fill="#f1d29e" font-size="20" font-weight="700">战场士兵形象 · 六兵种视觉评审</text>
{''.join(cards)}
</svg>\n'''
(OUT / "review-sheet.svg").write_text(sheet, encoding="utf-8")
