> Full text of the [Google Doc](https://docs.google.com/document/d/1C2KEZ-jPS-i_F3_bipDl8e_fBAtYnQuWDMj1Gp5oeok/edit), copied word for word on December 26 2026.
>
> Short version: [PRD-SUMMARY.md](PRD-SUMMARY.md). Proposed first step: [GREYBOX.md](GREYBOX.md), which overrides hunger, feeding and growth values for the greybox only.

# Werewolf / Technical PRD

BROWSER DEMO • Product requirements • v0.3 • 26 December 2026

**Confirmed** Raw WebGL 2 and custom GLSL shaders, with no game engine or third-party renderer. Asset generation remains open. The proposed client uses plain JavaScript modules, Web Audio and HTML/CSS controls. Serve a single-player experience over HTTPS with no account or installation.

[Open the creative and gameplay outline](CREATIVE-OUTLINE.md)

## What the demo must prove

**Kernel** / Hunger threatens control. Witnesses shape what the city believes. Fear changes who ventures out next night. Dawn returns you to human form at the exact place you stopped, with persistent clothing damage. Target a 10–15 minute first run, then preview the next evening on the same street.

## Scope and priorities

**P0 • First playable build.** One street, five building fronts, one climbable tree, two connected roof jumps and a collision-safe return to the street. Start as a man. Change under player control, follow one trail and feed once. Run the same route with mouse and keyboard and with touch.

**P0 • Complete demo.** Add a farm lane, villagers, a watchman, injury and retry, one growth step, dawn reversal and a contextual morning. Support a full run without a human kill. If a human was consumed, preserve the brief finger reveal after vomiting. The merchant cutscene is an optional illustration only. Show one street responding at the next dusk without a page reload.

**P1 • After playtesting.** Add alternative paths, more villagers and richer incidental dialogue. A 20-foot form, destructible buildings, a full farming simulation and an open city are outside this release.

## How to use this PRD

Sections 1–3 explain the renderer and asset options. Sections 4–7 define the player experience, device targets and build order. Sections 8–11 specify game rules, engineering responsibilities and release tests. Numeric gameplay values are starting points for tuning. The renderer decision is final for this demo.

## 01 Cold Smoke’s actual graphics stack

The page loads js/main.js as a native module. js/gl.js obtains a webgl2 context and wraps shader programs, textures, meshes, framebuffers and per-frame uniform data. JavaScript coordinates the work. GLSL runs the vertex and fragment shader programs on the GPU. The client has no framework dependency or bundling step.

[Entry page and module boot](https://github.com/n8watkins/coldsmoke/blob/main/index.html)

[WebGL 2 utilities and capability checks](https://github.com/n8watkins/coldsmoke/blob/main/js/gl.js)

**Geometry** region.js generates mountain height data on the GPU. terrain.js displaces a hierarchy of grids with finer detail near the camera. forest.js builds several tree detail levels from the same branches. sdf.js turns mathematical distance fields into triangles for rider.js. pose.js drives the skeleton procedurally.

[Terrain renderer](https://github.com/n8watkins/coldsmoke/blob/main/js/terrain.js)

[Character mesh generation](https://github.com/n8watkins/coldsmoke/blob/main/js/sdf.js)

**Lighting** atmosphere.js calculates sky scattering on the GPU and matching ambient and sun lighting on the CPU. shading.js shares shadow sampling and surface lighting across opaque objects. particles.js renders airborne snow. post.js handles antialiasing resolve, atmospheric effects, bloom, motion blur and the final color curve.

[Shared lighting shaders](https://github.com/n8watkins/coldsmoke/blob/main/js/shading.js)

[Post-processing passes](https://github.com/n8watkins/coldsmoke/blob/main/js/post.js)

**Scaling** game.js adjusts internal resolution using GPU timing when available and frame timing otherwise. input.js unifies keyboard, touch and gamepad. Web Audio synthesis and Cloudflare multiplayer rooms are separate from the graphics pipeline.

[Frame loop and resolution control](https://github.com/n8watkins/coldsmoke/blob/main/js/game.js)

[Cold Smoke architecture](https://github.com/n8watkins/coldsmoke/blob/main/ARCHITECTURE.md)

## 02 Compare the implementation options

**A Original proposal** Generate all character and environment assets offline. Export validated meshes, textures, skin weights and animation clips. Bake two lighting states for static scenery. This gives precise control over the transformation but adds file transfer, decoding and GPU memory costs.

**B Cold Smoke approach** Generate meshes, textures and poses at page load or during play. This reduces asset downloads and allows extensive variation. It also puts generation work on the player’s device and requires custom modeling code for every anatomical detail.

**C Recommended hybrid** Keep the direct WebGL stack. Generate the farmer, wolf, villagers, modular houses and principal animation clips offline. Generate scent ribbons, pulse effects, fog, prop placement and contact corrections at runtime. This retains precise control over close-ups while keeping effects responsive to the player.

The hybrid introduces an offline asset preparation step. The browser still runs plain modules. If zero external art files becomes a requirement, prototype B on one face and one hand before committing to a complete procedural character.

## 03 Proposed hybrid asset contract and rendering

Package each character as a generated, rigged 3D model. Use a constrained glTF 2.0 export with indexed triangles, position, normal, UV, joint indices, weights, morph deltas and animation tracks. An offline converter writes versioned binary buffers and a small JSON manifest. Reject missing joints, inconsistent vertex order, invalid weights and broken texture references before publishing.

Use a shared skeleton with animated bone lengths and matching morph targets for face, hands and torso. Generate intermediate shapes from a common base mesh. Independent human and wolf meshes cannot be assumed to correspond vertex by vertex. Layer torn cloth and fur as separately controlled geometry. Test shoulder and jaw extremes before generating the full cast.

Render static buildings with blended day and night lightmaps, repeat props with instanced draws, and add one moving shadow for the hero. Draw opaque surfaces first, then depth-tested scent ribbons and mist, then tone mapping and the HTML interface. Make bloom optional. Preserve roof edges, prey direction and claw contacts at every quality level.

Reuse candidates include context setup, buffer management, timing and input patterns. First isolate references to snow uniforms, course data and rider state. Replace mountain terrain with simple building collision volumes and authored climb anchors. No multiplayer server is required.

## 04 Playable requirements and acceptance

**R1 Day to night** Use one world and persistent entity IDs. Walk from the pen to the stall. Trigger a heartbeat and a hand change, then advance time without reloading. The awning and bell tower remain in the same positions.

**R2 Transformation** Let the player steer and hold to resist or release to yield. Advance anatomy, collider height, locomotion and follow-camera distance together. Run the transition against a wall and in open space. Pass if the player can change direction without seeing through the body or getting trapped.

**R3 Hunt** Store timestamped trail samples along the prey path. Fade older samples, increase detection radius with hunger and grant acceleration only while following the trail forward. Turn across the trail to test that the bonus falls away. Mask faces and speech while preserving eyes, pulse and route visibility.

**R4 Traversal** Use a fixed simulation step, swept capsule movement and tagged handholds. Support a tree climb, wall scramble, two roof jumps and a ground recovery path. Apply damage above a tunable landing speed. A watchman can kill the wolf. Restart at the hunt checkpoint with a clean victim record.

**R5 Feeding and aftermath** A feed restores capped health, changes size once and records the target and site. Only the night clock starts dawn. Store the final resting position separately from every incident. Never relocate the player to a victim, home or clothing pickup.

**R6 Clothing** Growth stretches, tears and can destroy clothing. Retain surviving garments at dawn. If none survive, imply nudity through framing and place a stealable outfit on a reachable nearby prop before the camera settles. A village washing line, a cart or neatly folded clothes beside a chimney all work. The outfit is guaranteed. Taking it is optional. Use the ordinary interact action and keep the joke deadpan.

**R7 Hidden fear** In the first district, compare a quiet night, a disappearance and a witnessed attack. Record witnesses with line of sight who can report. Without a report, use missing-person dialogue. A reported sighting unlocks monster dialogue, fewer solitary walkers and extra patrols. Keep local fear hidden and track identification of the farmer separately. Preview the changed population using the same street and time of day.

**R8 Presentation trials** Test rain with spreading puddles, lantern reflections and paw splashes. Trial wet braking separately. Hold F or the touch scent button for first-person sniffing and short pursuits. Release or begin climbing to return to third person. Retain a third-person-only setting.

## 05 Controls and access

**Desktop** WASD moves, mouse turns, Space jumps or climbs, E interacts or feeds, primary click attacks and Shift resists during transformation. Escape pauses. Offer drag-to-look if pointer lock is unavailable.

**Phone** Landscape layout with a left stick, right drag for view, jump, attack and a contextual action button. Use separate pointer IDs so the player can steer, look and jump together. Clear held actions on interruption. Start audio after Play. Include subtitles, reduced pulse and shake, mute and an explicit horror content notice.

## 06 Performance gates to test

These are proposed targets. No device benchmarks have been run. Start with a cold-cache transfer budget of 10 MB through first control. At 20 Mbps and 80 ms round-trip latency, aim for control within 8 seconds. Prefetch the wolf during daytime and the aftermath during the hunt. Show retry if an asset fails.

Target 60 fps on an integrated-graphics laptop and 30 fps on physical midrange phones. Record median and 95th-percentile frame time, initial bytes, peak estimated texture memory and performance drift during a 15-minute run. Aim for 95th-percentile frame times below 20 ms desktop and 40 ms mobile.

Test current Chrome and Firefox on desktop, Safari on macOS and iPhone, and Chrome on Android. Record device, OS, browser version and quality tier. Lower internal resolution first, then shadow size, particle count and optional effects. Retain the transformation and navigation cues.

Pause on backgrounding. Restore resources and checkpoint after context loss. If WebGL 2 is unavailable, show a clear compatibility message and offer a recorded preview when available. Track preview views separately from playable completions.

## 07 Build order and release decision

**1** Prove the graphics pipeline on a single street with five facades, one tree and a controllable camera. Measure startup and frame time before adding effects.

**2** Test one steerable transformation and a roof jump on desktop and two phones. Capture the same camera angle at five transformation stages. Reject visible mesh openings, detached hands or foot sliding during planted poses.

**3** Connect pursuit, feeding, witness reports and the morning scene. Verify that incident history and the separate wake position survive checkpoint restore and clear on replay.

**4** Run five first-time playtests. Aim for four players to complete the hunt unaided and recognize the alley at dawn. If they get lost, revise landmarks and scent visibility before adding buildings.

Defer the 20-foot form, destructible streets, multiplayer and persistent campaign. Revisit scope after the route passes on touch and keyboard.

## 08 Playthrough and state transitions

**Day** / 0–3 minutes. Walk past the pen and oak to the market. A cut triggers a heartbeat, a nail change and a glimpse of scent. Ring the bell at dusk even if the player skips every conversation. The bread stall is optional.

**Dusk** / 3–5 minutes. Give the player time to seek cover. Start a 12-second body change after the second bell. Resisting can add up to eight seconds. Keep steering available throughout. Blend the camera from shoulder height to a wider chase view. Unlock sprint only when the wolf can plant all four limbs. Save the hunt checkpoint here.

**Hunt** / 5–12 minutes. Expose the cow trail near the pen and a human trail toward the alley. Make the first climb reachable from either. Let the player pursue at street level after a missed jump. The watchman investigates noisy landings, gives chase on sight and returns to patrol after losing sight for six seconds.

At high hunger, telegraph loss of control through heartbeats and involuntary head turns. At maximum hunger, test a short autonomous frenzy with fragmented views. Resolve contact with nearby actors in the simulation. A frenzy cannot invent a victim or witness. Restore control when it ends. Warn of dawn during the final 30 seconds of a proposed seven-minute night. Feeding never resets that clock.

**Morning** / 12–15 minutes. Fade scent, slow the stride and animate collapse and reversal in place. If airborne at dawn, finish the landing first. Keep the exact surface, elevation and position even on a roof. Allow a crouched recovery under low cover. Every resting area needs a human route out. Return control locally with clothing damage intact.

Show only consequences supported by recorded events. A human feeding triggers the brief retching and finger reveal once. A discovered body can draw the watch to its actual location. Livestock-only and uneventful nights skip the human reveal. After recovery, offer a next-evening preview and Replay.

## 09 Initial tuning values

Movement. Start at 1.6 m/s walking, 5 m/s wolf trot and 9 m/s sprint. Gain up to 25% extra speed over 1.5 seconds when following a fresh trail within 30 degrees of its forward direction. Fade the boost over half a second when leaving the trail. Reverse travel gives no bonus.

Scent. Sample a moving target every 0.25 seconds. Fade samples over 12 seconds. Keep a pulse on the stationary target. If the trail expires, use a directional heartbeat and a visual pulse to help reacquire it. Never show a trail through an opaque wall. Use shape and movement as well as color.

Hunger. Start at 60 out of 100 and add one point every four seconds of active pursuit. Detection radius grows from 10 to 30 metres across the range. A feed removes 40 hunger and restores 35 health, capped at 100. Each target can be consumed once. Apply a single 15% height increase on the first feed and check clearance before expanding the collider.

Damage. Begin with 100 health. A watchman strike costs 20 with a one-second hit cooldown. A fall of up to four metres is safe. Charge ten health per additional metre, capped at 100. Measure from the last supported surface to the landing surface. Cancel accumulated drop distance on a successful ledge catch.

Traversal. Start with two- and three-metre roof gaps and a clear landing area at least two metres deep. Allow jump input up to 120 ms before contact and 100 ms after leaving an edge. Snap only to a reachable tagged handhold with a clear path. A failed grab must release control back to falling immediately.

## 10 Engineering responsibilities

Simulation owns the world. Advance at a fixed 60 Hz, interpolate for rendering and reset elapsed time after backgrounding. Input maps touch and desktop actions into the same movement, look, jump, interact, attack and resist commands. A quality change must never alter speed, hunger or damage.

Character code owns posture, health, growth and collision. Test the destination capsule before changing shape. Where space is limited, use a crouched pose until clear. Retract the camera against geometry and ease back out when clear. At low quality keep contact poses and facial changes intact.

Scene data owns stable IDs, walkable surfaces, climb anchors, escape routes, outfit props, patrol routes and scent sources. Validate a reachable outfit and human exit for every resting area. Suppress duplicate NPCs and prevent deceased villagers from returning for the next dusk.

Snapshot phase, clock, position and supporting surface, health, hunger, growth, garment damage, outfit location and pickup state, incidents, consumed IDs, witness reports, local fear, civilian schedules and reveal status. Save at hunt start and after settling at dawn. Restore the full snapshot on retry. Replay and full refresh reset the demo.

Asset trial. Make one identical hand-to-claw close-up with runtime geometry and with an offline-generated mesh. Use the same camera and lighting. Compare time to first control, bytes transferred, estimated GPU memory, visible seams and frame times on one laptop and two phones. Select the lowest-cost approach that passes visual and steering checks. Apply the offline asset contract in section 3 only if using that pipeline.

## 11 Release checklist

**T01 • First load.** Start from an empty cache on each test device. Record time to first control, bytes and first shader stall. Interrupt the hunt download and verify Retry resumes without repeating completed interactions.

**T02 • Body and camera.** Transform in the street, beside a wall and under the awning. Hold resist for the entire change. Pass if the wolf emerges within 20 seconds, steering remains responsive and the camera never crosses a wall.

**T03 • Pursuit.** Follow, reverse, lose and reacquire a trail. Repeat muted. Pass if the speed bonus only applies forward and the target can be found without sound.

**T04 • Traversal.** Chain tree, roof, roof and alley using touch alone. Intentionally miss the second leap. Confirm damage matches the drop and the player can regain the route without a reset.

**T05 • Feeding and death.** Feed on the cow, try a second time and die to the watch. Verify one growth step, no human aftermath and a complete rollback on retry. Finish another run without meeting a merchant or consuming a human. Verify dawn still arrives.

**T06 • Consequences.** Test a witnessed attack, an unexplained absence and a quiet night. Check dialogue and civilian availability at the next dusk. Confirm one finger reveal only when human feeding occurred. Verify a witness to the beast alone cannot identify the farmer.

**T07 • Resilience.** Rotate the phone, background the tab, resume and simulate a lost graphics context. Confirm no stuck inputs, duplicated actors or skipped story phases. Verify the compatibility message when WebGL 2 fails.

**T08 • Wake location and clothing.** End in the farm village, alley, rooftop and mid-jump. Compare the settled position with the human wake position, including elevation. Test torn and destroyed clothes. With no clothes left, verify the nearby outfit can be stolen once or ignored. Reach the street on foot either way.

**T09 • Frenzy.** Let hunger peak both alone and near villagers. Verify the warning, temporary control loss and recovery. Check that only observed incidents produce eyewitness dialogue.

Release decision. Log build ID, device, browser, quality, timings, result and reproduction steps for each test. Block release on a broken story transition, unrecoverable fall, missing touch action or repeatable crash. If frame targets fail, reduce visual cost and repeat the same route before widening scope.

## Technical references

[Browser graphics reference / MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

[Touch implementation reference / MDN Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events)
