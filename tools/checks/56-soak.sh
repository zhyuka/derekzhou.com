#!/usr/bin/env bash
# check: The world comes back whole from every interruption, and a long visit holds its GL objects, its calls and its heap
# plant: {"file": "src/world/480-lost-context.js", "find": "GROUND.rd = 0; GROUND.ok = false; GROUND.got = 0; probeDropAll(); rbForget(); FREEQ.length = 0; poolReset();", "with": "GROUND.rd = 0; GROUND.ok = false; GROUND.got = 0; probeDropAll(); rbForget(); FREEQ.length = 0;", "why": "a restore that keeps the pools' objects of the lost context (they are handed to the new one)", "rebuild": true}
# plant: {"file": "src/world/383-targets-alloc-msaa.js", "find": "freeMS(TG.ms); if (TG.ch) TG.ch.forEach(freeTarget);", "with": "freeMS(TG.ms);", "why": "a resize that leaves the clouds' two accumulation targets behind (a phone turned leaks them)", "rebuild": true}
# plant: {"file": "src/world/460-boot-staged.js", "find": "    rafId = requestAnimationFrame(frame);", "with": "    rafId = requestAnimationFrame(frame); if (FRAMEN === 9000) requestAnimationFrame(frame);", "why": "a second loop beside the first (both draw every frame)", "rebuild": true}
# plant: {"file": "src/world/480-lost-context.js", "find": "LOST = true; MEMN.lost++; stop(); FRUN = false;", "with": "LOST = true; MEMN.lost++; FRUN = false;", "why": "a lost context whose loop goes on", "rebuild": true}
# plant: {"file": "src/world/460-boot-staged.js", "find": "    if (dt > 1000) dt = 0;", "with": "", "why": "the first frame back after a hidden page steps the flight DTMAX on (0.1 s: six frames at once)", "rebuild": true}
# plant: {"file": "src/world/360-engine-programs.js", "find": "return l[0] !== 'virga' || lateWhere();", "with": "return l[0] !== 'virga' || lateCan();", "why": "a restore that makes no virga program (a restored visit never draws a strand)", "rebuild": true}
# (the SOAK lane, 2026-12-28) the fake page's soak sims (test/sims/soak.mjs, O.soak: a ledger of the context and a hand on
# the visit): the reference desktop and a phone hidden, frozen in the back/forward cache, their context lost and
# restored, turned, under reduced motion and locked, each in turn; after each the world drawn again at once, one loop,
# the same GL objects (a restore's programs too), listeners and timers, no GL call while lost or hidden and none with a
# dead object, and after a hidden page and the back/forward cache the first frame back the frame left; and a phone's
# ten minutes: its GL objects and calls a frame held, its JS heap's growth under a bar. About 50 s, its three visits side
# by side
node --expose-gc test/sims/soak.mjs build/site
