# The film

What it is and how it should look: [docs/FILM.md](../docs/FILM.md). First the whole film is made in ink, then the same film realistic. Here is what there is so far. Many shots still have faults: [REPAIRS.md](REPAIRS.md) lists them and says how to go on.

| In ink | |
|---|---|
| **[out/ink-film.mp4](out/ink-film.mp4)** | **The whole film in ink: 90 seconds, 1080 drawings, with sounds. The voices are missing, so there are no words yet** |
| [out/board.png](out/board.png) | The storyboard: one drawing for each of the 14 shots |
| [out/board.mp4](out/board.mp4) | The same drawings as a film of 90 seconds, with sounds and the words as subtitles |
| [out/ink-01.mp4](out/ink-01.mp4) | Shot 1: the stick that is cut and split |
| [out/ink-02.mp4](out/ink-02.mp4) | Shot 2: the stick on its nail, three bowls, the horse Wat carves |
| [out/ink-03.mp4](out/ink-03.mp4) | Shot 3: the bell, and everybody stands still but Agnes |
| [out/ink-04.mp4](out/ink-04.mp4) | Shot 4: the light in the cracks, the door, the riders |
| [out/ink-05.mp4](out/ink-05.mp4) | Shot 5: Tom on his knees, and the lantern that stops on Wat |
| [out/ink-06.mp4](out/ink-06.mp4) | Shot 6: Wat lets go and walks to the carriage |
| [out/ink-07.mp4](out/ink-07.mp4) | Shot 7: the blow as a shadow, the cut palm, the hand on his brow |
| [out/ink-08.mp4](out/ink-08.mp4) | Shot 8: the light rides away, and a hand finds the horse in the mud |
| [out/ink-09.mp4](out/ink-09.mp4) | Shot 9: the three bowls, the lantern on the floor, and the shadow on the wall |
| [out/ink-10.mp4](out/ink-10.mp4) | Shot 10: he pushes himself out into the moonlight and pulls the door shut |
| [out/ink-11.mp4](out/ink-11.mp4) | Shot 11: the strip of moonlight under the door |
| [out/ink-12.mp4](out/ink-12.mp4) | Shot 12: over the city wall, and three lanterns go out |
| [out/ink-13.mp4](out/ink-13.mp4) | Shot 13: the title in the rain |
| [out/ink-14.mp4](out/ink-14.mp4) | Shot 14: the eyes open, the first colour |
| [out/ink-1.png](out/ink-1.png), [out/ink-page.png](out/ink-page.png), [out/ink.mp4](out/ink.mp4) | "The shadow": a picture, a comic page, the six seconds |

| Realistic | |
|---|---|
| [out/shadow-1.png](out/shadow-1.png), [out/shadow-2.png](out/shadow-2.png), [out/shadow-3.png](out/shadow-3.png) | "The shadow": the man, halfway, the wolf |
| [out/shadow.mp4](out/shadow.mp4) | The six seconds, 24 pictures a second |
| [out/real-01.mp4](out/real-01.mp4) | Shot 1: the stick that is cut and split. A first version, the gloves still look like rubber |
| [out/real-13.mp4](out/real-13.mp4) | Shot 13: the title in the rain |

## What is where

| File | What is in it |
|---|---|
| `ink/film.py` | The ink film: one drawing, the storyboard, a whole shot, a finished clip |
| `ink/shots/s01.py` ... | One file for each shot: how long it is, who does what at which second, camera, light |
| `ink/solid.py`, `ink/strokes.py`, `ink/plate.py` | The pen. It sees solid forms lit by lamps, lays strokes along them, scratches light out of the black, and puts the one red thing on top |
| `forms/body.py`, `forms/folk.py`, `forms/cloth.py` | The people: bodies that take a pose, their hair, and clothes that fall by themselves |
| `forms/walk.py` | How somebody walks, with feet that stay where they were set down |
| `forms/riders.py`, `forms/beasts.py` | The lords on their horses; horse, goat, hen, hawk |
| `forms/things.py`, `forms/places.py` | Lantern, debt stick, bowls, the carved horse, the carriage; house, yard, lane, town |
| `real/film.py` | The realistic film: one picture, a whole shot, a finished clip. It takes every scene from `ink/shots/` |
| `real/shots.py` | How every shot is lit when it is realistic: which lamps, how far the shutter is open, where the air holds light |
| `real/stage.py`, `real/stuff.py` | The stage for the ray tracer, and what everything is made of |
| `real/air.py`, `real/between.py`, `real/grade.py` | Light in smoke and wet air; the picture between two traced ones; how light becomes a picture |
| `sound/film.json`, `sound/play.js` | What is heard and said in every shot, and when. The sounds go by their names in `sandbox/js/audio.js`, which is only read |

"The shadow" is older and has files of its own:

| File | What is in it |
|---|---|
| `shadow/room.py`, `shadow/bodies.py`, `shadow/shot.py` | The room, the four bodies that throw the shadow, and the six seconds as numbers. The wolf is the wolf of the game, posed anew (`shadow/wolf_mesh.js`, a copy of `look/js/wolf_mesh.js`) |
| `ink/forms.py`, `ink/pen.py`, `ink/draw.py`, `ink/ink.py` | The shot in ink |
| `shadow/bake.py`, `shadow/shadow.blood`, `shadow/develop.py`, `shadow/render.sh` | The shot in Bloodshot: surfaces, camera and light, development, all the steps |
| `sound/shadow.json` | Its sounds |

## Making the ink film

Python 3.13 and `pip install -r requirements.txt`, Node for the sound, ffmpeg for the film, the font Caladea (free, Apache licence) for the subtitles and the title.

```
forms/fetch.sh                           # once: the body the people stand on, from MakeHuman (CC0). It stays outside this repository
python ink/film.py look 5 OUT.png        # one drawing; --clay shows the forms in grey, --small is quick, --at 3.2 takes another second
python ink/film.py board                 # the drawings of the storyboard
python ink/film.py sheet                 # out/board.png
python ink/film.py reel                  # out/board.mp4
python ink/film.py shot 1                # every drawing of a shot, twelve a second; --from and --to share them out
python ink/film.py clip 1                # the finished shot with its sound
python ink/film.py whole                 # all the shots one after the other, out/ink-film.mp4
```

A drawing takes about ten seconds. Before that the clothes have to fall into place, which takes up to a minute for each person and is then kept in `forms/.cache`.

"The shadow":

```
python ink/ink.py picture out/ink-1.png
python ink/ink.py page out/ink-page.png
python ink/ink.py film FOLDER            # 72 drawings, about 8 seconds each; --from and --to share them out
node sound/play.js sound/shadow.json shadow.wav
ffmpeg -framerate 12 -i FOLDER/%04d.png -i shadow.wav -vf "scale=1280:720:flags=lanczos,format=yuv420p" -r 24 \
  -c:v libx264 -preset slow -crf 17 -tune animation -c:a aac -b:a 160k -movflags +faststart -shortest out/ink.mp4
```

## Making the realistic film

Also `pip install -r requirements-real.txt`: that is Blender as a Python package, 5.3. Nothing else is needed.

```
forms/fetch.sh                           # brings the skins too
python real/film.py look 1 OUT.png       # one picture; --size 640x360 --samples 16 is quick, --at 3.2 takes another second
python real/film.py shot 1               # every picture of a shot, 24 a second; goes on where it was stopped
python real/film.py clip 1               # the finished shot with its sound
python real/film.py whole                # all the shots one after the other, out/real-film.mp4
```

Only every second picture is traced, the one between is made from its neighbours. A traced picture takes not quite a minute on four cores, the whole film about fourteen hours.

## How "The shadow" was made realistic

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

Everything is drawn and sounded by code in this repository. The only thing from outside is the shape of a human body and the pictures of its skin, see `forms/fetch.sh`.
