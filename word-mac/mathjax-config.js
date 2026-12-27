// How MathJax draws the equations in the pane.  A file of its own: the page allows no scripts inside itself.
window.MathJax = {
  startup: { typeset: false },
  loader: { load: ['core', 'input/tex-full', 'output/svg'] },
  // Without the parts that make links, styles and classes, or load other parts: equations come from documents.
  tex: { packages: { '[-]': ['html', 'require', 'autoload'], '[+]': ['ams', 'boldsymbol', 'enclose', 'cancel', 'mathtools', 'unicode'] }, macros: window.Equations.MACROS },
  svg: { fontCache: 'none' },
  options: { enableAssistiveMml: false }
};
