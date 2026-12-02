#!/bin/sh
# CrazyGames preview videos: the static cover as the opening frame, crossfading into recorded gameplay; no audio; H.264 MP4, 24 fps, ~18.25 s.
set -e
mk() { # out cover W H gameplay-filter
ffmpeg -y -loglevel error -loop 1 -framerate 24 -t 1.25 -i "$2" -framerate 24 -i vid/L/%04d.png -filter_complex \
 "[0]scale=$3:$4,format=yuv420p,setsar=1,fps=24[a];[1]$5,format=yuv420p,setsar=1,fps=24[b];[a][b]xfade=transition=fade:duration=0.5:offset=0.75" \
 -an -c:v libx264 -crf 22 -preset medium -maxrate 16M -bufsize 32M -pix_fmt yuv420p -movflags +faststart "out/$1"
ffprobe -v error -show_entries format=duration,size -show_entries stream=width,height,codec_name,nb_frames -of compact "out/$1"; }
mk lumentide_preview_landscape_1920x1080.mp4 out/lumentide_cover_landscape_1920x1080.png 1920 1080 "scale=1920:1080"
mk lumentide_preview_portrait_1080x1620.mp4 out/cover_portrait_1080x1620.png 1080 1620 "crop=720:1080:600:0,scale=1080:1620:flags=lanczos,unsharp=5:5:0.5"
