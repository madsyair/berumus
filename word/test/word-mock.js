window.DOC = { sent: [], went: null };
(function () {
  var D = window.DOC, P = { items: [{ select: function () { D.went = 0; } }, { select: function () { D.went = 1; } }, { select: function () { D.went = 2; } }, { select: function () { D.went = 3; } }, { select: function () { D.went = 4; } }, { select: function () { D.went = 5; } }], load: function () {} };
  function range(kind) {
    var r = { font: { size: 11 }, load: function () {}, getOoxml: function () { return { value: D[kind] }; }, getRange: function () { return range(kind); }, expandTo: function () { return range('body'); },
      delete: function () {}, select: function () {}, insertOoxml: function (x) { D.sent.push(x); return range('selection'); },
      insertParagraph: function () { return range('around'); }, getNextOrNullObject: function () { return { isNullObject: true, load: function () {} }; } };
    Object.defineProperty(r, 'text', { get: function () { return kind === 'around' ? 'teks' : D.text; } });
    r.paragraphs = kind === 'body' ? P : { items: [1], load: function () {}, getFirst: function () { return range('around'); }, getLast: function () { return range('around'); } };
    r.parentBody = { paragraphs: P };
    return r;
  }
  var fields = { items: [{ code: ' SEQ Equation ', updateResult: function () {} }], load: function () {} };
  window.Word = { run: function (f) {
    var body = range('body'); body.fields = fields;
    return f({ sync: function () { return Promise.resolve(); }, document: { body: body, getSelection: function () { return range('selection'); } },
      application: { createDocument: function (b) { return { open: function () { D.opened = b.length; } }; } } });
  } };
  window.Office = { onReady: function (f) { setTimeout(function () { f({ host: 'Word' }); }, 0); return Promise.resolve(); },
    context: { requirements: { isSetSupported: function () { return true; } }, document: { getFileAsync: function (t, o, f) {
      f({ status: 'succeeded', value: { sliceCount: 1, closeAsync: function () {}, getSliceAsync: function (i, g) { g({ status: 'succeeded', value: { data: D.file } }); } } });
    } } } };
}());
