// The keys of the buttons on Berumus's tab: this letter with Ctrl+Alt+Shift, on the Mac with Command+Option+Shift.
// addin/Ribbon.xml has the same letters as KeyTips, and the add-in takes them from there; build.mjs writes them for the Mac.
// Not used on purpose: S (Styles in Word), V (paste without format), R (records the screen in GNOME), Q (Command+Option+Shift+Q logs out).
export const LETTERS = { new: 'N', load: 'E', toggle: 'T', fromlatex: 'L', number: 'F', numbering: 'M', renew: 'U', previous: 'B', following: 'J',
  convert: 'C', settings: 'O', about: 'H' };

/** Is this a Mac?  There Ctrl+Alt+Shift is Command+Option+Shift. */
export const onMac = () => /Mac/.test(navigator.platform);
export const shown = (command) => (onMac() ? '\u2325\u21e7\u2318' : 'Ctrl+Alt+Shift+') + LETTERS[command];

/** The command of a pressed key, or null. */
export function pressed(e) {
  if (!e.altKey || !e.shiftKey || (onMac() ? !e.metaKey || e.ctrlKey : !e.ctrlKey || e.metaKey)) return null;
  if (e.getModifierState && e.getModifierState('AltGraph')) return null; // AltGr writes letters on many keyboards
  const letter = String.fromCharCode(e.keyCode); // e.key is another character with Option
  return Object.keys(LETTERS).filter((c) => LETTERS[c] === letter)[0] || null;
}
