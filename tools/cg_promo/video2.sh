#!/bin/sh
# Preview video from two real-time takes: cover (1.25 s) → take A → take B, 0.5 s crossfades, 24 fps, no audio, H.264.
# Every take was recorded frame-stepped at exactly 1/24 s of game time per frame, so 24 fps playback is real time (nothing sped up).
# args: out cover W H dirA startA framesA dirB startB framesB
set -e
OUT=$1 COV=$2 W=$3 H=$4 DA=$5 SA=$6 NA=$7 DB=$8 SB=$9; shift 9; NB=$1
OFF2=$(python3 -c "print(round(0.75 + $NA/24 - 0.5, 4))")
ffmpeg -y -loglevel error -loop 1 -framerate 24 -t 1.25 -i "$COV" -framerate 24 -start_number $SA -i "$DA/%04d.png" -framerate 24 -start_number $SB -i "$DB/%04d.png" -filter_complex \
 "[0]scale=$W:$H:flags=lanczos,format=yuv420p,setsar=1,fps=24,settb=1/24[c];[1]trim=end_frame=$NA,setpts=PTS-STARTPTS,scale=$W:$H:flags=lanczos,format=yuv420p,setsar=1,fps=24,settb=1/24[a];[2]trim=end_frame=$NB,setpts=PTS-STARTPTS,scale=$W:$H:flags=lanczos,format=yuv420p,setsar=1,fps=24,settb=1/24[b];[c][a]xfade=transition=fade:duration=0.5:offset=0.75[ca];[ca][b]xfade=transition=fade:duration=0.5:offset=$OFF2" \
 -an -r 24 -c:v libx264 -crf 20 -preset slow -maxrate 18M -bufsize 36M -pix_fmt yuv420p -movflags +faststart "$OUT"
ffprobe -v error -show_entries format=duration,size:stream=width,height,codec_name,nb_frames,r_frame_rate -of compact "$OUT"
