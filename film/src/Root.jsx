import React, { useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, Audio, Composition, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import '@fontsource/eb-garamond/500.css';
import plan from '../data/shots.json';
import words from '../data/words.json';
import { five } from './five.js';
import { nine } from './nine.js';

const PAINT = { 5: five, 9: nine }, FPS = plan.fps, frames = (s) => Math.round(s * FPS);
export const W = 1920, H = 1080;

/* A shot is a function (canvas, second, frame). It paints 1920x1080, the smaller size is the same picture scaled. */
const Shot = ({ id }) => {
  const f = useCurrentFrame(), { width } = useVideoConfig(), ref = useRef(null);
  useLayoutEffect(() => { const c = ref.current.getContext('2d'), k = width / W; c.setTransform(1, 0, 0, 1, 0, 0); if (k === 1) PAINT[id](c, f / FPS, f); else { const b = document.createElement('canvas'); b.width = W; b.height = H; PAINT[id](b.getContext('2d'), f / FPS, f); c.imageSmoothingQuality = 'high'; c.drawImage(b, 0, 0, width, width * H / W); } }, [f, id, width]);
  return <canvas ref={ref} width={width} height={width * H / W} style={{ position: 'absolute', inset: 0 }} />;
};

/* Only for looking at the film by itself. In the game the page draws the words. */
const Words = ({ id }) => {
  const t = useCurrentFrame() / FPS, { width } = useVideoConfig(), l = words.lines.find((q) => q.shot === id && t >= q.at && t < q.at + q.long + 0.25), [wait] = useState(() => delayRender('font'));
  useLayoutEffect(() => { document.fonts.load('500 40px "EB Garamond"').then(() => continueRender(wait)); }, [wait]);
  return l ? <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: width * 0.034, fontFamily: '"EB Garamond", serif', fontWeight: 500, fontSize: width * 0.0245, color: '#ece5da', textShadow: '0 0 6px #000, 0 2px 10px #000' }}>{l.text}</AbsoluteFill> : null;
};

const Film = ({ subtitles, sound }) => {
  let at = 0;
  return <AbsoluteFill style={{ background: '#000' }}>
    {plan.shots.map((s) => { const from = at; at += frames(s.seconds); return <Sequence key={s.id} from={from} durationInFrames={frames(s.seconds)}><Shot id={s.id} />{subtitles ? <Words id={s.id} /> : null}</Sequence>; })}
    {words.lines.filter((l) => l.file).map((l) => { const i = plan.shots.findIndex((s) => s.id === l.shot), from = plan.shots.slice(0, i).reduce((a, s) => a + s.seconds, 0) + l.at; return <Sequence key={l.file} from={frames(from)}><Audio src={staticFile(l.file)} /></Sequence>; })}
    {sound ? <Audio src={staticFile('sound.wav')} /> : null}
  </AbsoluteFill>;
};

const long = plan.shots.reduce((a, s) => a + frames(s.seconds), 0), common = { component: Film, fps: FPS, durationInFrames: long, defaultProps: { subtitles: true, sound: true } };
export const Root = () => <><Composition id="film" {...common} width={1920} height={1080} /><Composition id="film-small" {...common} width={1280} height={720} /></>;
