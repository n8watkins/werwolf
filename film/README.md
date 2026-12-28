# The film

What it is and how it should look: [docs/FILM.md](../docs/FILM.md). At the moment there is one shot, "The shadow", six seconds. Both ways of making it stand on the same room, the same bodies and the same timing.

| In ink | |
|---|---|
| [out/ink-1.png](out/ink-1.png) | One picture: the third swing |
| [out/ink-page.png](out/ink-page.png) | The comic page |
| [out/ink.mp4](out/ink.mp4) | The six seconds, twelve drawings a second |

| Realistic | |
|---|---|
| [out/shadow-1.png](out/shadow-1.png) | The man |
| [out/shadow-2.png](out/shadow-2.png) | Halfway |
| [out/shadow-3.png](out/shadow-3.png) | The wolf |
| [out/shadow.mp4](out/shadow.mp4) | The six seconds, 24 pictures a second |

## What is where

| File | What is in it |
|---|---|
| `shadow/room.py` | The room as solid forms: wall, beam, door, table, bowl, floor |
| `shadow/bodies.py` | The four bodies that throw the shadow. The wolf is the wolf of the game, posed anew (`shadow/wolf_mesh.js`, a copy of `look/js/wolf_mesh.js`) |
| `shadow/shot.py` | The six seconds as numbers: where the lantern looks, who stands before it, when the flame drowns |
| `ink/forms.py` | What the eye sees: for every point the form, the way it runs, how much light it gets, and where the shadow falls |
| `ink/pen.py` | The pen: strokes that swell and thin out and follow the form |
| `ink/draw.py` | One drawing, put together |
| `ink/ink.py` | The picture, the page and the film |
| `shadow/bake.py` | The room and the bodies for Bloodshot, with pictures of their surfaces made from numbers |
| `shadow/shadow.blood` | The shot in Bloodshot: camera, flame, smoke, moon |
| `shadow/develop.py` | From raw light to a finished picture: noise out, contrast, grain |
| `shadow/render.sh` | All the steps of the realistic film |
| `sound/shadow.json`, `sound/play.js` | Every sound of the shot, by its name in `sandbox/js/audio.js`, which is only read |

## Making the ink film

Python 3.13 and `pip install -r requirements.txt`, Node for the sound, ffmpeg for the film.

```
python ink/ink.py picture out/ink-1.png
python ink/ink.py page out/ink-page.png
python ink/ink.py film FOLDER            # 72 drawings, about 8 seconds each; --from and --to share them out
node sound/play.js sound/shadow.json shadow.wav
ffmpeg -framerate 12 -i FOLDER/%04d.png -i shadow.wav -vf "scale=1280:720:flags=lanczos,format=yuv420p" -r 24 \
  -c:v libx264 -preset slow -crf 17 -tune animation -c:a aac -b:a 160k -movflags +faststart -shortest out/ink.mp4
```

## Making the realistic film

The light is traced by [Bloodshot](https://github.com/anomalyco/bloodshot) (MIT) on the processor. Its folder and everything it builds stay outside this repository.

1. Take the source at commit `476feb6c4628605832fedeeea257ca92ed5d82a7`. Its own `scripts/install-toolchain.sh` fetches the Blood compiler and checks it against the sums written in it.
2. It needs a newer compiler and ffmpeg than most systems have. From conda-forge, in a folder of their own: `clang=20 clangxx=20 lld=20 ffmpeg=8 openimagedenoise pkg-config shaderc libxkbcommon fontconfig harfbuzz freetype fribidi icu cairo libpng libexif zlib wayland wayland-protocols libxcb xcb-util xcb-util-image xcb-util-keysyms xcb-util-cursor xcb-util-wm xcb-util-renderutil libglu libgl-devel libegl-devel xorg-libx11`.
   That folder goes into `PATH`, `CPATH`, `LIBRARY_PATH` and `PKG_CONFIG_PATH`. `BLOOD_CC` names a small script that calls this clang with the folder's `include` and `lib`, and with `-Wl,-rpath` to its `lib`.
3. wgpu-native v29 in the folder `WGPU_HOME`, and a Vulkan driver. It wants one even when only the processor works: Mesa's lavapipe will do.

```
export BLOODSHOT=its/folder FILM_TOOLS=the/conda/folder WORK=some/empty/folder
shadow/render.sh bake
shadow/render.sh build
shadow/render.sh guides 1280x720 40
shadow/render.sh pictures 1280x720 16 0 143      # about 40 seconds each on four cores; goes on where it was stopped
node sound/play.js sound/shadow.json shadow.wav
ffmpeg -framerate 24 -i $WORK/1280x720/%04d.png -i shadow.wav -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p \
  -c:a aac -b:a 160k -movflags +faststart -shortest out/shadow.mp4
```

The still pictures: the same with `1920x1080`, 24 passes and 24 samples, pictures 13, 78 and 116, two and a half minutes each.

Everything is drawn and sounded by code in this repository.
