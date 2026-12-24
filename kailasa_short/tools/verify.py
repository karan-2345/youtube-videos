"""Verify both release files, subtitle text, decoded endpoints and master levels."""
import json,re,subprocess
from pathlib import Path
import numpy as np
from config.narration import BEATS
from tools.subs import events
from tools.assemble import FINAL,NAME,ROOT
def run(*a):
    return subprocess.run(list(map(str,a)),capture_output=True,check=True)
def main():
    timing=json.loads((ROOT/'renders/cache/timings.json').read_text())
    n=timing['frames']
    srt=(FINAL/'captions'/f'{NAME}.srt').read_text().strip().split('\n\n')
    text=' '.join(' '.join(x.splitlines()[2:]) for x in srt)
    assert text==' '.join(v for k,v in BEATS)
    assert all(len(x.splitlines())<=4 for x in srt)
    e=list(events(timing))
    assert all(0<a<b<=timing['duration'] for a,b,_,_ in e)
    assert all(q[1]<=r[0] for q,r in zip(e,e[1:]))
    print('Captions match all',len(text.split()),'words in',len(e),'cues')
    for suff in ('','_clean'):
        video=FINAL/f'{NAME}{suff}.mp4'
        streams=json.loads(run('ffprobe','-v','error','-show_streams','-of','json',video).stdout)['streams']
        st,audio=streams
        assert (st['width'],st['height'],st['r_frame_rate'])==(1080,1920,'30/1')
        assert int(st['nb_frames'])==n and abs(float(st['duration'])-n/30)<.002
        assert audio['channels']==2 and audio['sample_rate']=='48000' and abs(float(audio['duration'])-n/30)<.035
        print(video.name,f"{video.stat().st_size/1e6:.2f} MB",n,'frames',st['duration'],'s')
        log=run('ffmpeg','-hide_banner','-nostats','-i',video,'-vn','-af','ebur128=peak=true','-f','null','-').stderr.decode()
        loud=float(re.findall(r'I:\s+([-0-9.]+) LUFS',log)[-1])
        peak=float(re.findall(r'Peak:\s+([-0-9.]+) dBFS',log)[-1])
        print(loud,'LUFS',peak,'dBTP')
        assert abs(loud+14)<.4 and peak<=-1
        def read_at(t,frames):
            return np.frombuffer(run('ffmpeg','-loglevel','error','-ss',f'{t:.8f}','-i',video,'-frames:v',frames,'-pix_fmt','rgb24','-f','rawvideo','-').stdout,np.uint8).reshape(-1,1920,1080,3).astype('int16')
        head=read_at(0,2)
        last=read_at((n-1)/30-.006,1)[0]
        print(f"Full-frame loop step {np.abs(head[0]-last).mean():.3f}, ordinary step {np.abs(head[0]-head[1]).mean():.3f}")
if __name__=='__main__':main()
