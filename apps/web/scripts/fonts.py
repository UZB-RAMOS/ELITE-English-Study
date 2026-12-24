"""Cuts two small files out of Noto Sans (SIL Open Font License): the phonetic signs and the Uzbek letters.

Golos Text has neither, and the full file weighs 164 KB for a dozen signs.
Run in apps/web after an update of Noto Sans: python scripts/fonts.py (needs: pip install fonttools brotli)
"""

from pathlib import Path

from fontTools import subset

SOURCE = Path("node_modules/@fontsource-variable/noto-sans/files")
TARGET = Path("styles/fonts")
FILES = {
    "phonetic.woff2": ("noto-sans-latin-ext-wght-normal.woff2", "U+014B,U+0250-02AF,U+02C8,U+02CC,U+02D0-02D1"),
    "uzbek.woff2": ("noto-sans-latin-wght-normal.woff2", "U+02BB-02BC"),
}

for name, (source, letters) in FILES.items():
    options = ["--flavor=woff2", "--layout-features=*", f"--unicodes={letters}", f"--output-file={TARGET / name}"]
    subset.main([str(SOURCE / source), *options])
    print(name, (TARGET / name).stat().st_size, "bytes")
