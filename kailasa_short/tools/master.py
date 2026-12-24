"""Prepare the voice, score and sound mix independently of picture rendering."""
from tools.assemble import *
if __name__=="__main__":
    timing=json.loads((ROOT/"renders/cache/timings.json").read_text())
    write_captions(timing)
    _,stats,levels=mix_master(timing)
    (ROOT/'renders/cache/levels.json').write_text(json.dumps([stats,levels]))
