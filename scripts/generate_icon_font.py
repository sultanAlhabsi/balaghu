#!/usr/bin/env python3
"""Generate a minimal BalaghuIcons.ttf containing only the glyphs used by the app."""

from pathlib import Path
import json
from fontTools import subset
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
FONTS_VENDOR = ROOT / "node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons"
MI_TTF = FONTS_VENDOR / "Fonts/MaterialIcons.ttf"
MI_MAP = FONTS_VENDOR / "glyphmaps/MaterialIcons.json"
FA_TTF = FONTS_VENDOR / "Fonts/FontAwesome6_Brands.ttf"
FA_MAP = FONTS_VENDOR / "glyphmaps/FontAwesome6Free.json"
OUTPUT_TTF = ROOT / "assets/fonts/BalaghuIcons.ttf"

USED_MATERIAL_ICONS = [
    "settings",
    "auto-stories",
    "cloud-off",
    "remove",
    "add",
    "dark-mode",
    "light-mode",
    "brightness-auto",
    "notifications-none",
    "notifications-off",
    "notifications-paused",
    "schedule",
    "notifications-active",
    "open-in-new",
    "chevron-left",
    "history",
    "arrow-forward",
    "close",
    "tune",
    "ios-share",
    "content-copy",
    "check",
    "palette",
    "colorize",
    "refresh",
    "widgets",
    "restart-alt",
]

X_TWITTER_TARGET_CP = 0xF800


def main():
    mi_map = json.loads(MI_MAP.read_text(encoding="utf-8"))
    fa_map = json.loads(FA_MAP.read_text(encoding="utf-8"))

    mi_unicodes = [mi_map[name] for name in USED_MATERIAL_ICONS]

    sub_font = subset.load_font(str(MI_TTF), subset.Options())
    options = subset.Options()
    options.layout_features = ["*"]
    options.name_IDs = [1, 2, 4, 6]
    options.drop_tables = ["DSIG", "GPOS", "GSUB"]
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=mi_unicodes)
    subsetter.subset(sub_font)

    fa_font = TTFont(str(FA_TTF))
    fa_cp = fa_map["x-twitter"]
    fa_gname = fa_font.getBestCmap()[fa_cp]
    fa_glyph = fa_font["glyf"][fa_gname]
    fa_glyph_set = fa_font.getGlyphSet()

    # Center x-twitter optically inside 512x512 UPM box matching MaterialIcons.
    src_cx = (fa_glyph.xMin + fa_glyph.xMax) / 2.0
    src_cy = (fa_glyph.yMin + fa_glyph.yMax) / 2.0
    scale = 0.88
    dx = 256.0 - src_cx * scale
    dy = 256.0 - src_cy * scale

    pen = TTGlyphPen(None)
    tpen = TransformPen(pen, (scale, 0, 0, scale, dx, dy))
    fa_glyph_set[fa_gname].draw(tpen)
    new_glyph = pen.glyph()
    new_glyph.recalcBounds(sub_font["glyf"])

    glyph_order = list(sub_font.getGlyphOrder())
    glyph_order.append("x_twitter")
    sub_font.setGlyphOrder(glyph_order)
    sub_font["glyf"]["x_twitter"] = new_glyph
    sub_font["hmtx"]["x_twitter"] = (512, new_glyph.xMin)

    for table in sub_font["cmap"].tables:
        if table.isUnicode():
            table.cmap[X_TWITTER_TARGET_CP] = "x_twitter"

    for record in sub_font["name"].names:
        if record.nameID in (1, 4, 6):
            value = "BalaghuIcons"
        elif record.nameID == 2:
            value = "Regular"
        else:
            continue
        encoding = "utf_16_be" if record.platformID == 3 else "latin1"
        record.string = value.encode(encoding)

    OUTPUT_TTF.parent.mkdir(parents=True, exist_ok=True)
    sub_font.save(str(OUTPUT_TTF))

    glyph_map = {name: mi_map[name] for name in USED_MATERIAL_ICONS}
    glyph_map["x-twitter"] = X_TWITTER_TARGET_CP
    print(f"Saved {OUTPUT_TTF} ({OUTPUT_TTF.stat().st_size} bytes), glyphs={len(glyph_map)}")
    print(json.dumps(glyph_map, indent=2))


if __name__ == "__main__":
    main()
