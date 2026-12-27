(async function () {
  // Outside Word, or without the internet, the pane still converts files.
  if (window.Office && window.BerumusOffice) await Promise.race([window.BerumusOffice.start(), new Promise((done) => setTimeout(done, 15000))]);
  // Links go to the browser, not into the pane.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[target=_blank]'), word = window.BerumusPort && window.Office.context;
    if (!a || !word || !word.requirements.isSetSupported('OpenBrowserWindowApi', '1.1')) return;
    e.preventDefault();
    word.ui.openBrowserWindow(a.href);
  });
  for (const src of ["lib/core/berumus.js","app.js","mathjax-config.js","lib/mathjax/startup.js","begin.js"]) {
    const s = document.createElement('script');
    s.src = src;
    const loaded = new Promise((done, failed) => { s.onload = done; s.onerror = () => failed(new Error(src)); });
    document.body.appendChild(s);
    await loaded;
  }
}());
