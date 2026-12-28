# The film

What it is and how it should look: [docs/FILM.md](../docs/FILM.md). At the moment there is one shot, "The shadow", six seconds. Both ways of making it stand on the same room, the same bodies and the same timing.

| In ink | |
|---|---|
| [out/ink-1.png](out/ink-1.png) | One picture: the third swing |
| [out/ink-page.png](out/ink-page.png) | The comic page |
| [out/ink.mp4](out/ink.mp4) | The six seconds, twelve drawings a second |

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
| `sound/shadow.json`, `sound/play.js` | Every sound of the shot, by its name in `sandbox/js/audio.js`, which is only read |

## Making it

Python 3.13 and `pip install -r requirements.txt`, Node for the sound, ffmpeg for the film.

```
python ink/ink.py picture out/ink-1.png
python ink/ink.py page out/ink-page.png
python ink/ink.py film FOLDER            # 72 drawings, about 8 seconds each; --from and --to share them out
node sound/play.js sound/shadow.json shadow.wav
ffmpeg -framerate 12 -i FOLDER/%04d.png -i shadow.wav -vf "scale=1280:720:flags=lanczos,format=yuv420p" -r 24 \
  -c:v libx264 -preset slow -crf 17 -tune animation -c:a aac -b:a 160k -movflags +faststart -shortest out/ink.mp4
```

Everything is drawn and sounded by code in this repository.
