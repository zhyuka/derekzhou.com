  var OPENN = 16, SEEDR = attr('data-seed') === null ? 0 : parseInt(attr('data-seed'), 10) >>> 0;
  var SEED0 = (11 + (SEEDR % OPENN) * 0x9e3779b9) >>> 0, AFTER = false;
  var LOOKD = attr('data-look') === 'desk';
