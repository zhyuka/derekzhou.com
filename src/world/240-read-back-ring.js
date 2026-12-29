  var RB_N = 3, RB_SLOT = 65536, RB_FENCES = 4;
  var RB = { slots: [], fences: [], buf: new Uint8Array(RB_SLOT), lagged: false, lastPoll: -1, made: 0, polled: 0, reads: 0, readBytes: 0, skipped: 0, fenceSkipped: 0, lagN: 0, fix: false, pass: 0, catching: false };
  function rbInit() {
    RB.slots = []; RB.fences = []; RB.lagged = false;
    for (var i = 0; i < RB_N; i++) {
      var b = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, RB_SLOT, gl.STREAM_READ);
      RB.slots.push({ pbo: b, used: 0, ents: [], st: 0, frame: -1 });
    }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  }
  function rbForget() { RB.slots = []; RB.fences = []; RB.lagged = false; }
  function rbSlot(bytes) {
    var i, S;
    for (i = 0; i < RB.slots.length; i++) { S = RB.slots[i]; if (S.st === 1) return S.used + bytes <= RB_SLOT ? S : null; }
    for (i = 0; i < RB.slots.length; i++) { S = RB.slots[i]; if (S.st === 0) { S.st = 1; S.used = 0; S.ents.length = 0; S.frame = FRAMEN; return bytes <= RB_SLOT ? S : null; } }
    RB.skipped++;
    return null;
  }
  function rbRead(S, x, y, w, h, ent) {
    ent.off = S.used; ent.bytes = w * h * 4;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, S.pbo);
    gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, S.used);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    S.used += ent.bytes; S.ents.push(ent);
    if (REC) REC.fr.rbBytes += ent.bytes;
  }
  function rbFence() {
    if (RB.fences.length >= RB_FENCES) { RB.fenceSkipped++; return; }
    var f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), S = null;
    gl.flush();
    for (var i = 0; i < RB.slots.length; i++) if (RB.slots[i].st === 1) { S = RB.slots[i]; S.st = 2; break; }
    RB.fences.push({ s: f, slot: S, frame: FRAMEN, pass: RB.catching ? RB.pass : -1 }); RB.made++;
  }
  function rbPoll() {
    RB.lagged = false;
    if (!RB.fences.length) return;
    var F = RB.fences[0], r;
    if (RB.fix || HOLD.on || RB.catching) {
      if (RB.catching ? F.pass >= 0 && RB.pass - F.pass < 2 : FRAMEN - F.frame < 2) return;
      RB.polled++; r = gl.clientWaitSync(F.s, 0, 0);
      if (r === gl.TIMEOUT_EXPIRED) { RB.forced = (RB.forced || 0) + 1; r = gl.CONDITION_SATISFIED; }
    } else { RB.polled++; r = gl.clientWaitSync(F.s, 0, 0); }
    if (r === gl.TIMEOUT_EXPIRED) { RB.lagged = true; RB.lagN++; return; }
    if (r === gl.WAIT_FAILED) { RB.fences.shift(); return; }
    gl.deleteSync(F.s); RB.fences.shift();
    var S = F.slot; if (!S) return;
    if (S.used > 0) {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, S.pbo);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, RB.buf, 0, S.used);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      RB.reads++; RB.readBytes += S.used;
      for (var i = 0; i < S.ents.length; i++) rbDeliver(S.ents[i]);
    }
    S.st = 0; S.used = 0; S.ents.length = 0;
  }
  function rbDeliver(e) { if (e.k === 'probe') probeLand(e); else if (e.k === 'ground') groundHalf(e); }

