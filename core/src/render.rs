//! Equation tree -> typeset boxes, following TeX's rules (The TeXbook, appendix G) with the
//! measurements of an OpenType math font.  -> SVG or WMF pictures.
use crate::ast::{Node::*, *};
use crate::chars::*;
use crate::font::{Cmd, Font, Part};
use crate::latex::split_relation;
use crate::mathml::math_char;
use crate::mtef::wmf_comments;
use crate::xml::encode;
use std::collections::BTreeSet;

const DISPLAY: usize = 0;
const TEXT: usize = 1;
const SCRIPT: usize = 2;
const SCRIPT2: usize = 3;

#[derive(Clone, Copy, PartialEq, Debug)]
enum Class { Ord, Op, Bin, Rel, Open, Close, Punct, Inner }
use Class::{Bin, Close, Inner, Open, Ord, Punct, Rel};
/// Space between neighbours: 0 none, 1 thin, 2 medium, 3 thick; negative: not in scripts.
const GLUE: [[i8; 8]; 8] = [[0, 1, -2, -3, 0, 0, 0, -1], [1, 1, 0, -3, 0, 0, 0, -1], [-2, -2, 0, 0, -2, 0, 0, -2], [-3, -3, 0, 0, -3, 0, 0, -3],
    [0; 8], [0, 1, -2, -3, 0, 0, 0, -1], [-1, -1, 0, -1, -1, -1, -1, -1], [-1, 1, -2, -3, -1, 0, -1, -1]];
const MU: [f64; 4] = [0.0, 3.0, 4.0, 5.0];

fn combining(kind: &str) -> char {
    match kind { "dot" => '\u{307}', "ddot" => '\u{308}', "dddot" => '\u{20db}', "ddddot" => '\u{20dc}', "tilde" => '\u{303}', "hat" => '\u{302}', "vec" => '\u{20d7}',
        "lvec" => '\u{20d6}', "lrvec" => '\u{20e1}', "harpoon" => '\u{20d1}', "lharpoon" => '\u{20d0}', "arc" => '\u{311}', "smile" | "breve" => '\u{306}',
        "check" => '\u{30c}', "acute" => '\u{301}', "grave" => '\u{300}', "ring" => '\u{30a}', _ => '\u{304}' }
}
/// Signs over or under more than one letter, stretched to its width.
fn wide_sign(kind: &str) -> Option<char> {
    Some(match kind { "vec" => '→', "lvec" => '←', "lrvec" => '↔', "harpoon" => '⇀', "lharpoon" => '↼', "arc" => '⏜', "smile" => '⏝', _ => return None })
}
fn long(c: char) -> char { match c { '⟶' => '→', '⟵' => '←', '⟷' => '↔', '⟹' => '⇒', '⟸' => '⇐', '⟺' => '⇔', c => c } }
fn substitute(c: char) -> Option<char> {
    Some(match c { '-' => '−', '*' => '∗', '·' => '⋅', '\'' => '′', 'ϒ' => 'Υ', '□' => '◻', '◻' => '□', 'ƛ' => 'λ', '\u{2003}' | '\u{a0}' => ' ', _ => return None })
}
fn char_class(c: char) -> Class {
    if is_relation(c) { Rel } else if is_binary(c) && !"/△".contains(c) || "+-".contains(c) { Bin } else if OPENERS.contains(c) { Open }
    else if CLOSERS.contains(c) || "!?".contains(c) { Close } else if ",;".contains(c) { Punct } else if "…⋯⋱⋰".contains(c) { Inner } else { Ord }
}

// ------------------------------------------------------------- boxes

/// y upwards
#[derive(Clone, Copy, Debug)]
enum Shape { Glyph { x: f64, y: f64, id: u16, s: f64 }, Rule { x: f64, y: f64, w: f64, h: f64 }, Line { x: f64, y: f64, x2: f64, y2: f64, t: f64 } }
type Colour = [u8; 3];

/// Drawing with a reference point.
#[derive(Clone, Default, Debug)]
struct Bx {
    w: f64, h: f64, d: f64, items: Vec<(Shape, Option<Colour>)>,
    /// correction to add behind it, not part of w
    italic: f64,
    /// one character: scripts attach by TeX's rule 18a
    single: bool,
    /// where an accent goes
    skew: Option<f64>,
}

impl Bx {
    fn new(w: f64, h: f64, d: f64) -> Bx { Bx { w, h, d, ..Bx::default() } }
    /// A box whose height and depth come from what is placed in it, even if negative.
    fn hollow(w: f64) -> Bx { Bx::new(w, -1e9, -1e9) }
    /// Draw other here and grow vertically (not horizontally).
    fn place(&mut self, o: &Bx, x: f64, y: f64) {
        self.items.extend(o.items.iter().map(|(s, c)| (match *s {
            Shape::Glyph { x: a, y: b, id, s } => Shape::Glyph { x: a + x, y: b + y, id, s },
            Shape::Rule { x: a, y: b, w, h } => Shape::Rule { x: a + x, y: b + y, w, h },
            Shape::Line { x: a, y: b, x2, y2, t } => Shape::Line { x: a + x, y: b + y, x2: x2 + x, y2: y2 + y, t },
        }, *c)));
        self.h = self.h.max(o.h + y);
        self.d = self.d.max(o.d - y);
    }
    /// Place other at the right end and widen by it.
    fn append(&mut self, o: &Bx) { let x = self.w; self.place(o, x, 0.0); self.w += o.w }
    fn rule(&mut self, x: f64, y: f64, w: f64, h: f64) {
        self.items.push((Shape::Rule { x, y, w, h }, None));
        self.h = self.h.max(y + h);
        self.d = self.d.max(-y);
    }
    fn coloured(mut self, c: Colour) -> Bx { for i in &mut self.items { i.1.get_or_insert(c); } self }
    /// The same box, treated as a composite nucleus.
    fn boxed(self) -> Bx { Bx { w: self.w + self.italic, italic: 0.0, single: false, skew: None, ..self } }
}

/// scale: product of the sizes chosen around it
#[derive(Clone, Copy)]
struct St { level: usize, cramped: bool, scale: f64 }
impl St {
    fn small(self) -> usize { if self.level < SCRIPT { SCRIPT } else { SCRIPT2 } }
    fn sup(self) -> St { St { level: self.small(), ..self } }
    fn sub(self) -> St { St { level: self.small(), cramped: true, ..self } }
    fn num(self) -> St { St { level: (self.level + 1).min(SCRIPT2), ..self } }
    fn den(self) -> St { St { cramped: true, ..self.num() } }
    fn cramp(self) -> St { St { cramped: true, ..self } }
}
fn widest(b: &[&Option<Bx>]) -> f64 { b.iter().filter_map(|b| b.as_ref()).map(|b| b.w).fold(0.0, f64::max) }

fn rgb(hex: &str) -> Colour { let v = u32::from_str_radix(hex, 16).unwrap_or(0); [(v >> 16) as u8, (v >> 8) as u8, v as u8] }

// ------------------------------------------------------------- typesetting

struct Setter<'a> { font: &'a Font, size: f64, scales: [f64; 4], missing: BTreeSet<char> }

impl<'a> Setter<'a> {
    fn new(font: &'a Font, size: f64) -> Self {
        let percent = |n| match font.constant(n) { p if p > 0.0 => p / 100.0, _ => 0.7 };
        Setter { font, size, scales: [1.0, 1.0, percent("ScriptPercentScaleDown"), percent("ScriptScriptPercentScaleDown")], missing: BTreeSet::new() }
    }

    fn em(&self, st: St) -> f64 { self.size * self.scales[st.level] * st.scale }
    fn unit(&self, st: St) -> f64 { self.em(st) / self.font.upem }
    fn c(&self, name: &str, st: St) -> f64 { self.font.constant(name) * self.em(st) / self.font.upem }
    fn axis(&self, st: St) -> f64 { self.c("AxisHeight", st) }

    // -- glyphs
    fn glyph(&self, id: u16, st: St) -> Bx {
        let (g, s) = (self.font.glyph(id), self.unit(st));
        Bx { w: g.w * s, h: (g.y1 * s).max(0.0), d: (-g.y0 * s).max(0.0), items: vec![(Shape::Glyph { x: 0.0, y: 0.0, id, s }, None)],
            italic: self.font.italic(id) * s, skew: Some(self.font.attach(id).map_or(g.w / 2.0 * s, |a| a * s)), single: true }
    }
    fn id_of(&self, c: char, st: St) -> Option<u16> {
        let id = self.font.glyph_of(c)?;
        let forms = if st.level >= SCRIPT { self.font.script_forms(id) } else { &[] };
        Some(if forms.is_empty() { id } else { forms[(st.level - SCRIPT).min(forms.len() - 1)] })
    }
    fn char(&mut self, c: char, st: St, style: &str) -> Bx {
        if let ('…' | '⋯', true) = (c, self.font.modern) { // TeX's dots: three, a thin space apart
            let dot = self.char(if c == '…' { '.' } else { '⋅' }, st, "up");
            let mut out = Bx::default();
            for i in 0..3 { if i > 0 { out.w += self.em(st) / 6.0 } out.append(&dot) }
            return out;
        }
        for candidate in [Some(math_char(c, style)), Some(c), substitute(c)].into_iter().flatten() {
            if let Some(id) = self.id_of(candidate, st) { return self.glyph(id, st); }
        }
        self.missing.insert(c);
        let em = self.em(st);
        let (mut b, t, w, h) = (Bx::new(0.6 * em, 0.65 * em, 0.0), 0.04 * em, 0.6 * em, 0.65 * em); // a visible empty frame
        for (x, y, rw, rh) in [(t, 0.0, w - 2.0 * t, t), (t, h - t, w - 2.0 * t, t), (t, 0.0, t, h), (w - 2.0 * t, 0.0, t, h)] { b.rule(x, y, rw, rh) }
        b
    }
    fn text(&mut self, s: &str, st: St, style: &str) -> Bx {
        let mut out = Bx::default();
        for c in s.chars() {
            if c.is_whitespace() { out.w += 0.333 * self.em(st); continue; }
            let b = self.char(c, st, style);
            out.append(&b);
            out.skew = b.skew;
        }
        out.single = s.chars().count() == 1;
        if !out.single { out.skew = None }
        out
    }

    /// Bracket or root of at least the given total height.
    fn tall(&mut self, c: char, size: f64, st: St, axis: bool) -> Bx {
        let Some(id) = self.font.glyph_of(c).or_else(|| self.font.glyph_of(substitute(c)?)) else { return self.char(c, st, "up") };
        let s = self.unit(st);
        if axis && "|‖".contains(c) { // plain lines instead of joined pieces
            let g = self.font.glyph(id);
            let bar = self.font.glyph_of('|').map_or(g, |b| self.font.glyph(b));
            let (thick, mut out) = ((bar.x1 - bar.x0) * s, Bx::new(g.w * s, 0.0, 0.0));
            let low = self.axis(st) - size.max((g.y1 - g.y0) * s) / 2.0;
            let (a, b) = (g.x0 * s, g.x1 * s - thick);
            for x in if a == b { vec![a] } else { vec![a, b] } { out.rule(x, low, thick, 2.0 * (self.axis(st) - low)) }
            return out;
        }
        let variants = self.font.variants(id, true);
        let enough = variants.iter().find(|v| v.1 * s >= size * 0.995); // sizes in the tables are rounded
        let parts = if enough.is_none() { self.font.parts(id, true) } else { vec![] };
        let mut b = if parts.is_empty() { self.glyph(enough.or(variants.last()).map_or(id, |v| v.0), st) } else { self.assemble(&parts, size, st, true) };
        b.single = false;
        if !axis { return b; }
        let mut out = Bx::hollow(b.w);
        out.place(&b, 0.0, (b.d - b.h) / 2.0 + self.axis(st));
        out.italic = b.italic;
        out
    }

    fn assemble(&self, parts: &[Part], size: f64, st: St, vertical: bool) -> Bx {
        let (s, overlap) = (self.unit(st), self.font.overlap());
        let (mut n, grows) = (0, parts.iter().any(|p| p.extender));
        let (row, joins, most, least) = loop {
            let row: Vec<Part> = parts.iter().flat_map(|p| std::iter::repeat_n(*p, if p.extender { n } else { 1 })).collect();
            if !row.is_empty() {
                let joins: Vec<f64> = row.windows(2).map(|w| w[0].end.min(w[1].start)).collect();
                let full: f64 = row.iter().map(|p| p.full).sum();
                let (most, least) = (full - overlap * joins.len() as f64, full - joins.iter().sum::<f64>());
                if most * s >= size || n > 400 || !grows { break (row, joins, most, least); }
            }
            n += 1;
        };
        let excess = (most - (size / s).max(least)).max(0.0);
        let room = match joins.iter().map(|j| j - overlap).sum::<f64>() { 0.0 => 1.0, r => r };
        let (mut out, mut at) = (Bx::default(), 0.0);
        for (i, p) in row.iter().enumerate() {
            let g = self.font.glyph(p.glyph);
            if vertical {
                out.items.push((Shape::Glyph { x: 0.0, y: (at - g.y0) * s, id: p.glyph, s }, None));
                out.w = out.w.max(g.w * s);
            } else {
                out.items.push((Shape::Glyph { x: if g.w == 0.0 { at - g.x0 } else { at } * s, y: 0.0, id: p.glyph, s }, None));
                out.h = out.h.max(g.y1 * s);
                out.d = out.d.max(-g.y0 * s);
            }
            at += p.full;
            if let Some(j) = joins.get(i) { at -= overlap + excess * (j - overlap) / room }
        }
        if vertical { out.h = at * s } else { out.w = at * s }
        out
    }

    /// Horizontal sign near the given width (at_least: covering it).
    fn wide(&self, c: char, width: f64, st: St, at_least: bool) -> Option<Bx> {
        let id = self.font.glyph_of(c)?;
        let (s, mut best) = (self.unit(st), id);
        for (v, size) in self.font.variants(id, false) {
            if at_least {
                best = v;
                if size * s >= width { return Some(self.trimmed(best, st)); }
            } else if size * s <= width + 1e-6 { best = v }
        }
        let parts = if at_least { self.font.parts(id, false) } else { vec![] };
        Some(if parts.is_empty() { self.trimmed(best, st) } else { self.assemble(&parts, width, st, false) })
    }
    /// Glyph moved so that its ink starts at x = 0.
    fn trimmed(&self, id: u16, st: St) -> Bx {
        let (g, s) = (self.font.glyph(id), self.unit(st));
        Bx { items: vec![(Shape::Glyph { x: -g.x0 * s, y: 0.0, id, s }, None)], ..Bx::new((g.x1 - g.x0) * s, g.y1 * s, -g.y0 * s) }
    }

    // -- rows
    fn row(&mut self, n: &Node, st: St) -> Bx { let a = self.atoms(n.items(), st); self.join(a, st) }
    fn opt(&mut self, n: &Opt, st: St) -> Option<Bx> { n.as_ref().map(|n| self.row(n, st).boxed()) }

    /// Class (None for space) and box of every item.
    fn atoms(&mut self, items: &[Node], st: St) -> Vec<(Option<Class>, Bx)> {
        let mut out = vec![];
        for n in items {
            match n {
                Space(w) => out.push((None, Bx::new(*w as f64 * self.em(st) / 18.0, 0.0, 0.0))),
                Row(_) => { let b = self.row(n, st).boxed(); out.push((Some(Ord), b)) }
                Color { body, colour } => { let c = rgb(colour); out.extend(self.atoms(body.items(), st).into_iter().map(|(k, b)| (k, b.coloured(c)))) }
                Size { body, factor } => out.extend(self.atoms(body.items(), St { scale: st.scale * factor, ..st })),
                BigOp { op, sub, sup, body, limits } => {
                    out.push((Some(Class::Op), self.bigop(*op, sub, sup, *limits, st)));
                    if let Some(b) = body { out.extend(self.atoms(b.items(), st)) }
                }
                _ => { let (k, b) = self.atom(n, st); out.push((Some(k), b)) }
            }
        }
        out
    }

    fn join(&self, atoms: Vec<(Option<Class>, Bx)>, st: St) -> Bx {
        let mut kinds: Vec<Option<Class>> = atoms.iter().map(|a| a.0).collect();
        let (mut previous, mut last) = (None, 0);
        for i in 0..kinds.len() { // rules 5 and 6: + as a sign, not an operation
            let Some(mut k) = kinds[i] else { continue };
            if k == Bin && matches!(previous, None | Some(Bin | Class::Op | Rel | Open | Punct)) { k = Ord; kinds[i] = Some(k) }
            if matches!(k, Rel | Close | Punct) && previous == Some(Bin) { kinds[last] = Some(Ord) }
            (previous, last) = (Some(k), i);
        }
        if previous == Some(Bin) { kinds[last] = Some(Ord) }
        let (mut out, mut previous) = (Bx::default(), None::<Class>);
        for (k, (_, b)) in kinds.into_iter().zip(&atoms) {
            let Some(k) = k else { out.w += b.w; continue };
            if let Some(p) = previous {
                let glue = GLUE[p as usize][k as usize];
                if glue > 0 || glue < 0 && st.level < SCRIPT { out.w += MU[glue.unsigned_abs() as usize] * self.em(st) / 18.0 }
            }
            out.append(b);
            out.w += b.italic;
            previous = Some(k);
        }
        if let [(_, b)] = &atoms[..] {
            out.w -= b.italic;
            (out.italic, out.skew, out.single) = (b.italic, b.skew, b.single);
        }
        out
    }

    fn atom(&mut self, n: &Node, st: St) -> (Class, Bx) {
        let em = self.em(st);
        match n {
            Ch(c, _) if c.is_whitespace() => (Ord, Bx::new(0.333 * em, 0.0, 0.0)),
            // LaTeX's \iff, \implies and \impliedby have a thick space on both sides, besides that of a relation.
            Ch('⟺' | '⟹' | '⟸', _) => {
                let (mut out, b) = (Bx::new(em / 3.6, 0.0, 0.0), self.char(n.as_ch().unwrap(), st, "up"));
                out.append(&b);
                out.w += em / 3.6;
                (Rel, out)
            }
            Ch('⋮' | '⋱', _) if self.font.modern => { // plain TeX's: dots 0.4 em apart, with room above
                let dot = self.char('.', st, "up");
                let (mut out, slanted) = (Bx::default(), *n == ch('⋱'));
                for i in 0..3 { out.place(&dot, if slanted { em * (0.055 + 0.44 * i as f64) } else { 0.0 }, em * (0.4 * (2 - i) as f64 - if slanted { 0.1 } else { 0.0 })) }
                (out.w, out.h) = (if slanted { 1.27 * em } else { dot.w }, 1.5 * em);
                (if slanted { Inner } else { Ord }, out)
            }
            Ch(c, style) => {
                let letter = LETTERS.contains(*c) || is_greek(*c) || "ıȷ".contains(*c);
                (char_class(*c), self.char(*c, st, if letter || style.starts_with('b') { style } else { "up" }))
            }
            Text { s, kind, bold } => {
                let style = if *bold { "b" } else { "up" };
                if *kind != "func" { return (Ord, self.text(s, st, style)); }
                let mut out = Bx::default();
                for (i, w) in s.split(' ').enumerate() {
                    let b = self.text(w, st, style);
                    if i > 0 { out.w += em / 6.0 }
                    out.append(&b);
                    out.skew = b.skew;
                }
                (Class::Op, out)
            }
            Script { base, sub, sup, pre } => {
                let number = matches!(base.as_ref().map(|b| b.simple()), Some(Text { kind: "num", .. }));
                let (kind, mut base) = base.as_ref().map_or((Ord, Bx::default()), |b| self.nucleus(b, st));
                base.single |= number; // TeX's scripts belong to the last digit alone
                if !pre { return (kind, self.scripts(&base, sub, sup, st, false)); }
                let mut left = self.scripts(&Bx::new(0.0, base.h, base.d), sub, sup, st, true);
                left.append(&base);
                left.italic = base.italic;
                (kind, left)
            }
            Frac { num, den, kind } => (Ord, self.frac(num, den, kind, st)), // LaTeX puts the fraction in braces
            Root { body, index } => (Ord, self.root(body, index, st)),
            Fence { left, right, body } => (Inner, self.fence(*left, *right, body, st)),
            Mid(c) => (Ord, self.char(*c, st, "up")),
            UnderOver { base, under, over } => {
                if let Some(c) = base.simple().as_ch().filter(|c| long(*c) != *c || "⇌⇄".contains(*c)) { return (Rel, self.long_arrow(c, under, over, st)); }
                let (kind, b) = self.nucleus(base, st);
                if kind == Class::Op && matches!(base.simple(), Text { .. }) && st.level != DISPLAY { return (kind, self.scripts(&b, under, over, st, false)); }
                (kind, self.limits(&b.boxed(), under, over, st))
            }
            Accent { base, kind, under } => self.accent(base, kind, *under, st),
            Brace { body, note, top, square } => (Class::Op, self.brace(body, note, *top, *square, st)),
            Matrix { .. } | Stack { .. } => (Ord, self.table(n, st, false)),
            Strike { body, kind } => {
                let b = self.row(body, st).boxed();
                let (t, mut out) = (self.c("FractionRuleThickness", st), Bx::new(b.w, 0.0, 0.0));
                out.place(&b, 0.0, 0.0);
                if *kind == "h" { out.rule(0.0, (b.h - b.d) / 2.0 - t / 2.0, b.w, t) }
                if matches!(*kind, "up" | "x") { out.items.push((Shape::Line { x: 0.0, y: -b.d, x2: b.w, y2: b.h, t }, None)) }
                if matches!(*kind, "down" | "x") { out.items.push((Shape::Line { x: 0.0, y: b.h, x2: b.w, y2: -b.d, t }, None)) }
                (Ord, out)
            }
            Boxed(body) => {
                let b = self.row(body, St { level: st.level.min(TEXT), cramped: false, ..st }).boxed();
                let (t, sep) = (0.04 * self.size, 0.3 * self.size);
                let (w, low, high) = (b.w + 2.0 * (sep + t), b.d + sep + t, b.h + sep + t);
                let mut out = Bx::new(w, 0.0, 0.0);
                out.place(&b, sep + t, 0.0);
                for (x, y, w, h) in [(0.0, -low, w, t), (0.0, high - t, w, t), (0.0, -low, t, high + low), (w - t, -low, t, high + low)] { out.rule(x, y, w, h) }
                (Ord, out)
            }
            LongDiv { body, quotient } => {
                let b = self.row(body, st).boxed();
                let (t, gap) = (self.c("OverbarRuleThickness", st), self.c("OverbarVerticalGap", st));
                let sign = self.tall(')', b.h + b.d + 2.0 * gap, st, false);
                let mut out = Bx::default();
                out.place(&sign, 0.0, b.h + gap + t - sign.h);
                out.place(&b, sign.w, 0.0);
                out.rule(sign.w * 0.35, b.h + gap, b.w + sign.w * 0.65, t);
                out.w = sign.w + b.w;
                if let Some(q) = self.opt(quotient, st) { out.place(&q, out.w - q.w, b.h + 2.0 * gap + t + q.d) }
                (Ord, out)
            }
            Row(_) | Space(_) | Color { .. } | Size { .. } | BigOp { .. } => (Ord, self.row(n, st).boxed()),
        }
    }

    /// The thing scripts or accents belong to.
    fn nucleus(&mut self, n: &Node, st: St) -> (Class, Bx) {
        match n.simple() {
            n @ Row(_) => (Ord, self.row(n, st).boxed()),
            BigOp { op, sub, sup, body: None, limits } => (Class::Op, self.bigop(*op, sub, sup, *limits, st)),
            n @ (Color { .. } | Size { .. } | BigOp { .. } | Space(_)) => {
                let atoms = self.atoms(std::slice::from_ref(n), st);
                (Ord, self.join(atoms, st))
            }
            n => self.atom(n, st),
        }
    }

    // -- scripts (rule 18)
    fn scripts(&mut self, base: &Bx, sub: &Opt, sup: &Opt, st: St, align_right: bool) -> Bx {
        let mut out = Bx::default();
        out.place(base, 0.0, 0.0);
        let width = base.w + base.italic;
        let (mut up, mut down) = if base.single { (0.0, 0.0) } else {
            (base.h - self.c("SuperscriptBaselineDropMax", st.sup()), base.d + self.c("SubscriptBaselineDropMin", if self.font.modern { st } else { st.sub() }))
        };
        let space = if self.font.modern { 0.5 * self.size / 10.0 } else { self.c("SpaceAfterScript", st) };
        let (top, bottom) = (self.opt(sup, st.sup()), self.opt(sub, st.sub()));
        if let Some(t) = &top {
            let shift = if st.cramped { "SuperscriptShiftUpCramped" } else if st.level == DISPLAY { "SuperscriptShiftUpDisplay" } else { "SuperscriptShiftUp" };
            up = up.max(self.c(shift, st)).max(t.d + self.c("SuperscriptBottomMin", st));
        }
        match (&bottom, &top) {
            (Some(b), None) => down = down.max(self.c("SubscriptShiftDownAlone", st)).max(b.h - self.c("SubscriptTopMax", st)),
            (Some(b), Some(t)) => {
                down = down.max(self.c("SubscriptShiftDown", st));
                let gap = self.c("SubSuperscriptGapMin", st);
                if (up - t.d) - (b.h - down) < gap {
                    down = gap - (up - t.d) + b.h;
                    let more = self.c("SuperscriptBottomMaxWithSubscript", st) - (up - t.d);
                    if more > 0.0 { up += more; down -= more }
                }
            }
            _ => {}
        }
        let widest = widest(&[&top, &bottom]);
        let mut end = width;
        if let Some(t) = &top {
            let x = if align_right { widest - t.w } else { width };
            out.place(t, x, up);
            end = end.max(x + t.w);
        }
        if let Some(b) = &bottom {
            let x = if align_right { widest - b.w } else { base.w };
            out.place(b, x, -down);
            end = end.max(x + b.w);
        }
        out.w = end + if widest > 0.0 { space } else { 0.0 };
        out
    }

    // -- fractions (rule 15)
    fn frac(&mut self, num: &Node, den: &Node, kind: &str, mut st: St) -> Bx {
        if kind == "slash" {
            let (num, den) = (self.row(num, st).boxed(), self.row(den, st).boxed());
            let bar = self.tall('/', (num.h + num.d).max(den.h + den.d), st, true);
            let mut out = Bx::default();
            for b in [num, bar.boxed(), den] { out.append(&b) }
            return out;
        }
        if kind == "small" { st.level = st.level.max(TEXT) }
        if kind == "big" { st.level = DISPLAY }
        let display = st.level == DISPLAY;
        let (num, den) = (self.row(num, st.num()).boxed(), self.row(den, st.den()).boxed());
        let width = num.w.max(den.w);
        let side = 0.12 * self.size;
        let pick = |a, b| self.c(if display { a } else { b }, st);
        let mut out = Bx::default();
        let (up, down);
        if kind == "binom" {
            let (u, d) = (pick("StackTopDisplayStyleShiftUp", "StackTopShiftUp"), pick("StackBottomDisplayStyleShiftDown", "StackBottomShiftDown"));
            let gap = pick("StackDisplayStyleGapMin", "StackGapMin");
            let more = ((gap - ((u - num.d) - (den.h - d))) / 2.0).max(0.0);
            (up, down) = (u + more, d + more);
        } else {
            let (t, axis) = (self.c("FractionRuleThickness", st), self.axis(st));
            up = pick("FractionNumeratorDisplayStyleShiftUp", "FractionNumeratorShiftUp")
                .max(pick("FractionNumDisplayStyleGapMin", "FractionNumeratorGapMin") + num.d + axis + t / 2.0);
            down = pick("FractionDenominatorDisplayStyleShiftDown", "FractionDenominatorShiftDown")
                .max(pick("FractionDenomDisplayStyleGapMin", "FractionDenominatorGapMin") + den.h - axis + t / 2.0);
            out.rule(side, axis - t / 2.0, width, t);
        }
        out.place(&num, side + (width - num.w) / 2.0, up);
        out.place(&den, side + (width - den.w) / 2.0, -down);
        out.w = width + 2.0 * side;
        if kind != "binom" { return out; }
        let size = if self.font.modern { (if display { 2390.0 } else { 1010.0 }) * self.unit(st) } else { self.fence_size(&out, st) };
        let mut inner = Bx::new(width, out.h, out.d);
        inner.place(&out, -side, 0.0);
        let mut whole = Bx::default();
        for b in [self.tall('(', size, st, true), inner, self.tall(')', size, st, true)] { whole.append(&b) }
        whole
    }

    // -- roots (rule 11)
    fn root(&mut self, body: &Node, index: &Opt, st: St) -> Bx {
        let body = self.row(body, st.cramp()).boxed();
        let t = self.c("RadicalRuleThickness", st);
        let mut gap = self.c(if st.level == DISPLAY { "RadicalDisplayStyleVerticalGap" } else { "RadicalVerticalGap" }, st);
        let sign = self.tall('√', body.h + body.d + gap + t, st, false);
        gap += (((sign.h + sign.d) - (body.h + body.d + gap + t)) / 2.0).max(0.0);
        let top = body.h + gap + t; // upper edge of the rule
        let (mut out, mut x) = (Bx::default(), 0.0);
        if let Some(i) = self.opt(index, St { level: SCRIPT2, cramped: false, ..st }) {
            let total = sign.h + sign.d;
            x = self.c("RadicalKernBeforeDegree", st) + i.w;
            let raised = self.font.constant("RadicalDegreeBottomRaisePercent") / 100.0 * total - (total - top) + i.d;
            out.place(&i, x - i.w, raised);
            x = (x + self.c("RadicalKernAfterDegree", st)).max(0.0);
        }
        out.place(&sign, x, top - sign.h);
        x += sign.w;
        out.rule(x, top - t, body.w, t);
        out.place(&body, x, 0.0);
        out.w = x + body.w;
        out.h = out.h.max(top + self.c("RadicalExtraAscender", st));
        out
    }

    // -- brackets
    fn fence_size(&self, b: &Bx, st: St) -> f64 {
        let axis = self.axis(st);
        let reach = (b.h - axis).max(b.d + axis);
        (reach * 1.802).max(2.0 * reach - 0.5 * self.size * st.scale)
    }
    fn fence(&mut self, left: Option<char>, right: Option<char>, body: &Node, st: St) -> Bx {
        let mut boxes = vec![];
        let bars: Vec<char> = body.items().iter().filter_map(|n| if let Mid(c) = n { Some(*c) } else { None }).collect();
        for part in body.items().split(|x| matches!(x, Mid(_))) {
            let part = Row(part.to_vec());
            boxes.push(match part.simple() {
                t @ (Matrix { .. } | Stack { .. }) if left == Some('{') && right.is_none() => self.table(t, st, true),
                _ => self.row(&part, st).boxed(),
            });
        }
        let around = Bx::new(0.0, boxes.iter().map(|b| b.h).fold(f64::MIN, f64::max), boxes.iter().map(|b| b.d).fold(f64::MIN, f64::max));
        let size = self.fence_size(&around, st);
        let mut out = Bx::default();
        let bracket = |s: &mut Self, c: Option<char>, out: &mut Bx| match c { Some(c) => out.append(&s.tall(c, size, st, true)), None => out.w += 0.12 * s.size };
        bracket(self, left, &mut out);
        for (i, b) in boxes.iter().enumerate() {
            if i > 0 { bracket(self, Some(bars[i - 1]), &mut out) }
            out.append(b);
        }
        bracket(self, right, &mut out);
        out
    }

    // -- large operators and limits (rule 13)
    fn bigop(&mut self, op: char, sub: &Opt, sup: &Opt, limits: bool, st: St) -> Bx {
        let c = match op { '∪' => '⋃', '∩' => '⋂', c => c };
        let sign = match self.font.glyph_of(c) {
            None => self.char(c, st, "up"),
            Some(mut id) => {
                if st.level == DISPLAY {
                    let least = self.font.constant("DisplayOperatorMinHeight");
                    let v = self.font.variants(id, true);
                    if let Some(v) = v.iter().find(|v| v.1 >= least).or(v.last()) { id = v.0 }
                }
                self.glyph(id, st)
            }
        };
        // The advance of a slanted integral already contains its correction.
        let slant = if INTEGRALS.contains(c) { 0.7 * sign.italic } else { 0.0 };
        let mut b = Bx::hollow(sign.w - slant);
        b.place(&sign, 0.0, (sign.d - sign.h) / 2.0 + self.axis(st));
        b.italic = slant;
        if limits && (st.level == DISPLAY || INTEGRALS.contains(c)) { return self.limits(&b, sub, sup, st); }
        if sub.is_none() && sup.is_none() { return b; }
        self.scripts(&b, sub, sup, st, false)
    }

    /// Material centred below and above.
    fn limits(&mut self, base: &Bx, under: &Opt, over: &Opt, st: St) -> Bx {
        let delta = base.italic;
        let (top, bottom) = (self.opt(over, st.sup()), self.opt(under, st.sub()));
        let w = base.w + delta;
        let width = w.max(widest(&[&top, &bottom]));
        let mut out = Bx::new(width, 0.0, 0.0);
        out.place(base, (width - w) / 2.0, 0.0);
        if let Some(t) = top {
            let (gap, rise) = if self.font.modern { (0.2 * self.em(st), 0.2 * self.em(st)) } else { (self.c("UpperLimitGapMin", st), self.c("UpperLimitBaselineRiseMin", st)) };
            let shift = base.h + (gap + t.d).max(rise);
            out.place(&t, (width - t.w) / 2.0 + delta / 2.0, shift);
            out.h = shift + t.h;
        }
        if let Some(b) = bottom {
            let shift = base.d + (self.c("LowerLimitGapMin", st) + b.h).max(self.c("LowerLimitBaselineDropMin", st));
            out.place(&b, (width - b.w) / 2.0 - delta / 2.0, -shift);
            out.d = shift + b.d;
        }
        out
    }

    fn long_arrow(&mut self, c: char, under: &Opt, over: &Opt, st: St) -> Bx {
        let small = st.sup();
        let (low, high) = (self.opt(under, small), self.opt(over, small));
        let width = widest(&[&low, &high]) + 2.0 * 0.55 * self.em(small);
        let arrow = self.wide(long(c), width.max(1.6 * self.em(st)), st, true).unwrap_or_else(|| self.char(c, st, "up"));
        let mut out = Bx::new(arrow.w, 0.0, 0.0);
        out.place(&arrow, 0.0, 0.0);
        let gap = 0.111 * self.em(st);
        if let Some(b) = high { out.place(&b, (arrow.w - b.w) / 2.0, arrow.h + gap + b.d) }
        if let Some(b) = low { out.place(&b, (arrow.w - b.w) / 2.0, -(arrow.d + gap + b.h)) }
        out
    }

    // -- accents (rule 12)
    fn accent(&mut self, base: &Node, kind: &str, under: bool, st: St) -> (Class, Bx) {
        let (class, base) = self.nucleus(base, st.cramp());
        let single = base.single;
        if under { return (class, self.under_accent(kind, base.boxed(), st)); }
        if matches!(kind, "dbar" | "line") || kind == "bar" && !single {
            let out = self.over_rule(base.boxed(), st);
            return (class, if kind == "dbar" { self.over_rule(out, st) } else { out });
        }
        let full = base.w + base.italic;
        if let (Some(c), false) = (wide_sign(kind), single) {
            if let Some(sign) = self.wide(c, full, st, true) {
                let mut out = Bx::new(full, 0.0, 0.0);
                let h = base.h;
                out.place(&base.boxed(), 0.0, 0.0);
                out.place(&sign, (full - sign.w) / 2.0, h + 0.06 * self.em(st) + sign.d);
                return (Ord, out);
            }
        }
        let Some(sign) = self.wide(combining(kind), if single { 0.0 } else { full }, st, false) else { return (class, base.boxed()) };
        let middle = base.skew.filter(|_| single).unwrap_or(full / 2.0);
        let rise = (base.h - self.c("AccentBaseHeight", st)).max(0.0);
        let mut body = base;
        body.place(&sign, middle - sign.w / 2.0, rise);
        (if matches!(class, Rel | Class::Op) { class } else { Ord }, body)
    }
    fn over_rule(&self, b: Bx, st: St) -> Bx {
        let mut out = Bx::new(b.w, 0.0, 0.0);
        out.place(&b, 0.0, 0.0);
        out.rule(0.0, b.h + self.c("OverbarVerticalGap", st), b.w, self.c("OverbarRuleThickness", st));
        out.h += self.c("OverbarExtraAscender", st);
        out
    }
    fn under_accent(&mut self, kind: &str, b: Bx, st: St) -> Bx {
        let mut out = Bx::new(b.w, 0.0, 0.0);
        out.place(&b, 0.0, 0.0);
        if matches!(kind, "bar" | "dbar" | "joint") {
            for _ in 0..if kind == "dbar" { 2 } else { 1 } {
                let t = self.c("UnderbarRuleThickness", st);
                out.rule(0.0, -(out.d + self.c("UnderbarVerticalGap", st) + t), b.w, t);
            }
            out.d += self.c("UnderbarExtraDescender", st);
            return out;
        }
        let (sign, gap) = match wide_sign(kind) { Some(c) => (self.wide(c, b.w, st, true), 0.06), None => (self.wide(combining(kind), b.w, st, false), 0.1) };
        if let Some(s) = sign { out.place(&s, (b.w - s.w) / 2.0, -(b.d + gap * self.em(st) + s.h)) }
        out
    }

    fn brace(&mut self, body: &Node, note: &Opt, top: bool, square: bool, st: St) -> Bx {
        let body = self.row(body, st).boxed();
        let c = match (top, square) { (true, true) => '⎴', (true, _) => '⏞', (_, true) => '⎵', _ => '⏟' };
        // Exactly as wide as asked, when the font has parts for it.
        let parts = self.font.glyph_of(c).map_or(vec![], |g| self.font.parts(g, false));
        let fixed = parts.iter().filter(|p| !p.extender).map(|p| p.full).sum::<f64>() * self.unit(st);
        let sign = if !parts.is_empty() && body.w >= fixed { Some(self.assemble(&parts, body.w, st, false)) } else { self.wide(c, body.w, st, false) };
        let sign = sign.unwrap_or_else(|| Bx::new(body.w, 0.0, 0.0));
        let width = body.w.max(sign.w);
        let (mut out, gap) = (Bx::new(width, 0.0, 0.0), 0.1 * self.em(st));
        out.place(&body, (width - body.w) / 2.0, 0.0);
        out.place(&sign, (width - sign.w) / 2.0, if top { body.h + gap + sign.d } else { -(body.d + gap + sign.h) });
        if note.is_none() { return out; }
        if top { self.limits(&out, &None, note, st) } else { self.limits(&out, note, &None, st) }
    }

    // -- arrays
    fn table(&mut self, n: &Node, st: St, cases: bool) -> Bx {
        let (rows, align, stack): (Vec<Vec<Node>>, _, _) = match n {
            Stack { rows, align: "=" } => (rows.iter().map(|r| { let (a, b) = split_relation(r); vec![a, b] }).collect(), "=", true),
            Stack { rows, align } => (rows.iter().map(|r| vec![r.clone()]).collect(), *align, true),
            Matrix { rows, align, .. } => (rows.clone(), *align, false),
            _ => return self.row(n, st),
        };
        let grid = if let Matrix { grid: Some(g), .. } = n { Some(&**g) } else { None };
        let (small, pairs) = (grid.is_some_and(|g| g.kind == "small"), grid.is_some_and(|g| g.kind == "aligned"));
        let (aligned, display) = (align == "=", (stack || pairs) && st.level == DISPLAY && !cases);
        // LaTeX keeps a table's own size wherever it stands; Word and MathType make it smaller in scripts and small fractions.
        let own = self.font.modern && (!stack || cases);
        let em = self.em(if own { St { level: TEXT, ..st } } else { st });
        let inner = St { level: if display { DISPLAY } else if small { if own { SCRIPT } else { st.small() } } else if own { TEXT } else { st.level.max(TEXT) }, cramped: false, ..st };
        let mut cells: Vec<Vec<Bx>> = vec![];
        for r in &rows {
            cells.push(r.iter().enumerate().map(|(i, x)| {
                if !(aligned && i == 1 || pairs && i % 2 == 1) { return self.row(x, inner).boxed(); }
                // {} in front of the relation, as in TeX's aligned
                let mut atoms = vec![(Some(Ord), Bx::default())];
                atoms.extend(self.atoms(x.items(), inner));
                self.join(atoms, inner).boxed()
            }).collect());
        }
        let columns = cells.iter().map(Vec::len).max().unwrap_or(0);
        let widths: Vec<f64> = (0..columns).map(|i| cells.iter().filter_map(|r| r.get(i)).map(|b| b.w).fold(0.0, f64::max)).collect();
        let lined = grid.is_some_and(Grid::lined);
        let gap = if aligned { 0.0 } else if small { em / 3.6 } else { em };
        let skip = if small { 0.6 * em } else { 1.2 * em * if cases { 1.2 } else { 1.0 } };
        let gaps: Vec<f64> = (0..columns).map(|i| if i + 1 == columns { 0.0 } else if pairs && i % 2 == 0 { 0.0 } else { gap }).collect();
        let edge = if lined { gap / 2.0 } else { 0.0 };
        let tight = small && own; // smallmatrix: lines 0.6 em apart, or 0.15 em between their contents
        let jot = if display { 0.3 * self.size } else if tight { 0.0 } else if small { 0.15 * em } else { 0.0 };
        let mut heights: Vec<(f64, f64)> = cells.iter().map(|r| (r.iter().map(|b| b.h).fold(0.7 * skip, f64::max), r.iter().map(|b| b.d).fold(0.3 * skip, f64::max))).collect();
        if tight {
            for (i, r) in cells.iter().enumerate() {
                let h = r.iter().map(|b| b.h).fold(0.0, f64::max);
                heights[i] = (if i > 0 { (h + 0.15 * em).max(0.6 * em - heights[i - 1].1) } else { h }, r.iter().map(|b| b.d).fold(0.0, f64::max));
            }
        }
        let total = heights.iter().map(|(h, d)| h + d).sum::<f64>() + jot * (cells.len().max(1) - 1) as f64;
        let mut y = total / 2.0 + self.axis(st);
        let mut out = Bx::new(widths.iter().sum::<f64>() + gaps.iter().sum::<f64>() + 2.0 * edge, 0.0, 0.0);
        if let Some(g) = grid.filter(|_| lined) {
            let (t, top, step) = (0.04 * em, total / 2.0 + self.axis(st), 0.2 * em);
            let (mut x, mut line_y, width) = (0.0, top, out.w);
            for (i, n) in g.v.iter().enumerate().take(columns + 1) {
                for k in 0..*n { out.rule(x - t / 2.0 + k as f64 * step, top - total, t, total) }
                if i < columns { x += edge + widths[i] + if i + 1 == columns { edge } else { gaps[i] - edge } }
            }
            for (i, n) in g.h.iter().enumerate().take(heights.len() + 1) {
                for k in 0..*n { out.rule(0.0, line_y - t / 2.0 - k as f64 * step, width, t) }
                if let Some((h, d)) = heights.get(i) { line_y -= h + d }
            }
        }
        for (r, (h, d)) in cells.iter().zip(heights) {
            y -= h;
            let mut x = edge;
            for (i, b) in r.iter().enumerate() {
                let free = widths[i] - b.w;
                out.place(b, x + if let Some(g) = grid { match g.cols.get(i) { Some('l') => 0.0, Some('r') => free, _ => free / 2.0 } } else { match (align, i) { ("=", 0) => free, ("=", _) => 0.0, _ if cases => 0.0, ("l", _) => 0.0, ("r", _) => free, _ => free / 2.0 } }, y);
                x += widths[i] + gaps[i];
            }
            y -= d + jot;
        }
        out.h = total / 2.0 + self.axis(st);
        out.d = total / 2.0 - self.axis(st);
        out
    }
}

// ------------------------------------------------------------- pictures

/// A typeset equation; sizes in points.
pub struct Picture<'a> {
    font: &'a Font, items: Vec<(Shape, Option<Colour>)>, left: f64, size: f64,
    pub width: f64, pub height: f64, pub ascent: f64, pub descent: f64,
    /// characters that the font lacks
    pub missing: Vec<char>,
}
pub type Contours = Vec<Vec<(f64, f64)>>;

impl<'a> Picture<'a> {
    /// half_point: make the part under the line fit steps of half a point, in which Word lowers objects.
    pub fn new(tree: &Node, font: &'a Font, size: f64, display: bool, colour: Option<&str>, half_point: bool) -> Self {
        let size = if size > 0.0 { size.min(2000.0) } else { 12.0 };
        let mut setter = Setter::new(font, size);
        let mut b = setter.row(tree, St { level: if display { DISPLAY } else { TEXT }, cramped: false, scale: 1.0 });
        if let Some(c) = colour { b = b.coloured(rgb(c)) }
        // Ink may reach beyond the box (italic letters, accents, slanted integrals).
        let (mut left, mut right, mut low, mut high) = (0.0f64, b.w + b.italic, b.d, b.h);
        for (s, _) in &b.items {
            if let Shape::Glyph { x, y, id, s } = *s {
                let g = font.glyph(id);
                left = left.min(x + g.x0 * s);
                right = right.max(x + g.x1 * s);
                low = low.max(-(y + g.y0 * s));
                high = high.max(y + g.y1 * s);
            }
        }
        // A little air: programs round pictures to pixels and would cut the edges off.
        let (mut descent, ascent) = (low.max(0.0) + 0.8, high.max(1.0) + 0.8);
        if half_point { descent = (descent * 2.0 - 1e-6).ceil() / 2.0 }
        Picture { font, items: b.items, left: 0.4 - left, size, width: (right - left).max(1.0) + 0.8, height: ascent + descent, ascent, descent, missing: setter.missing.into_iter().collect() }
    }

    /// shared: write each outline once and refer to it, which LibreOffice draws with a fraction of the memory.
    /// Not for pictures put into a web page: the names of the outlines would meet there.
    pub fn svg(&self, description: &str, shared: bool) -> String {
        let mut o = format!("<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"{0:.3}pt\" height=\"{1:.3}pt\" viewBox=\"0 0 {0:.3} {1:.3}\">", self.width, self.height);
        if !description.is_empty() { o += &format!("<desc>{}</desc>", encode(description)) }
        let mut known: Vec<u16> = vec![];
        if shared {
            o = o.replacen("<svg ", "<svg xmlns:xlink=\"http://www.w3.org/1999/xlink\" ", 1) + "<defs>";
            for (s, _) in &self.items {
                let Shape::Glyph { id, .. } = *s else { continue };
                if known.contains(&id) { continue; }
                known.push(id);
                o += &format!("<path id=\"g{id}\" d=\"{}\"/>", svg_path(&self.font.glyph(id).path));
            }
            o += "</defs>";
        }
        for (s, c) in &self.items {
            let [r, g, b] = c.unwrap_or_default();
            let fill = format!("#{r:02X}{g:02X}{b:02X}");
            match *s {
                Shape::Glyph { x, y, id, s } if shared => o += &format!("<use fill=\"{fill}\" xlink:href=\"#g{id}\" transform=\"matrix({0} 0 0 -{0} {1:.3} {2:.3})\"/>", significant(s), x + self.left, self.ascent - y),
                Shape::Glyph { x, y, id, s } => {
                    let path = svg_path(&self.font.glyph(id).path);
                    if !path.is_empty() { o += &format!("<path fill=\"{fill}\" transform=\"matrix({0} 0 0 -{0} {1:.3} {2:.3})\" d=\"{path}\"/>", significant(s), x + self.left, self.ascent - y) }
                }
                Shape::Rule { x, y, w, h } => o += &format!("<rect fill=\"{fill}\" x=\"{:.3}\" y=\"{:.3}\" width=\"{w:.3}\" height=\"{h:.3}\"/>", x + self.left, self.ascent - y - h),
                Shape::Line { .. } => {
                    let p: Vec<String> = self.corners(s).iter().map(|(x, y)| format!("{x:.3} {y:.3}")).collect();
                    o += &format!("<path fill=\"{fill}\" d=\"M{}Z\"/>", p.join("L"));
                }
            }
        }
        o + "</svg>"
    }

    /// Corners of a rule or slanted line in picture coordinates.
    fn corners(&self, s: &Shape) -> Vec<(f64, f64)> {
        match *s {
            Shape::Rule { x, y, w, h } => { let (x, y) = (x + self.left, self.ascent - y); vec![(x, y - h), (x + w, y - h), (x + w, y), (x, y)] }
            Shape::Line { x, y, x2, y2, t } => {
                let (x1, y1, x2, y2) = (x + self.left, self.ascent - y, x2 + self.left, self.ascent - y2);
                let length = match (x2 - x1).hypot(y2 - y1) { 0.0 => 1.0, l => l };
                let (dx, dy) = ((y1 - y2) / length * t / 2.0, (x2 - x1) / length * t / 2.0);
                vec![(x1 + dx, y1 + dy), (x2 + dx, y2 + dy), (x2 - dx, y2 - dy), (x1 - dx, y1 - dy)]
            }
            _ => vec![],
        }
    }

    /// Filled shapes with curves flattened, y downwards.
    pub fn polygons(&self) -> Vec<(Colour, Contours)> {
        self.items.iter().filter_map(|(s, c)| {
            let contours = match *s {
                Shape::Glyph { x, y, id, s } => flatten(&self.font.glyph(id).path).into_iter()
                    .map(|c| c.into_iter().map(|(px, py)| (x + self.left + px * s, self.ascent - y - py * s)).collect()).collect(),
                ref s => vec![self.corners(s)],
            };
            if contours.is_empty() { None } else { Some((c.unwrap_or_default(), contours)) }
        }).collect()
    }

    /// Placeable Windows metafile made of filled outlines (needs no fonts).
    /// equation: stored inside, as MathType does.
    pub fn wmf(&self, equation: Option<&Node>) -> Res<Vec<u8>> {
        let unit = (30000.0 / self.width.max(self.height)).min(100.0); // steps per point
        let near = |v: f64| (v * unit).round_ties_even() as i32 as u16;
        let (mut body, mut largest) = (vec![], 0u32);
        let mut record = |function: u16, words: &[u16], more: &[u8]| {
            let n = 3 + words.len() as u32 + more.len().div_ceil(2) as u32;
            body.extend(n.to_le_bytes());
            body.extend(function.to_le_bytes());
            for w in words { body.extend(w.to_le_bytes()) }
            body.extend(more);
            if more.len() % 2 != 0 { body.push(0) }
            largest = largest.max(n);
        };
        if let Some(tree) = equation { for c in wmf_comments(tree, self.size)? { record(0x0626, &[15, c.len() as u16], &c) } }
        let (w, h) = (near(self.width), near(self.height));
        record(0x0103, &[8], &[]); // SetMapMode anisotropic
        record(0x020B, &[0, 0], &[]); // SetWindowOrg
        record(0x020C, &[h, w], &[]); // SetWindowExt
        record(0x0106, &[2], &[]); // SetPolyFillMode winding
        record(0x02FA, &[5, 0, 0, 0, 0], &[]); // CreatePenIndirect: no outline
        record(0x012D, &[0], &[]);
        // One brush per colour, created up front, keeps the object table simple.
        let shapes = self.polygons();
        let mut colours: Vec<Colour> = vec![];
        for (c, _) in &shapes {
            if colours.contains(c) { continue; }
            colours.push(*c);
            record(0x02FC, &[0, c[0] as u16 | (c[1] as u16) << 8, c[2] as u16, 0], &[]);
        }
        let mut current = None;
        for (c, contours) in &shapes {
            if current != Some(c) {
                record(0x012D, &[1 + colours.iter().position(|x| x == c).unwrap() as u16], &[]);
                current = Some(c);
            }
            let mut words = vec![contours.len() as u16];
            words.extend(contours.iter().map(|c| c.len() as u16));
            words.extend(contours.iter().flatten().flat_map(|(x, y)| [near(*x), near(*y)]));
            record(0x0538, &words, &[]); // PolyPolygon
        }
        record(0, &[], &[]);
        let total = 9 + body.len() as u32 / 2;
        let mut place = vec![0xCDD7, 0x9AC6, 0, 0, 0, w, h, (72.0 * unit).round_ties_even() as u16, 0, 0];
        place.push(place.iter().fold(0, |a, b| a ^ b));
        place.extend([1, 9, 0x300, total as u16, (total >> 16) as u16, 1 + colours.len() as u16, largest as u16, (largest >> 16) as u16, 0]);
        Ok(place.into_iter().flat_map(u16::to_le_bytes).chain(body).collect())
    }
}

fn svg_path(path: &[Cmd]) -> String {
    let n = |v: f64| ((v * 10.0).round_ties_even() / 10.0).to_string();
    let (mut o, mut x, mut y) = (String::new(), String::new(), String::new()); // where the pen is
    let mut moved = false; // a line may follow M without its letter
    for c in path {
        let (u, v, text) = match *c {
            Cmd::M(u, v) => (u, v, format!("M{} {}", n(u), n(v))),
            Cmd::L(u, v) => (u, v, match (n(u) == x, n(v) == y) {
                (true, true) => String::new(), (true, _) => format!("V{}", n(v)), (_, true) => format!("H{}", n(u)), _ => format!("{}{} {}", if moved { " " } else { "L" }, n(u), n(v)),
            }),
            Cmd::Q(a, b, u, v) => (u, v, format!("Q{} {} {} {}", n(a), n(b), n(u), n(v))),
            Cmd::C(a, b, c, d, u, v) => (u, v, format!("C{} {} {} {} {} {}", n(a), n(b), n(c), n(d), n(u), n(v))),
            Cmd::Z => { o.push('Z'); continue }
        };
        moved = matches!(c, Cmd::M(..)) || moved && (text.is_empty() || text.starts_with(' '));
        o += &text;
        (x, y) = (n(u), n(v));
    }
    o
}
/// Six significant digits.
fn significant(v: f64) -> String {
    let digits = (5 - v.abs().max(1e-12).log10().floor() as i32).clamp(0, 12) as usize;
    let s = format!("{v:.digits$}");
    if s.contains('.') { s.trim_end_matches('0').trim_end_matches('.').into() } else { s }
}

/// Outline -> closed polygons.
fn flatten(path: &[Cmd]) -> Contours {
    let (mut out, mut p): (Contours, Vec<(f64, f64)>) = (vec![], vec![]);
    let mut finish = |p: &mut Vec<(f64, f64)>| { let c = std::mem::take(p); if c.len() > 2 { out.push(c) } };
    for c in path {
        let (x0, y0) = p.last().copied().unwrap_or((0.0, 0.0));
        let a = match *c {
            Cmd::M(x, y) => { finish(&mut p); p.push((x, y)); continue }
            Cmd::L(x, y) => { p.push((x, y)); continue }
            Cmd::Z => { finish(&mut p); continue }
            Cmd::Q(a, b, x, y) => [x0 + 2.0 * (a - x0) / 3.0, y0 + 2.0 * (b - y0) / 3.0, x + 2.0 * (a - x) / 3.0, y + 2.0 * (b - y) / 3.0, x, y],
            Cmd::C(a, b, c, d, x, y) => [a, b, c, d, x, y],
        };
        for k in 1..9 {
            let t = k as f64 / 8.0;
            let u = 1.0 - t;
            let b = [u * u * u, 3.0 * t * u * u, 3.0 * t * t * u, t * t * t];
            p.push((b[0] * x0 + b[1] * a[0] + b[2] * a[2] + b[3] * a[4], b[0] * y0 + b[1] * a[1] + b[2] * a[3] + b[3] * a[5]));
        }
    }
    finish(&mut p);
    out
}
