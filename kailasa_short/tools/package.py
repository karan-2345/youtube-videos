"""Build a self-contained project archive of creative assets. External runtimes are listed in README."""
from pathlib import Path
import zipfile
root=Path(__file__).resolve().parents[1]
def pack(folder):
    target=Path(folder)/'Kailasa-Editable.zip'
    paths=[root/q for q in ('README.md','HANDOFF.md','build.py','requirements.txt','facts.md','.gitignore','audio/voice.wav')]
    for sub in ['tools','config','assets','scenes','renders/final']:
        for f in (root/sub).rglob('*'):
            if not f.is_file() or f.is_symlink() or set(f.parts)&{'node_modules','__pycache__'}:continue
            if f.suffix in ('.mp4','.pyc') or f.name.startswith('_') and f.name!='__init__.py':continue
            paths.append(f)
    paths.extend(root/'renders/cache'/f for f in ['timings.json','scene.json','levels.json'])
    with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=4) as z:
        for f in paths:z.write(f,Path(root.name)/f.relative_to(root))
    with zipfile.ZipFile(target) as z:
        assert z.testzip() is None
        print(target, len(z.infolist()),'files',target.stat().st_size,'bytes')
    return target
if __name__=='__main__':pack(root.parent.parent)
