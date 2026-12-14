#!/bin/bash
# GIF loops from the raw app recordings + dark motion-graphic loops/stills from the finished video.
R=~/niryatiq-finale-video/public/rec; V=~/niryatiq-finale-video/out/niryatiq-finale.mp4; A=assets
gif() { # name src start dur speed width
  ffmpeg -y -loglevel error -ss $3 -t $4 -i $2 -vf "setpts=PTS/$5,fps=10,scale=$6:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" -loop 0 $A/$1.gif
  echo "$1 $(du -k $A/$1.gif | cut -f1)KB"
}
gif g-drop $R/d-drop.mp4 0.5 7 1 1100
gif g-nogo $R/d-desk.mp4 50.5 8.8 1 1100
gif g-matrix $R/d-matrix.mp4 0.3 8.7 1 1100
gif g-source $R/d-source.mp4 0 9.6 1 1100
gif g-accept $R/d-accept.mp4 0.8 5.8 1 1100
gif g-go $R/d-accept.mp4 100.5 7.1 1 1100
gif g-pack $R/d-pack.mp4 39.3 6.9 1 1100
gif g-handoff $R/d-handoff.mp4 29.5 6.2 1 1100
gif g-cha $R/d-cha.mp4 0 11.3 1.3 1100
gif g-call $R/d-call.mp4 0 18 1.4 1100
gif g-radar $R/x-radar.mp4 0.4 9 1.2 820
gif g-timeline $R/x-timeline.mp4 5.2 9.6 1.2 820
gif g-masters $R/x-masters.mp4 0.4 10.6 1.3 820
gif g-ask $R/d-ask.mp4 0.4 13 1.4 820
gif g-inbox $R/x-inbox.mp4 0.4 9.5 1.2 820
gif g-embed $R/embed.mp4 2 9 1 1100
gif g-arch $R/x-arch.mp4 1.5 12 1.2 1100
gif g-shp119 $R/x-shp119.mp4 55.6 14.4 1.3 1100
gif g-landing $R/landing.mp4 1.5 14 1.3 1100
# dark motion graphics from the video, captions cropped off (bottom band)
vgif() { ffmpeg -y -loglevel error -ss $2 -t $3 -i $V -vf "crop=1920:960:0:0,fps=10,scale=1100:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=96:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" -loop 0 $A/$1.gif; echo "$1 $(du -k $A/$1.gif | cut -f1)KB"; }
vgif v-route 0.7 7.8
vgif v-retype 29 9
vgif v-agents 77.3 30
still() { ffmpeg -y -loglevel error -ss $2 -i $V -frames:v 1 -vf "crop=1920:960:0:0" $A/$1.png; echo "$1 png"; }
still s-papers 26.5
still s-cost 49.5
still s-ps 61
still s-logo 64.3
still s-agents 120.5
still s-close 392
echo DONE
