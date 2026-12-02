#!/bin/sh
# out cover W H framesdir : static cover 1.25 s crossfading (0.5 s) into gameplay frames 216..647 at 24 fps; no audio; H.264
set -e
ffmpeg -y -loglevel error -loop 1 -framerate 24 -t 1.25 -i "$2" -framerate 24 -start_number ${START:-216} -i "$5/%04d.png" -filter_complex \
 "[0]scale=$3:$4:flags=lanczos,format=yuv420p,setsar=1,fps=24[a];[1]trim=end_frame=432,scale=$3:$4:flags=lanczos,format=yuv420p,setsar=1,fps=24[b];[a][b]xfade=transition=fade:duration=0.5:offset=0.75" \
 -an -c:v libx264 -crf 20 -preset slow -maxrate 18M -bufsize 36M -pix_fmt yuv420p -movflags +faststart "$1"
ffprobe -v error -show_entries format=duration,size:stream=width,height,codec_name,nb_frames -of compact "$1"
