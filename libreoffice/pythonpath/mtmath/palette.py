"""Palette of the equation editor.  Page names go through tr(); entries are LaTeX; □ marks an empty slot."""

PALETTE = [
    ("Structures", r"""
\frac{□}{□} | {□}/{□} | □^{□} | □_{□} | □_{□}^{□} | {}_{□}^{□}□ | \sqrt{□} | \sqrt[□]{□} |
\left(□\right) | \left[□\right] | \left\{□\right\} | \left|□\right| | \left\|□\right\| |
\left\langle □\right\rangle | \left\lfloor □\right\rfloor | \left\lceil □\right\rceil |
\binom{□}{□} | \overbrace{□}^{□} | \underbrace{□}_{□} | \begin{cases}□ & □ \\ □ & □\end{cases} |
\left.□\right|_{□} | \begin{aligned}□ &= □ \\ &= □\end{aligned} | \boxed{□} | \cancel{□}"""),
    ("Sums & integrals", r"""
\sum_{□}^{□}□ | \sum_{□}□ | \prod_{□}^{□}□ | \coprod_{□}^{□}□ | \int □\,d□ | \int_{□}^{□}□\,d□ |
\iint_{□}□ | \iiint_{□}□ | \oint_{□}□ | \oiint_{□}□ | \bigcup_{□}^{□}□ | \bigcap_{□}^{□}□ |
\lim_{□\to□}□ | \lim_{□\to\infty}□ | \max_{□}□ | \min_{□}□ | \frac{d□}{d□} |
\frac{\partial □}{\partial □} | \frac{d^{2}□}{d□^{2}} | \nabla □ | \log_{□}□ | \ln □"""),
    ("Matrices", r"""
\begin{pmatrix}□ & □ \\ □ & □\end{pmatrix} | \begin{bmatrix}□ & □ \\ □ & □\end{bmatrix} |
\begin{vmatrix}□ & □ \\ □ & □\end{vmatrix} | \begin{matrix}□ & □ \\ □ & □\end{matrix} |
\begin{pmatrix}□ \\ □\end{pmatrix} | \begin{pmatrix}□ & □\end{pmatrix} |
\begin{pmatrix}□ & □ & □ \\ □ & □ & □ \\ □ & □ & □\end{pmatrix} |
\begin{bmatrix}□ & □ & □ \\ □ & □ & □ \\ □ & □ & □\end{bmatrix} |
\begin{vmatrix}□ & □ & □ \\ □ & □ & □ \\ □ & □ & □\end{vmatrix} |
\begin{pmatrix}□ & \cdots & □ \\ \vdots & \ddots & \vdots \\ □ & \cdots & □\end{pmatrix}"""),
    ("Operators", r"""
+ | - | \pm | \mp | \times | \cdot | \div | \ast | \circ | \oplus | \ominus | \otimes | \odot |
\cap | \cup | \setminus | \wedge | \vee | \neg | \forall | \exists | \nexists | \infty | \partial |
\nabla | \emptyset | \angle | \degree | \prime | \ldots | \cdots | \vdots | \ddots | \hbar | \ell"""),
    ("Relations", r"""
= | \neq | < | > | \leq | \geq | \approx | \equiv | \sim | \simeq | \cong | \propto | \ll | \gg |
\in | \notin | \ni | \subset | \supset | \subseteq | \supseteq | \nsubseteq | \perp | \parallel |
\mid | \nmid | \prec | \succ | \therefore | \because"""),
    ("Arrows", r"""
\to | \leftarrow | \leftrightarrow | \Rightarrow | \Leftarrow | \Leftrightarrow | \uparrow |
\downarrow | \mapsto | \rightleftharpoons | \xrightarrow{□} | \xleftarrow{□} |
\xrightarrow[□]{□} | \xrightleftharpoons[□]{□}"""),
    ("Greek", r"""
\alpha | \beta | \gamma | \delta | \epsilon | \varepsilon | \zeta | \eta | \theta | \vartheta |
\iota | \kappa | \lambda | \mu | \nu | \xi | \pi | \rho | \sigma | \tau | \upsilon | \phi |
\varphi | \chi | \psi | \omega | \Gamma | \Delta | \Theta | \Lambda | \Xi | \Pi | \Sigma |
\Phi | \Psi | \Omega"""),
    ("Accents & letters", r"""
\hat{□} | \widehat{□□} | \bar{□} | \overline{□□} | \underline{□} | \vec{□} |
\overrightarrow{□□} | \tilde{□} | \widetilde{□□} | \dot{□} | \ddot{□} | □' | □'' |
\mathbf{x} | \mathbb{R} | \mathbb{N} | \mathbb{Z} | \mathbb{Q} | \mathbb{C} | \mathcal{L} |
\text{text} | \quad"""),
]
SLOT = "□"


def entries(source):
    """Split a page; ' | ' separates entries (\\| and \\left| have no space before)."""
    return [" ".join(x.split()) for x in source.replace(" |\n", " | ").split(" | ") if x.strip()]
