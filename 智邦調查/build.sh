#!/bin/sh
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
LIB=${LIB:-/Users/wangshaocheng/lemo-opuscar}
export LIB
[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the Lemo-Opuscar library folder"; exit 1; }

cd "$LIB"
"$LIB/.venv/bin/python" core/tts/tts_zh.py "$HERE/lines.json" "$HERE/voices"
"$LIB/.venv/bin/python" core/tts/asr_check.py "$HERE/lines.json" "$HERE/voices" --lang zh
node core/render/events.mjs "$HERE"
"$LIB/.venv/bin/python" core/render/srt.py "$HERE/cues.json" "$HERE/subtitles_zh-TW.srt"
node core/render/video.mjs "$HERE" --fps 30 --workers 4 --out "$HERE/out/video.mp4"
"$LIB/.venv/bin/python" "$HERE/mix.py"
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/bis-alias-explainer.mp4" 30 0
node core/render/still.mjs "$HERE" 10 --out "$HERE/out" --prefix poster_
cp "$HERE/out/poster_10.jpg" "$HERE/poster.jpg"
echo "Done: $HERE/bis-alias-explainer.mp4"
