#!/usr/bin/env bash
# check: The world comes back whole from every interruption, and a long visit holds its GL objects, its calls and its heap
# (the SOAK lane, 2026-12-28) the fake page's soak sims (test/sims/soak.mjs, O.soak: a ledger of the context and a hand on
# the visit): the reference desktop and a phone hidden, frozen in the back/forward cache, their context lost and
# restored, turned, under reduced motion and locked, each in turn; after each the world drawn again at once, one loop,
# the same GL objects, listeners and timers, no GL call while lost or hidden and none with a dead object; and a phone's
# ten minutes: its GL objects and calls a frame held, its JS heap's growth under a bar. About 50 s, its three visits side
# by side
node --expose-gc test/sims/soak.mjs build/site
