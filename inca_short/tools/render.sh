#!/bin/bash
# tools/render.sh [chunks] [workers] -- the full render as a queue of short ranges, so one heavy shot can't hold a
# worker back and a fixed shot re-renders only its own chunks. Finished chunks are kept: delete one to redo it.
#   bash tools/render.sh 24 4      -> renders/frames/cNN.mp4, then renders/scene.mp4
cd "$(dirname "$0")/.."; N=${1:-24}; P=${2:-4}; F=$(python3 -c "import json;print(json.load(open('renders/cache/scene.json'))['frames'])")
mkdir -p renders/frames; rm -f renders/frames/chunks.txt
for ((i = 0; i < N; i++)); do printf "%02d %d %d\n" $i $((i * F / N)) $(((i + 1) * F / N)); printf "file 'c%02d.mp4'\n" $i >> renders/frames/chunks.txt; done |
  xargs -P "$P" -L 1 bash -c 'o=renders/frames/c$0.mp4; [ -s $o ] && exit 0; s=$SECONDS; node tools/capture.js range $1 $2 renders/frames/tmp$0.mp4 > renders/frames/c$0.log 2>&1 && mv renders/frames/tmp$0.mp4 $o && echo "chunk $0 ($1-$2) $((SECONDS - s)) s"'
ffmpeg -y -loglevel error -f concat -safe 0 -i renders/frames/chunks.txt -c copy renders/scene.mp4 && ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets,width,height -of csv=p=0 renders/scene.mp4
