# The opening film

What it is and how it should look: [docs/FILM.md](../docs/FILM.md). So far only shots 5 and 9, for the owner to look at: [out/shots-5-and-9.mp4](out/shots-5-and-9.mp4).

```
npm install
npm run film                 # the sound, then out/shots-5-and-9.mp4 in 1920x1080
npm run film film-small out/small.mp4     # 1280x720
npm run still -- --frame=100 # one picture, out/still.png
npm run studio               # look at it and move about in it
npm run check                # do the lists fit together
```

Remotion fetches its own browser. Where it cannot, `FILM_BROWSER=/path/to/chromium npm run film` takes one that is there.

| File | What is in it |
|---|---|
| `data/shots.json` | The shots and their lengths |
| `data/words.json` | Every line: place, length, who, how, and the file of the voice once it is recorded (into `public/`) |
| `data/sounds.json` | Every sound, by its name in `sandbox/js/audio.js`, which is only read |
| `src/people.js` | The outlines of shot 5 |
| `src/five.js`, `src/nine.js` | The two shots: a picture for any second, the same one every time |
| `src/head.js` | The one face, a relief that two lights fall on |
| `src/tools.js` | Rough outlines, light on an edge, grain |

The subtitles in the finished file are only there for looking at it by itself. Without them: `npm run film -- --props='{"subtitles":false}'`.

Licences: Remotion is free for a person or a company of up to three, a larger company needs its paid licence. The subtitles use EB Garamond (SIL Open Font License). Everything else is drawn and sounded by code in this repository.
