//! Generated tables: characters, their LaTeX names and MathType's private codes.

/// Pairs of character and command; the first command listed for a character is the one written.
pub const SYM: &str = r#"
α alpha β beta γ gamma δ delta ϵ epsilon ε varepsilon ζ zeta η eta θ theta ϑ vartheta ι iota
κ kappa λ lambda μ mu ν nu ξ xi π pi ϖ varpi ρ rho ϱ varrho σ sigma ς varsigma τ tau
υ upsilon ϕ phi φ varphi χ chi ψ psi ω omega Γ Gamma Δ Delta Θ Theta Λ Lambda Ξ Xi Π Pi
Σ Sigma Υ Upsilon Φ Phi Ψ Psi Ω Omega
≤ leq ≤ le ≥ geq ≥ ge ≠ neq ≠ ne ≈ approx ≡ equiv ∼ sim ≃ simeq ≅ cong ∈ in ∉ notin ∋ ni
⊂ subset ⊃ supset ⊆ subseteq ⊇ supseteq ⊊ subsetneq ⊋ supsetneq ⊈ nsubseteq ⊉ nsupseteq
∝ propto ⊥ perp ⊥ bot ∥ parallel ∣ mid ∤ nmid ≪ ll ≫ gg ≺ prec ≻ succ ≼ preceq ≽ succeq
≾ precsim ≿ succsim ⩽ leqslant ⩾ geqslant ≲ lesssim ≳ gtrsim ⊢ vdash ⊣ dashv ⊨ models ≍ asymp
≐ doteq ≜ triangleq ≔ coloneqq
→ to → rightarrow ← leftarrow ← gets ↔ leftrightarrow ⇒ Rightarrow ⇐ Leftarrow
⇔ Leftrightarrow ⟹ implies ⟹ Longrightarrow ⟸ impliedby ⟸ Longleftarrow ⟺ iff ⟺ Longleftrightarrow
⟶ longrightarrow ⟵ longleftarrow ⟷ longleftrightarrow ↦ mapsto ⟼ longmapsto ↑ uparrow
↓ downarrow ↕ updownarrow ⇑ Uparrow ⇓ Downarrow ↗ nearrow ↘ searrow ↙ swarrow ↖ nwarrow
⇌ rightleftharpoons ⇄ rightleftarrows ⇀ rightharpoonup ↽ leftharpoondown ↼ leftharpoonup
↪ hookrightarrow ↩ hookleftarrow
× times ⋅ cdot ÷ div ± pm ∓ mp ∗ ast ∘ circ • bullet ∩ cap ∪ cup ∧ wedge ∧ land ∨ vee ∨ lor
⊕ oplus ⊖ ominus ⊗ otimes ⊙ odot ⊘ oslash ∖ setminus ∖ smallsetminus ⊎ uplus ⋆ star † dagger
‡ ddagger △ triangle ◊ diamond
∞ infty ∂ partial ∇ nabla ∀ forall ∃ exists ∄ nexists ∅ emptyset ∅ varnothing ℵ aleph ℏ hbar ℏ hslash
ℑ Im ℜ Re ℘ wp ℓ ell ¬ neg ¬ lnot ∠ angle … ldots … dotsc … dotso ⋯ cdots ⋯ dotsb ⋯ dotsi ⋯ dotsm ⋮ vdots ⋱ ddots
′ prime ∴ therefore ∵ because □ square □ Box ■ blacksquare ⊤ top ♣ clubsuit ♦ diamondsuit
⌣ smile ⌢ frown ƛ lambdabar ♥ heartsuit ♠ spadesuit ° degree √ surd ı imath ȷ jmath
⟨ langle ⟩ rangle ⌊ lfloor ⌋ rfloor ⌈ lceil ⌉ rceil ‖ Vert ‖ lVert ‖ rVert | vert | lvert
| rvert { lbrace } rbrace [ lbrack ] rbrack ∖ backslash ⟦ llbracket ⟧ rrbracket
⊓ sqcap ⊔ sqcup ⊑ sqsubseteq ⊒ sqsupseteq ⊏ sqsubset ⊐ sqsupset ≀ wr ⨿ amalg ▽ bigtriangledown △ bigtriangleup ◯ bigcirc
◁ triangleleft ▷ triangleright ⊲ vartriangleleft ⊳ vartriangleright ⊴ trianglelefteq ⊵ trianglerighteq
⊞ boxplus ⊟ boxminus ⊠ boxtimes ⊡ boxdot ⊛ circledast ⊚ circledcirc ⊝ circleddash ∔ dotplus ⋒ Cap ⋓ Cup ⊼ barwedge
⊻ veebar ⋎ curlyvee ⋏ curlywedge ⋇ divideontimes ⋉ ltimes ⋊ rtimes ⋋ leftthreetimes ⋌ rightthreetimes ⊺ intercal
≦ leqq ≧ geqq ≶ lessgtr ≷ gtrless ⋚ lesseqgtr ⋛ gtreqless ⋖ lessdot ⋗ gtrdot ⋘ lll ⋙ ggg ⪅ lessapprox ⪆ gtrapprox
≨ lneqq ≩ gneqq ⪇ lneq ⪈ gneq ⋦ lnsim ⋧ gnsim ≮ nless ≯ ngtr ≰ nleq ≱ ngeq ⊀ nprec ⊁ nsucc ⋠ npreceq ⋡ nsucceq
⋨ precnsim ⋩ succnsim ⪷ precapprox ⪸ succapprox ≼ preccurlyeq ≽ succcurlyeq ⋞ curlyeqprec ⋟ curlyeqsucc
≁ nsim ≇ ncong ≊ approxeq ∽ backsim ⋍ backsimeq ≂ eqsim ≏ bumpeq ≎ Bumpeq ≑ doteqdot ≓ risingdotseq ≒ fallingdotseq
≖ eqcirc ≗ circeq ⪖ eqslantgtr ⪕ eqslantless ⋐ Subset ⋑ Supset ⫅ subseteqq ⫆ supseteqq ⫋ subsetneqq ⫌ supsetneqq
⊩ Vdash ⊪ Vvdash ⊨ vDash ⊬ nvdash ⊭ nvDash ⊮ nVdash ⊯ nVDash ⋪ ntriangleleft ⋫ ntriangleright ⋬ ntrianglelefteq
⋭ ntrianglerighteq ∦ nparallel ⋔ pitchfork ≬ between ⋈ bowtie ∍ backepsilon
↚ nleftarrow ↛ nrightarrow ↮ nleftrightarrow ⇍ nLeftarrow ⇏ nRightarrow ⇎ nLeftrightarrow ⇕ Updownarrow
↞ twoheadleftarrow ↠ twoheadrightarrow ↢ leftarrowtail ↣ rightarrowtail ⇇ leftleftarrows ⇉ rightrightarrows
⇆ leftrightarrows ⇈ upuparrows ⇊ downdownarrows ⇚ Lleftarrow ⇛ Rrightarrow ⇝ rightsquigarrow ↭ leftrightsquigarrow
⇝ leadsto ⇠ dashleftarrow ⇢ dashrightarrow ⇁ rightharpoondown ⇋ leftrightharpoons ⇃ downharpoonleft ⇂ downharpoonright
↿ upharpoonleft ↾ upharpoonright ↰ Lsh ↱ Rsh ↶ curvearrowleft ↷ curvearrowright ↺ circlearrowleft ↻ circlearrowright
↫ looparrowleft ↬ looparrowright ⊸ multimap
ℶ beth ℷ gimel ℸ daleth ð eth ϝ digamma ϰ varkappa ℧ mho Ⅎ Finv ⅁ Game ∁ complement ∡ measuredangle ∢ sphericalangle
‵ backprime ★ bigstar ◊ Diamond ◊ lozenge ⧫ blacklozenge ▲ blacktriangle ▼ blacktriangledown ▶ blacktriangleright ◀ blacktriangleleft ▽ triangledown ♭ flat ♮ natural ♯ sharp
✓ checkmark ✠ maltese ® circledR Ⓢ circledS ¥ yen £ pounds ╱ diagup ╲ diagdown
⌜ ulcorner ⌝ urcorner ⌞ llcorner ⌟ lrcorner
"#;
/// Pairs: character, the same with a stroke through it.
pub const NEGATED: &str = "<≮=≠>≯←↚→↛↔↮⇐⇍⇒⇏⇔⇎∃∄∈∉∋∌∣∤∥∦∼≁≃≄≅≇≈≉≍≭≡≢≤≰≥≱≲≴≳≵≶≸≷≹≺⊀≻⊁≼⋠≽⋡⊂⊄⊃⊅⊆⊈⊇⊉⊑⋢⊒⋣⊢⊬⊨⊭⊩⊮⊫⊯⊲⋪⊳⋫⊴⋬⊵⋭";
pub const RELATIONS: &str = "=<>≤≥≠≈≡∼≃≅∈∉∋∌⊂⊃⊆⊇⊄⊅⊈⊉⊊⊋∝⊥∥∦∣∤≪≫≺≻≼≽≾≿⊀⊁→←↔⇒⇐⇔↦⟶⟵⟷⟹⟸⟺⟼⊏⊐⊑⊒≦≧≶≷⋚⋛≑≒≓≖≗≂≊⋈⊩⊪⊲⊳⊴⊵⋐⋑⋉⋊≁≇⋠⋡⪇⪈⋦⋧⊬⊭⊮⊯⋪⋫⋬⋭⫅⫆⪅⪆≏⋔⋞⋟⩰⇚⇛⇝⇠⇢↠↞↣↢⇇⇉⇍⇏⇎↚↛↮↼⇁≐≜≝≔≕≟≲≳⩽⩾≰≱≨≩⊢⊣⊨≍≬⇌⇋⇄⇆↪↩⇀↽∴∵:";
pub const BINARY: &str = "+−±∓×⋅÷∗∘∩∪∧∨⊕⊖⊗⊘⊙∖⊎⊔⊓•†‡⋆△▽≀*/·⊞⊟⊠⊡⊛⊚⊝∔⋒⋓⊼⊽⋎⋏⋇⋄◁▷◯⨿⊻⋋⋌⊺⌅";
/// MathType private code points.
pub const PRIVATE: [(u32, char); 52] = [(0xE901, '⩲'), (0xE902, '⩱'), (0xE90B, '⊇'), (0xE90C, '⊆'), (0xE922, '⋚'), (0xE92D, '⋛'), (0xE928, '≲'), (0xE929, '≳'), (0xE932, '≲'), (0xE933, '≳'), (0xE93A, '≾'), (0xE93B, '≿'), (0xE940, '⪯'), (0xE941, '⪰'), (0xE98F, '·'), (0xEA06, '≰'), (0xEA07, '≱'), (0xEA0B, '⊉'), (0xEA0C, '⊈'), (0xEA32, '⪉'), (0xEA33, '⪊'), (0xEA34, '≨'), (0xEA35, '≩'), (0xEA3A, '⋨'), (0xEA3B, '⋩'), (0xEA40, '⪵'), (0xEA41, '⪶'), (0xEA42, '⊈'), (0xEA43, '⊉'), (0xEA44, '⊊'), (0xEA45, '⊋'), (0xED01, '⅁'), (0xED03, 'ϝ'), (0xED10, 'ⅆ'), (0xED11, 'ⅇ'), (0xED12, 'ⅈ'), (0xED13, 'ⅉ'), (0xED16, 'ⅅ'), (0xEC07, '|'), (0xEC08, '|'), (0xEC09, '‖'), (0xEC0A, '‖'), (0xF8F0, '⌊'), (0xF8FB, '⌋'), (0xF8EE, '⌈'), (0xF8F9, '⌉'), (0x2329, '⟨'), (0x232A, '⟩'), (0x3008, '⟨'), (0x3009, '⟩'), (0x301A, '⟦'), (0x301B, '⟧')];
/// Code points of spaces and their widths in 1/18 em.
pub const SPACES: [(u32, i32); 21] = [(0xEF00, 0), (0xEF01, 0), (0xEF02, 3), (0xEF03, 4), (0xEF04, 5), (0xEF05, 18), (0xEF06, 36), (0xEF07, 3), (0xEF08, 1), (0xA0, 5), (0x20, 5), (0x2002, 9), (0x2003, 18), (0x2004, 6), (0x2005, 4), (0x2006, 3), (0x2009, 3), (0x200A, 1), (0x200B, 0), (0x202F, 3), (0x205F, 4)];
