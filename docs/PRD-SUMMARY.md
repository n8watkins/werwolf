# Technical PRD — summary
> Condensed from [PRD.md](PRD.md). If they disagree, PRD.md wins.
>
> Only in this summary, not in the Google Doc: the proposed five-stage growth and the district-specific hunter designs.

Baseline v0.3, December 26 2026. Raw WebGL 2/custom GLSL, plain JS modules, Web Audio, HTML/CSS, HTTPS, single-player. No engine or third-party renderer.
## Architecture
Fixed 60 Hz simulation, interpolated rendering, shared desktop/touch commands. Hybrid asset proposal: offline rigged meshes and clips, runtime scent ribbons, fog, props and contact corrections. Constrained glTF 2.0 with indexed geometry, normals, UVs, skin weights, morph deltas and tracks; shared skeleton, matching topology, animated bone lengths, separate cloth/fur. Validate assets. Static blended lightmaps, instancing, moving hero shadow, depth-tested scent, optional bloom. Reuse Cold Smoke WebGL utilities, not snow-specific logic.
## Requirements
- Persistent world IDs; seamless steerable transformation, camera/collider changes, collision safety.
- Timestamped scent samples, forward-following speed bonus, no scent through opaque walls; eyes and pulse readable.
- Swept capsule, tagged handholds, tree climb, two roof jumps, landing damage and recovery route.
- Feeding restores capped health, records victim/site, increases size; dawn controlled only by clock. One growth step in baseline demo; expanded five-stage art direction is a proposed extension.
- Exact dawn resting position, including elevation; persistent clothing; reachable optional outfit and human exit.
- Hidden district fear, witness reports, missing-person versus monster dialogue, patrol/crowd changes, separate identity suspicion.
- Rain, puddles, reflections, paw splashes; test wet braking; optional first-person scent and third-person-only setting.
- Hunger warnings and autonomous frenzy; no invented victims or witnesses; checkpoint rollback on death.
## Controls
WASD, mouse, Space jump/climb, E interact/feed, primary attack, Shift resist, F scent, Escape pause. Touch landscape stick, drag look, jump, attack and contextual action; independent pointers. Subtitles, reduced pulse/shake, mute, horror notice.
## Tuning (provisional)
Day 0–3 min; dusk 3–5; hunt 5–12; morning 12–15. Transformation 12 s plus up to 8 s resistance. Walk 1.6 m/s, trot 5, sprint 9; scent boost 25% within 30 degrees, builds 1.5 s, fades 0.5 s. Samples 0.25 s, fade 12 s. Hunger starts 60/100, +1 per 4 s pursuit, detection 10–30 m, feed -40 hunger/+35 health, first feed +15% height. Watch strike 20 damage, 1 s cooldown; safe fall 4 m, then 10 damage/m. Roof gaps 2–3 m, landing area 2 m; jump buffer 120 ms, coyote 100 ms.
## Performance and tests
10 MB cold transfer, control within 8 s at 20 Mbps/80 ms RTT; target 60 fps integrated laptop, 30 fps midrange phone; p95 frame times under 20/40 ms. Test Chrome/Firefox desktop, Safari macOS/iPhone, Chrome Android. Scale resolution, shadows, particles and effects without changing simulation. Pause background, restore context/checkpoint, compatibility notice.
Test cold load/retry, body/camera near walls, scent reverse/loss/mute, touch traversal, feeding/death, fear and identity, interruption/context loss, exact wake position/clothing, frenzy. Snapshot clock, position/surface, health, hunger, growth, garments, outfit, incidents, consumed IDs, witnesses, fear, schedules, reveal. Five first-time tests; aim four complete unaided and recognize dawn alley. Block broken transitions, unrecoverable falls, missing touch controls or repeatable crashes.
## Scope
Baseline defers 20-foot form, destruction, multiplayer, open city and persistent campaign. Expanded monster stages and district-specific hunter designs are creative additions pending implementation scope decision.
