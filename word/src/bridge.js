// The line to the add-in in Word (addin/Pane.cs): questions { id, op, ... } go out, { id, result | key | error } come back,
// and the buttons of the ribbon arrive as { command }.
import { EqError } from './ast.js';

const port = window.BerumusPort || (window.chrome && window.chrome.webview); // Word on the Mac: office.js
const open = {};
let last = 0, onCommand = null;

export const connected = () => !!port;

export function ask(op, request) {
  if (!port) return Promise.reject(new EqError('err.word'));
  return new Promise((resolve, reject) => {
    last += 1;
    open[last] = { resolve, reject };
    port.postMessage(JSON.stringify(Object.assign({ id: last, op }, request)));
  });
}

/** From now on the ribbon's buttons are answered. */
export function listen(command) {
  if (!port) return;
  onCommand = command;
  ask('ready');
}

if (port) {
  port.addEventListener('message', (e) => {
    const m = e.data;
    if (m.command) { onCommand(m.command); return; }
    const { resolve, reject } = open[m.id];
    delete open[m.id];
    if (m.key) reject(new EqError(m.key));
    else if (m.error) reject(new Error(m.error));
    else resolve(m.result);
  });
}
