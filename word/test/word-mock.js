// A stand-in for the add-in in Word: answers the questions of src/bridge.js from window.DOC and keeps what was sent.
window.DOC = { events: [], sent: [], calls: [], went: null };
(function () {
  var D = window.DOC, told = [];
  function base64(bytes) { return btoa(bytes.map(function (b) { return String.fromCharCode(b); }).join('')); }
  var answers = {
    ready: function () { return null; },
    language: function (q) { D.language = q.value; },
    selection: function () {
      return { start: 5, end: D.text || /<m:oMath|<w:object|<pic:pic/.test(D.selection) ? 9 : 5, text: D.text, size: 11, xml: D.selection, paraStart: 0, paraEnd: 9, paraXml: D.around };
    },
    above: function () { return D.body; },
    body: function () { return D.body; },
    replace: function (q) { D.sent.push(q.xml); return true; },
    texts: function () { return { items: D.texts || [], cursor: D.cursor || 0 }; },
    swap: function (q) { D.swapped = q.items; return true; },
    block: function (q) { D.sent.push(q.xml); return true; },
    numbers: function () { return D.events; },
    renumber: function (q) {
      D.renumbered = q;
      D.events.filter(function (e) { return e.number; }).forEach(function (e, i) { e.prefix = q.numbers[i].prefix; e.brackets = q.brackets; });
      return true;
    },
    point: function (q) { D.events.push({ name: q.name, text: 'Bab' }); return true; },
    unpoint: function (q) { D.events = D.events.filter(function (e) { return e.name !== q.name; }); return true; },
    gopoint: function (q) { D.went = q.name; return true; },
    step: function () { throw 'err.nomore'; },
    goto: function (q) { D.went = q.kind + q.nth; return D.around; },
    document: function () { return base64(D.file); },
    open: function (q) { D.opened = q.data.length; return true; }
  };
  D.tell = function (data) { told.forEach(function (f) { f({ data: data }); }); };
  Object.defineProperty(window.chrome || (window.chrome = {}), 'webview', { value: {
    addEventListener: function (name, f) { told.push(f); },
    postMessage: function (text) {
      var q = JSON.parse(text), a = { id: q.id };
      D.calls.push(q.op);
      try { a.result = answers[q.op](q); } catch (e) { if (typeof e !== 'string') throw e; a.key = e; }
      setTimeout(function () { D.tell(a); }, 0);
    }
  } });
}());
