//! Equation tree -> LibreOffice Math (StarMath) text.
use crate::ast::{Node::*, *};
use crate::chars::*;
use crate::latex::split_relation;
use std::collections::BTreeSet;

const REL: &str = "= = < < > > ≤ <= ≥ >= ≠ <> ≈ approx ≡ equiv ∼ sim ≃ simeq ∈ in ∉ notin ∋ owns ⊂ subset ⊃ supset ⊆ subseteq ⊇ supseteq ⊄ nsubset \
⊅ nsupset ⊈ nsubseteq ⊉ nsupseteq ∝ prop ⊥ ortho ∥ parallel ∣ divides ∤ ndivides ≪ << ≫ >> → toward ≺ prec ≻ succ ≼ preccurlyeq ≽ succcurlyeq \
≾ precsim ≿ succsim ⊀ nprec ⊁ nsucc ⩽ leslant ⩾ geslant ⇒ drarrow ⇐ dlarrow ⇔ dlrarrow ≝ def";
const BIN: &str = "× times ⋅ cdot · cdot ÷ div ∗ * * * ∩ intersection ∪ union ∧ and ∨ or ⊕ oplus ⊖ ominus ⊗ otimes ⊙ odot ⊘ odivide ∖ setminus \\ setminus / slash ∘ circ";
const SUM: &str = "+ + − - - - ± +- ∓ -+";
const ATOM: &str = "∞ infinity ∂ partial ∇ nabla ∀ forall ∃ exists ∄ notexists ∅ emptyset ℵ aleph ℏ hbar ℑ Im ℜ Re ℘ wp ℝ setR ℕ setN ℤ setZ ℚ setQ \
ℂ setC … dotslow ⋯ dotsaxis ⋮ dotsvert ⋱ dotsdown ⋰ dotsup ← leftarrow ↑ uparrow ↓ downarrow , , : : ; ; ! ! . . ? ? ƛ lambdabar ( \\( ) \\) [ \\[ ] \\] \
{ \\lbrace } \\rbrace | \\lline ‖ \\ldline ⟨ \\langle ⟩ \\rangle ⌊ \\lfloor ⌋ \\rfloor ⌈ \\lceil ⌉ \\rceil ⟦ \\ldbracket ⟧ \\rdbracket";
const KNOWN: &str = "sin cos tan cot sinh cosh tanh coth arcsin arccos arctan arccot arsinh arcosh artanh ln log exp";

fn find(table: &'static str, c: char) -> Option<&'static str> {
    let mut w = table.split_ascii_whitespace();
    while let (Some(k), Some(v)) = (w.next(), w.next()) { if k.chars().next() == Some(c) { return Some(v); } }
    None
}
fn left(c: Option<char>) -> Option<&'static str> {
    Some(match c { Some('(') => "(", Some('[') => "[", Some('{') => "lbrace", Some('⟨') => "langle", Some('⌊') => "lfloor", Some('⌈') => "lceil", Some('⟦') => "ldbracket",
        Some('|') => "lline", Some('‖') => "ldline", None => "none", _ => return None })
}
fn right(c: Option<char>) -> Option<&'static str> {
    Some(match c { Some(')') => ")", Some(']') => "]", Some('}') => "rbrace", Some('⟩') => "rangle", Some('⌋') => "rfloor", Some('⌉') => "rceil", Some('⟧') => "rdbracket",
        Some('|') => "rline", Some('‖') => "rdline", None => "none", _ => return None })
}

/// How a piece of a row behaves in the StarMath grammar.
#[derive(Clone, Copy, PartialEq)]
enum Kind { Atom, Relation, Binary, Sign, Gap }
use Kind::*;
type Piece = (String, Kind);

/// A backslash right before the closing quote would make it part of the text.
fn quote(s: &str) -> String { format!("\"{}{}\"", s.replace('"', "”"), if s.ends_with('\\') { " " } else { "" }) }
fn or_braces(s: String) -> String { if s.is_empty() { "{}".into() } else { s } }

/// Put pieces together, adding {} where an operator lacks an operand.
fn join(parts: &[Piece]) -> String {
    let (mut out, mut operand): (Vec<&str>, bool) = (vec![], false);
    for (i, (text, kind)) in parts.iter().enumerate() {
        if matches!(kind, Relation | Binary) && !operand { out.push("{}") }
        out.push(text);
        if *kind == Gap { continue; }
        operand = *kind == Atom;
        if !operand && parts[i + 1..].iter().map(|p| p.1).find(|k| *k != Gap).is_none_or(|k| matches!(k, Relation | Binary)) {
            out.push("{}");
            operand = true;
        }
    }
    out.join(" ")
}

struct Writer { warnings: BTreeSet<&'static str> }

impl Writer {
    fn row(&mut self, n: &Node) -> String { join(&self.nest(n.items())) }

    /// Pieces of a row, with matching plain brackets grouped.
    fn nest(&mut self, items: &[Node]) -> Vec<Piece> {
        let mut stack: Vec<(char, Vec<Piece>)> = vec![(' ', vec![])];
        for n in items {
            let (base, scripts) = match n { Script { base: Some(b), sub, sup, pre: false } => (b.simple(), Some((sub, sup))), n => (n, None) };
            if let Some(c) = base.as_ch() {
                if OPENERS.contains(c) && scripts.is_none() { stack.push((c, vec![])); continue; }
                if stack.len() > 1 && index(CLOSERS, c).is_some_and(|i| index(OPENERS, stack.last().unwrap().0) == Some(i)) {
                    let (l, inner) = stack.pop().unwrap();
                    let mut t = format!("{} {} {}", left(Some(l)).unwrap(), or_braces(join(&inner)), right(Some(c)).unwrap());
                    if let Some((sub, sup)) = scripts { t += &self.scripts(sub, sup) }
                    stack.last_mut().unwrap().1.push((t, Atom));
                    continue;
                }
            }
            let p = self.piece(n);
            stack.last_mut().unwrap().1.push(p);
        }
        while stack.len() > 1 { // unmatched openers stay single characters
            let (l, inner) = stack.pop().unwrap();
            let outer = &mut stack.last_mut().unwrap().1;
            outer.push((find(ATOM, l).unwrap().into(), Atom));
            outer.extend(inner);
        }
        stack.pop().unwrap().1
    }

    fn group(&mut self, n: &Node) -> String { format!("{{{}}}", self.row(n)) }
    fn group_opt(&mut self, n: &Opt) -> String { n.as_ref().map_or("{}".into(), |n| self.group(n)) }
    /// Operand: bare when it is a single plain symbol, else in braces.
    fn arg(&mut self, n: &Node) -> String {
        match n.simple() {
            s @ Text { kind: "num", .. } => self.piece(s).0,
            Ch(c, "") if c.is_ascii_alphabetic() => c.to_string(),
            _ => self.group(n),
        }
    }

    fn char(&self, c: char, style: &str) -> Piece {
        if !style.is_empty() && (is_alpha(c) || c.is_ascii_digit()) {
            let s = if c.is_ascii() || is_greek(c) { c.to_string() } else { quote(&c.to_string()) };
            return (match style { "b" => "bold nitalic ", "bi" => "bold ital ", "up" => "nitalic ", _ => "ital " }.to_string() + &s, Atom);
        }
        if c == '□' { return ("<?>".into(), Atom); }
        if c == '¬' { return ("neg {}".into(), Atom); }
        for (table, kind) in [(REL, Relation), (BIN, Binary), (SUM, Sign), (ATOM, Atom)] {
            // LibreOffice treats some of these as symbols.
            if let Some(w) = find(table, c) { return (w.into(), if "⇒⇐⇔∘".contains(c) { Atom } else { kind }); }
        }
        if GREEK_UC.contains(c) { return (format!("nitalic {c}"), Atom); }
        if GREEK_LC.contains(c) || is_alpha(c) && (c as u32) < 0x250 { return (c.to_string(), Atom); }
        (quote(if c == '\'' { "′".to_string() } else { c.to_string() }.as_str()), Atom)
    }

    fn scripts(&mut self, sub: &Opt, sup: &Opt) -> String {
        sub.as_ref().map_or(String::new(), |n| "_".to_string() + &self.group(n)) + &sup.as_ref().map_or(String::new(), |n| "^".to_string() + &self.group(n))
    }
    fn limits(&mut self, under: &Opt, over: &Opt) -> String {
        under.as_ref().map_or(String::new(), |n| " csub ".to_string() + &self.group(n)) + &over.as_ref().map_or(String::new(), |n| " csup ".to_string() + &self.group(n))
    }

    fn piece(&mut self, n: &Node) -> Piece {
        let s = match n {
            Ch(c, style) => return self.char(*c, style),
            Space(w) => return (if *w >= 18 { vec!["~"; (*w / 18).min(100) as usize].join(" ") } else { "`".into() }, Gap),
            Row(_) => self.group(n),
            Text { s, kind: "num", .. } if is_digits(s) => s.clone(),
            Text { s, kind: "func", .. } if listed(KNOWN, s) => s.clone(),
            Text { s, kind: "func", .. } if !s.is_empty() && s.bytes().all(|b| b.is_ascii_alphabetic()) => format!("func {s}"),
            Text { s, bold, .. } => if *bold { "bold " } else { "" }.to_string() + &quote(s),
            Script { base, sub, sup, pre } => {
                let none = empty();
                let base = base.as_deref().unwrap_or(&none);
                if *pre {
                    let mut o = self.group(base);
                    if let Some(s) = sub { o += &format!(" lsub {}", self.group(s)) }
                    if let Some(s) = sup { o += &format!(" lsup {}", self.group(s)) }
                    format!("{{{o}}}")
                } else {
                    let b = match base.simple() { b @ (Fence { .. } | Text { bold: false, .. }) => self.piece(b).0, _ => self.arg(base) };
                    b + &self.scripts(sub, sup)
                }
            }
            Frac { num, den, kind } => {
                let (a, b) = (self.group(num), self.group(den));
                match *kind { "slash" => format!("{{{a} wideslash {b}}}"), "binom" => format!("left ( binom {a} {b} right )"), _ => format!("{{{a} over {b}}}") }
            }
            Root { body, index: Some(i) } => format!("{{nroot {} {}}}", self.group(i), self.group(body)),
            Root { body, .. } => format!("{{sqrt {}}}", self.group(body)),
            Fence { left: l, right: r, body } => format!("left {} {} right {}", left(*l).or(right(*l)).unwrap_or("none"), or_braces(self.row(body)), right(*r).or(left(*r)).unwrap_or("none")),
            Mid('|') => "mline".into(),
            Mid(c) => return self.char(*c, ""),
            BigOp { op, sub, sup, body, limits } => {
                let word = match op { '∑' => "sum", '∏' => "prod", '∐' => "coprod", '∫' => "int", '∬' => "iint", '∭' => "iiint", '∮' | '∲' | '∳' => "lint", '∯' => "llint", '∰' => "lllint", _ => "" };
                if "∲∳".contains(*op) { self.warnings.insert("the direction of a contour integral is not shown"); }
                let (word, scripts) = if word.is_empty() {
                    let c = match op { '∪' => '⋃', '∩' => '⋂', c => *c };
                    (format!("{{size *1.5 {}}}", quote(&c.to_string())), if *limits { self.limits(sub, sup) } else { self.scripts(sub, sup) })
                } else if *limits {
                    (word.into(), sub.as_ref().map_or(String::new(), |n| " from ".to_string() + &self.group(n)) + &sup.as_ref().map_or(String::new(), |n| " to ".to_string() + &self.group(n)))
                } else { (word.into(), self.scripts(sub, sup)) };
                format!("{word}{scripts} {}", self.group_opt(body))
            }
            UnderOver { base, under, over } => {
                let b = match base.simple().as_ch() { Some('⟶') => text("→", "text"), Some('⟵') => text("←", "text"), Some('⟷') => text("↔", "text"), _ => base.simple().clone() };
                format!("{{{}{}}}", self.group(&b), self.limits(under, over))
            }
            Accent { base, kind: "dbar", under } => { let w = if *under { "underline" } else { "overline" }; format!("{{{w} {{{w} {}}}}}", self.group(base)) }
            Accent { base, kind: "bar", under: true } => format!("{{underline {}}}", self.group(base)),
            Accent { base, kind, under } => {
                let wide = if matches!(base.simple(), Ch(..)) { None } else { match *kind { "tilde" => Some("widetilde"), "hat" => Some("widehat"), "vec" => Some("widevec"), "harpoon" => Some("wideharpoon"), "bar" => Some("overline"), _ => None } };
                let word = wide.or(match *kind { "ring" => Some("circle"), k @ ("dot" | "ddot" | "dddot" | "tilde" | "hat" | "vec" | "harpoon" | "check" | "breve" | "acute" | "grave" | "bar") => Some(k), _ => None });
                if let (Some(w), false) = (word, under) { format!("{{{w} {}}}", self.arg(base)) } else {
                    let mark = some(text(look(&MARKS, *kind).unwrap_or("˙"), "text"));
                    let limits = if *under { self.limits(&mark, &None) } else { self.limits(&None, &mark) };
                    format!("{{{}{limits}}}", self.group(base))
                }
            }
            Brace { body, note, top, square } => {
                if *square { self.warnings.insert("a horizontal square bracket became a curly brace"); }
                format!("{{{} {} {}}}", self.group(body), if *top { "overbrace" } else { "underbrace" }, self.group_opt(note))
            }
            Stack { rows, align: "=" } => format!("matrix{{{}}}", rows.iter().map(|r| {
                let (a, b) = split_relation(r);
                format!("alignr {} # alignl {}", self.group(&a), or_braces(self.row(&b)))
            }).collect::<Vec<_>>().join(" ## ")),
            Stack { rows, align } => { let w = side(align); format!("stack{{{}}}", rows.iter().map(|r| w.to_string() + &or_braces(self.row(r))).collect::<Vec<_>>().join(" # ")) }
            Matrix { rows, align, grid } => {
                if grid.as_ref().is_some_and(|g| g.lined()) { self.warnings.insert("the lines of a table were left out"); }
                let (w, cols) = (|i: usize| side(grid.as_ref().and_then(|g| g.cols.get(i)).map_or(align, |c| match c { 'l' => "l", 'r' => "r", _ => "c" })), rows.iter().map(Vec::len).max().unwrap_or(0));
                format!("matrix{{{}}}", rows.iter().map(|r| (0..cols).map(|i| w(i).to_string() + &or_braces(r.get(i).map_or(String::new(), |c| self.row(c)))).collect::<Vec<_>>().join(" # ")).collect::<Vec<_>>().join(" ## "))
            }
            Strike { body, kind } => {
                if *kind != "h" { self.warnings.insert("a slanted strike became a horizontal strike"); }
                format!("{{overstrike {}}}", self.group(body))
            }
            Boxed(body) => { self.warnings.insert("the box around the formula was left out"); self.group(body) }
            Color { body, colour } => {
                let c = |i: usize| u8::from_str_radix(colour.get(i..i + 2).unwrap_or("0"), 16).unwrap_or(0);
                format!("{{color rgb {} {} {} {}}}", c(0), c(2), c(4), self.group(body))
            }
            Size { body, factor } => format!("{{size *{factor} {}}}", self.group(body)),
            LongDiv { body, quotient } => {
                let o = format!("{{\"⟌\" overline {}}}", self.group(body));
                match quotient { Some(q) => format!("{{{o} csup {}}}", self.group(q)), None => o }
            }
        };
        (s, Atom)
    }
}
fn side(align: &str) -> &'static str { match align { "l" => "alignl ", "r" => "alignr ", _ => "" } }

/// -> formula text and what could not be expressed
pub fn to_starmath(tree: &Node) -> (String, Vec<&'static str>) {
    let mut w = Writer { warnings: BTreeSet::new() };
    let s = w.row(&lower(tree));
    (s, w.warnings.into_iter().collect())
}
