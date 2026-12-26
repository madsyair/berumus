(async function () {
  // Outside Word, or without the internet, the pane still converts files.
  if (window.Office && window.BerumusOffice) await Promise.race([window.BerumusOffice.start(), new Promise((done) => setTimeout(done, 15000))]);
  for (const { src, code } of SCRIPTS) {
    const s = document.createElement('script');
    if (src) s.src = src; else s.textContent = code;
    const loaded = src && new Promise((done, failed) => { s.onload = done; s.onerror = () => failed(new Error(src)); });
    document.body.appendChild(s);
    await loaded;
  }
}());
