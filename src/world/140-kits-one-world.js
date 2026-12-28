  var KITS = {}, REALMS = {}, ORDER = [];
  function registerRealm(def) {
    if (!def || !def.id || KITS[def.id]) return; KITS[def.id] = def;
    if (KITS.dunes && KITS.above && !REALMS.world) { REALMS.world = worldDef(KITS.dunes, KITS.above); ORDER.push('world'); }
    if (REALMS.world) bootSoon();
  }

