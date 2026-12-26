  /* (load-perf, 2026-11-15: the serial-GPU boot) the text of a program's shader without the functions its main never
     reaches. Programs are joined at run time from the shared GLSL library, so each shader carried every function of the
     pieces it took: about half the batch's 430 KB never ran (the lab's phones compile the batch one program after another
     in the GPU process, 4.1-4.5 s on the A15, and every GPU job queues behind it; Chromium's compile and link of the
     pruned batch took about a quarter less). Only whole function definitions at the top level go; what is kept is the
     text as it was, byte for byte. Live: main, and every name in the text outside the definitions (globals, structs,
     blocks, #define bodies) and in the defines given before it (extra), then every name in a live function's
     definitions (all its overloads), to a fixed point. A name that is not a function is ignored; a definition that
     holds an unbalanced #if/#endif is kept. Deterministic: the same text in, the same text out */
  var PRUNE_ID = /[A-Za-z_]\w*/g, PRUNE_HEAD = /([A-Za-z_]\w*)\s*\(([^()]*)\)\s*$/, PRUNE_PP = /^[ \t]*#[ \t]*(if|ifdef|ifndef|endif)\b/gm;
  function pruneIds(t, out) { var m; PRUNE_ID.lastIndex = 0; while ((m = PRUNE_ID.exec(t))) out[m[0]] = 1; return out; }
  function pruneDefs(src) {   // the top-level function definitions: [{ name, a, b }] (src.slice(a, b) is the whole definition)
    var defs = [], n = src.length, i = 0, depth = 0, from = 0, open = -1, c, j, head, m, s;
    while (i < n) {
      c = src.charCodeAt(i);
      if (c === 47 && src.charCodeAt(i + 1) === 47) { j = src.indexOf('\n', i); i = j < 0 ? n : j; continue; }   // a // comment
      if (c === 47 && src.charCodeAt(i + 1) === 42) { j = src.indexOf('*/', i + 2); i = j < 0 ? n : j + 2; continue; }   // a /* */ comment
      if (c === 35 && depth === 0) {   // a preprocessor line at the top level (with its continuations): a boundary
        j = i; while (j > 0 && (src.charCodeAt(j - 1) === 32 || src.charCodeAt(j - 1) === 9)) j--;
        if (j === 0 || src.charCodeAt(j - 1) === 10) {
          while (i < n) { j = src.indexOf('\n', i); if (j < 0) { i = n; break; } if (src.charCodeAt(j - 1) !== 92) { i = j + 1; break; } i = j + 1; }
          from = i; continue;
        }
      }
      if (c === 123) { if (depth === 0) open = i; depth++; }
      else if (c === 125) {
        depth--;
        if (depth === 0 && open >= 0) {
          head = src.slice(from, open); m = PRUNE_HEAD.exec(head);
          if (m && head.indexOf('=') < 0 && !/\b(struct|uniform|buffer|in|out)\b\s*[A-Za-z_]\w*\s*$/.test(head.replace(PRUNE_HEAD, ''))) {
            s = from; while (s < open && /\s/.test(src[s])) s++;
            defs.push({ name: m[1], a: s, b: i + 1 });
          }
          open = -1; from = i + 1;
        }
      } else if (c === 59 && depth === 0) from = i + 1;
      i++;
    }
    return defs;
  }
  function pruneBalanced(t) { var d = 0, m; PRUNE_PP.lastIndex = 0; while ((m = PRUNE_PP.exec(t))) { d += m[1] === 'endif' ? -1 : 1; if (d < 0) return false; } return d === 0; }
  /* (SPEED, row 37, 2026-12-23) and the declarations nothing live reads. The A15's compile is the boot's biggest share
     (5-6 s cold, the land's three programs 3.3 s of it), and the lab's proxy (a program's link on SwiftShader: r 0.94
     against the A15 over its 20 programs) found dead text the prune above kept: a function named only in its own
     forward declaration, and uniforms and constants nothing reads (the landmark's text 36-38% smaller, its link about
     30% shorter). So the top-level statements are units too: a forward declaration (TYPE name(...);), a uniform that is
     no block, a const. Live: main and every name in the text outside the units (globals, structs, blocks, in/out,
     #define bodies) and in the defines given before it, then every name in a live unit, to a fixed point; a dead
     function goes with its forward declarations, a uniform or const statement goes when every name it declares is
     dead. An unused uniform is inactive in the linked program anyway, so nothing the engine reads changes */
  var PRUNE_DECL = /^(?:layout\s*\([^)]*\)\s*)?(uniform|const)\b/, PRUNE_QUAL = /^(?:highp|mediump|lowp|flat|smooth|centroid)$/;
  function pruneStmts(src, defs) {   // the top-level statements outside the definitions: [{ kind, names, a, b }]
    var out = [], i, from, n = src.length, edges = [0], k;
    for (i = 0; i < defs.length; i++) edges.push(defs[i].a, defs[i].b);
    edges.push(n);
    for (k = 0; k < edges.length; k += 2) {
      var a = edges[k], b = edges[k + 1], j = a, depth = 0, c;
      from = a;
      while (j < b) {
        c = src.charCodeAt(j);
        if (c === 47 && src.charCodeAt(j + 1) === 47) { var e = src.indexOf('\n', j); j = e < 0 || e > b ? b : e; from = j; continue; }
        if (c === 47 && src.charCodeAt(j + 1) === 42) { var e2 = src.indexOf('*/', j + 2); j = e2 < 0 ? b : e2 + 2; from = j; continue; }
        if (c === 35 && depth === 0) {
          var h = j; while (h > a && (src.charCodeAt(h - 1) === 32 || src.charCodeAt(h - 1) === 9)) h--;
          if (h === 0 || src.charCodeAt(h - 1) === 10) { while (j < b) { var e3 = src.indexOf('\n', j); if (e3 < 0 || e3 >= b) { j = b; break; } if (src.charCodeAt(e3 - 1) !== 92) { j = e3 + 1; break; } j = e3 + 1; } from = j; continue; }
        }
        if (c === 123 || c === 40 || c === 91) depth++;
        else if (c === 125 || c === 41 || c === 93) depth--;
        else if (c === 59 && depth === 0) {
          var s0 = from; while (s0 < j && /\s/.test(src[s0])) s0++;
          var t = src.slice(s0, j), m = PRUNE_DECL.exec(t), u = null;
          if (t.indexOf('{') < 0) {
            if (m) u = { kind: m[1], names: pruneDeclared(t.slice(m[0].length)), a: s0, b: j + 1 };
            else if (PRUNE_HEAD.test(t) && t.indexOf('=') < 0 && !/^\s*(?:precision|in|out|flat|smooth|centroid)\b/.test(t)) u = { kind: 'proto', names: [PRUNE_HEAD.exec(t)[1]], a: s0, b: j + 1 };
          }
          if (u && u.names.length) out.push(u);
          from = j + 1;
        }
        j++;
      }
    }
    return out;
  }
  function pruneDeclared(t) {   // the names a uniform or const statement declares (after its keyword): each top-level part's first name after the type
    var parts = [], d = 0, cur = '', i, c, names = [], w;
    for (i = 0; i < t.length; i++) { c = t[i]; if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; if (c === ',' && !d) { parts.push(cur); cur = ''; } else cur += c; }
    parts.push(cur);
    for (i = 0; i < parts.length; i++) {
      w = parts[i].replace(/\[[^\]]*\]/g, ' ').split('=')[0].match(/[A-Za-z_]\w*/g) || [];
      if (i === 0) { while (w.length && PRUNE_QUAL.test(w[0])) w.shift(); w.shift(); }   // (the qualifiers, then the type)
      if (w.length) names.push(w[w.length - 1]);
    }
    return names;
  }
  function glslPrune(src, extra) {
    if (!src || src.indexOf('main') < 0) return src;
    var defs = pruneDefs(src), by = {}, i, k, d, u, rest = '', at = 0;
    if (!defs.length) return src;
    for (i = 0; i < defs.length && defs[i].name !== 'main'; i++);
    if (i === defs.length) return src;   // (no main found at the top level: the text as it was)
    var stmts = pruneStmts(src, defs), units = /** @type {any[]} */ (defs.slice()), decl = {};
    for (i = 0; i < stmts.length; i++) units.push(stmts[i]);
    units.sort(function (x, y) { return x.a - y.a; });
    for (i = 0; i < units.length; i++) { rest += src.slice(at, units[i].a); at = units[i].b; }
    rest += src.slice(at);
    for (i = 0; i < defs.length; i++) { d = defs[i]; (by[d.name] = by[d.name] || []).push(d); }
    for (i = 0; i < stmts.length; i++) { u = stmts[i]; if (u.kind === 'proto') continue; for (k = 0; k < u.names.length; k++) (decl[u.names[k]] = decl[u.names[k]] || []).push(u); }
    var seen = pruneIds(rest + '\n' + (extra || ''), {}), live = {}, q = ['main'];
    for (k in seen) if (by[k] || decl[k]) q.push(k);
    while (q.length) {
      k = q.pop(); if (live[k]) continue; live[k] = 1;
      var L = (by[k] || []).concat(decl[k] || []);
      for (i = 0; i < L.length; i++) { var ids = pruneIds(src.slice(L[i].a, L[i].b), {}); for (var x in ids) if ((by[x] || decl[x]) && !live[x]) q.push(x); }
    }
    var out = '', cut = 0; at = 0;
    for (i = 0; i < units.length; i++) {
      u = units[i];
      var dead = u.names ? !u.names.some(function (nm) { return live[nm]; }) : !live[u.name];
      if (!dead || !pruneBalanced(src.slice(u.a, u.b))) continue;
      out += src.slice(at, u.a); at = u.b; cut++;
    }
    return cut ? out + src.slice(at) : src;
  }
