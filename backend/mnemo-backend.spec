# -*- mode: python ; coding: utf-8 -*-
from PyInstaller.utils.hooks import collect_all

datas = []
binaries = []
hiddenimports = []

datas.append(("app", "app"))
hiddenimports.extend([
    "app.main",
    "app.api.routes.ai",
    "app.api.routes.chat",
    "app.api.routes.documents",
    "app.api.routes.flashcards",
    "app.api.routes.health",
    "app.api.routes.podcasts",
    "app.api.routes.quizzes",
    "app.api.routes.study",
    "app.api.routes.subjects",
    "app.api.routes.summaries",
])

for package in ("chromadb", "pypdf", "docx", "pptx"):
    collected = collect_all(package)
    datas += collected[0]
    binaries += collected[1]
    hiddenimports += collected[2]

a = Analysis(
    ["app/desktop_main.py"],
    pathex=[],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
)
pyz = PYZ(a.pure)
exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="mnemo-backend",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=True,
)
coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=False,
    upx_exclude=[],
    name="mnemo-backend",
)
