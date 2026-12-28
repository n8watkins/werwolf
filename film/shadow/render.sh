#!/bin/bash
# Renders the shot with Bloodshot on the processor. Everything it builds stays in the work folder, outside the repository.
#
#   BLOODSHOT=its checkout  FILM_TOOLS=folder with ffmpeg 8 and Open Image Denoise  WORK=folder  render.sh STEP
#
#   bake                          the room, the bodies and the timing for Bloodshot
#   build                         our film as a program
#   guides 1280x720 PASSES        what the denoiser has to know about the still room, once for every size
#   pictures 1280x720 SAMPLES FIRST LAST    pictures FIRST to LAST of the 144, finished, into WORK/1280x720; those already there are left alone
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); python=${PYTHON:-python3}; export BLOODSHOT_TRACE=cpu PYTHONDONTWRITEBYTECODE=1
run() { (cd "$BLOODSHOT" && ./target/shadow --scale 1 "$@"); }
case $1 in
  bake) "$python" "$here/bake.py" "$WORK/data" ;;
  build)
    mkdir -p "$BLOODSHOT/film-data"; ln -sf "$WORK"/data/{set.glb,bodies.glb,shot.bin} "$BLOODSHOT/film-data/"
    cp "$here/shadow.blood" "$BLOODSHOT/src/examples/flagship/"; (cd "$BLOODSHOT" && ./scripts/bloodshot build shadow) ;;
  guides)
    for bare in 1 2; do                                  # 1: the empty room, 2: only his own shoulder
      raw=$(mktemp -d "$WORK/raw.XXXX"); [ $bare = 1 ] && what=(guides "$WORK/guides-$2.npz") || what=(matte "$WORK/matte-$2.npy")
      BLOODSHOT_AOV_DIR=$raw BLOODSHOT_AOV=albedo,normal BLOODSHOT_SPP=1 run --size "$2" --stills "$raw/x" --at "$(seq -s, -f 'f%g' 0 $(($3 - 1)))" --set bare=$bare --set bounces=1
      "$python" "$here/develop.py" "${what[0]}" "$raw" "${what[1]}"; rm -r "$raw"
    done ;;
  pictures)
    to=$WORK/$2; mkdir -p "$to"; todo=(); for i in $(seq "$4" "$5"); do [ -f "$(printf "$to/%04d.png" "$i")" ] || todo+=("$i"); done
    while [ ${#todo[@]} -gt 0 ]; do                      # eight at a time, so that little is lost if it is stopped
      now=("${todo[@]:0:8}"); todo=("${todo[@]:8}"); raw=$(mktemp -d "$WORK/raw.XXXX"); list=$(IFS=,; echo "${now[*]/#/f}")
      BLOODSHOT_SPP=$3 run --size "$2" --stills "$raw/x" --at "$list" --negative --json | grep -o '"elapsed_ns":[0-9]*' || true
      for i in "${now[@]}"; do
        "$python" "$here/develop.py" picture "$raw/x/f$i.exr" "$WORK/guides-$2.npz" "$WORK/matte-$2.npy" "$(printf "$to/%04d.png" "$i")" --number "$i"
      done; rm -r "$raw"
    done ;;
esac
