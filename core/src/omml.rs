//! Word's own equations (Office Math, <m:oMath>) <-> equation tree.
use crate::ast::{Node::*, *};
use crate::chars::*;
use crate::latex::split_relation;
use crate::mtef::push_digit;
use crate::xml::{encode, parse, El, Kid};
use std::collections::HashMap;

const ACC_CHAR: [(&str, char); 16] = [("hat", '\u{302}'), ("tilde", '\u{303}'), ("vec", '\u{20d7}'), ("lvec", '\u{20d6}'), ("lrvec", '\u{20e1}'),
    ("harpoon", '\u{20d1}'), ("lharpoon", '\u{20d0}'), ("dot", '\u{307}'), ("ddot", '\u{308}'), ("dddot", '\u{20db}'), ("ddddot", '\u{20dc}'),
    ("check", '\u{30c}'), ("breve", '\u{306}'), ("acute", '\u{301}'), ("grave", '\u{300}'), ("ring", '\u{30a}')];
const GROUP: [(&str, &str); 7] = [("vec", "→"), ("lvec", "←"), ("lrvec", "↔"), ("harpoon", "⇀"), ("lharpoon", "↼"), ("arc", "⏜"), ("smile", "⏝")];

// ------------------------------------------------------------- writer

/// size in points (0: as the paragraph), colour RRGGBB or empty, font or empty
#[derive(Default, Clone)]
pub struct Look { pub size: f64, pub colour: String, pub font: String }

/// operands: how many operators we are in
struct Writer { font: String, colour: String, half: f64, scale: f64, operands: usize }

fn val(name: &str, v: &str) -> String { format!("<m:{name} m:val=\"{}\"/>", encode(v)) }
fn el(name: &str, body: &str) -> String { format!("<m:{name}>{body}</m:{name}>") }
fn js_round(x: f64) -> f64 { (x + 0.5).floor() }

impl Writer {
    fn size(&self) -> String {
        // Without a given size only text of another size needs one; then the paragraph's size is wanted.
        let half = if self.half > 0.0 { self.half } else if self.scale != 1.0 { 24.0 } else { 0.0 };
        let n = js_round(half * self.scale).max(2.0);
        let c = if self.colour.is_empty() { String::new() } else { format!("<w:color w:val=\"{}\"/>", encode(&self.colour)) };
        if half > 0.0 { format!("{c}<w:sz w:val=\"{n}\"/><w:szCs w:val=\"{n}\"/>") } else { c }
    }
    /// Properties of a structure; ctrlPr gives its bars and brackets the look of the text.
    fn pr(&self, name: &str, body: &str) -> String {
        el(&format!("{name}Pr"), &format!("{body}<m:ctrlPr><w:rPr>{}{}</w:rPr></m:ctrlPr>", self.font, self.size()))
    }
    fn run(&self, s: &str, style: &str) -> String {
        let math = match style { "up" => val("sty", "p"), "b" => val("sty", "b"), "bi" => val("sty", "bi"), "text" | "tb" => "<m:nor/>".into(), _ => String::new() };
        let math = if math.is_empty() { math } else { el("rPr", &math) };
        let face = match style { "b" | "tb" => "<w:b/>", "bi" => "<w:b/><w:i/>", _ => "" };
        let keep = s.starts_with(char::is_whitespace) || s.ends_with(char::is_whitespace) || s.contains("  ");
        format!("<m:r>{math}<w:rPr>{}{face}{}</w:rPr><m:t{}>{}</m:t></m:r>", self.font, self.size(), if keep { " xml:space=\"preserve\"" } else { "" }, encode(s))
    }
    fn arg(&mut self, name: &str, n: Option<&Node>) -> String {
        let body = match n { Some(n) if n.items() != [ch('□')] => self.items(n.items()), _ => String::new() };
        if body.is_empty() { format!("<m:{name}/>") } else { el(name, &body) }
    }

    fn items(&mut self, items: &[Node]) -> String {
        let (mut out, mut text, mut style) = (String::new(), String::new(), "");
        let mut i = 0;
        while i < items.len() {
            let n = &items[i];
            i += 1;
            let piece: Option<(String, &'static str)> = match n {
                Ch(c, s) => Some((c.to_string(), if c.is_ascii_digit() && s.starts_with('b') { "b" } else if *s == "it" || !is_alpha(*c) { "" }
                    else if s.is_empty() && GREEK_UC.contains(*c) { "up" } else { s })),
                Text { s, kind: "num", .. } => Some((s.clone(), "")),
                Text { s, kind: "text", bold } => Some((s.clone(), if *bold { "tb" } else { "text" })),
                Mid(c) => Some((c.to_string(), "")),
                Space(w) => {
                    let w = (*w).clamp(0, 1800);
                    let tail = match w % 18 { 9.. => "\u{2002}", 5..=8 => "\u{2004}", 4 => "\u{205f}", 2 | 3 => "\u{2009}", 1 => "\u{200a}", _ => "" };
                    Some(("\u{2003}".repeat(w as usize / 18) + tail, ""))
                }
                _ => None,
            };
            if let Some((s, st)) = piece {
                if st != style { if !text.is_empty() { out += &self.run(&text, style); text.clear() } style = st }
                text += &s;
                continue;
            }
            if !text.is_empty() { out += &self.run(&text, style); text.clear() }
            if let Row(inner) = n { out += &self.items(inner) }
            else if is_function(n) {
                let end = operand(items, i, true);
                let name = el("fName", &self.node(n));
                out += &el("func", &(self.pr("func", "") + &name + &self.arg("e", Some(&Row(items[i..end].to_vec())))));
                i = end;
            } else if let BigOp { op, sub, sup, body: None, limits } = n {
                let end = if self.operands < MAX_OPERANDS { operand(items, i, false) } else { i };
                self.operands += 1;
                let whole = BigOp { op: *op, sub: sub.clone(), sup: sup.clone(), body: some(Row(items[i..end].to_vec())), limits: *limits };
                out += &self.node(&whole);
                self.operands -= 1;
                i = end;
            } else { out += &self.node(n) }
        }
        if !text.is_empty() { out += &self.run(&text, style) }
        out
    }

    fn limit(&mut self, which: &str, base: String, lim: &Node) -> String { el(which, &(self.pr(which, "") + &el("e", &base) + &self.arg("lim", Some(lim)))) }
    fn group(&mut self, chr: &str, top: bool, body: Option<&Node>) -> String {
        let (pos, jc) = if top { ("top", "bot") } else { ("bot", "top") };
        el("groupChr", &(self.pr("groupChr", &(val("chr", chr) + &val("pos", pos) + &val("vertJc", jc))) + &self.arg("e", body)))
    }

    fn node(&mut self, n: &Node) -> String {
        match n {
            Row(i) => self.items(i),
            Text { s, .. } => self.run(s, "up"), // a function name
            Script { base, sub, sup, pre } => {
                let none = empty();
                let base = base.as_deref().unwrap_or(&none);
                // A zero-width space keeps Word from drawing a placeholder for an empty base.
                let e = if base.simple().is_func() { el("e", &self.node(base.simple())) } else if base.is_empty() { el("e", &self.run("\u{200b}", "")) } else { self.arg("e", Some(base)) };
                let (s, t) = (self.arg("sub", sub.as_deref()), self.arg("sup", sup.as_deref()));
                match (pre, sub, sup) {
                    (true, ..) => el("sPre", &(self.pr("sPre", "") + &s + &t + &e)),
                    (_, Some(_), Some(_)) => el("sSubSup", &(self.pr("sSubSup", "") + &e + &s + &t)),
                    (_, Some(_), None) => el("sSub", &(self.pr("sSub", "") + &e + &s)),
                    _ => el("sSup", &(self.pr("sSup", "") + &e + &t)),
                }
            }
            Frac { num, den, kind } => {
                let p = match *kind { "slash" => val("type", "skw"), "binom" => val("type", "noBar"), _ => String::new() };
                let f = el("f", &(self.pr("f", &p) + &self.arg("num", Some(num)) + &self.arg("den", Some(den))));
                if *kind == "binom" { el("d", &(self.pr("d", "") + &el("e", &f))) } else { f }
            }
            Root { body, index } => {
                let p = if index.is_some() { String::new() } else { val("degHide", "1") };
                el("rad", &(self.pr("rad", &p) + &self.arg("deg", index.as_deref()) + &self.arg("e", Some(body))))
            }
            Fence { left, right, body } => {
                let c = |c: &Option<char>| c.map(String::from).unwrap_or_default();
                let sep = body.items().iter().find_map(|n| if let Mid(c) = n { Some(*c) } else { None }).unwrap_or('|');
                let mut s = self.pr("d", &(val("begChr", &c(left)) + &val("sepChr", &sep.to_string()) + &val("endChr", &c(right))));
                for part in body.items().split(|n| *n == Mid(sep)) { s += &self.arg("e", Some(&Row(part.to_vec()))) }
                el("d", &s)
            }
            Mid(c) => self.run(&c.to_string(), ""),
            BigOp { op, sub, sup, body, limits } => {
                let mut p = val("chr", &match op { '∪' => '⋃', '∩' => '⋂', c => *c }.to_string()) + &val("limLoc", if *limits { "undOvr" } else { "subSup" });
                if sub.is_none() { p += &val("subHide", "1") }
                if sup.is_none() { p += &val("supHide", "1") }
                el("nary", &(self.pr("nary", &p) + &self.arg("sub", sub.as_deref()) + &self.arg("sup", sup.as_deref()) + &self.arg("e", body.as_deref())))
            }
            UnderOver { base, under, over } => {
                let base = base.simple();
                let arrow = base.as_ch().and_then(|c| Some(match c { '⟶' | '→' => "→", '⟵' | '←' => "←", '⟷' | '↔' => "↔", '⇌' => "⇌", '⇄' => "⇄", '⇒' => "⇒", '⇐' => "⇐", '⇔' => "⇔", _ => return None }));
                if let Some(a) = arrow { // the arrow stretches with the text it carries
                    if over.is_none() { return self.group(a, true, under.as_deref()); }
                    let s = self.group(a, false, over.as_deref());
                    return match under { Some(u) => self.limit("limLow", s, u), None => s };
                }
                let mut s = if base.is_func() { self.node(base) } else { self.items(base.items()) };
                if let Some(u) = under { s = self.limit("limLow", s, u) }
                if let Some(o) = over { s = self.limit("limUpp", s, o) }
                s
            }
            Accent { base, kind: "bar" | "joint", under } => el("bar", &(self.pr("bar", &val("pos", if *under { "bot" } else { "top" })) + &self.arg("e", Some(base)))),
            Accent { base, kind: "dbar", under } => {
                let line = |b: Node| Accent { base: bx(b), kind: "bar", under: *under };
                self.node(&line(Row(vec![line((**base).clone())])))
            }
            Accent { base, kind, under } => {
                if let (Some(c), false) = (look(&ACC_CHAR, *kind), *under) { return el("acc", &(self.pr("acc", &val("chr", &c.to_string())) + &self.arg("e", Some(base)))); }
                if let Some(g) = look(&GROUP, *kind) { return self.group(g, !under, Some(base)); }
                let mark = match *kind { "ddot" => '¨', "dddot" | "ddddot" => '…', "tilde" => '~', "hat" => '^', "check" => 'ˇ', "breve" => '˘', "acute" => '´', "grave" => '`', "ring" => '˚', _ => '˙' };
                let s = self.items(base.items());
                self.limit("limLow", s, &ch(mark))
            }
            Brace { body, note, top, square } => {
                let c = match (square, top) { (true, true) => "⎴", (true, _) => "⎵", (_, true) => "⏞", _ => "⏟" };
                let s = self.group(c, *top, Some(body));
                match note { Some(n) if !n.is_empty() => self.limit(if *top { "limUpp" } else { "limLow" }, s, n), _ => s }
            }
            Stack { rows, align } => {
                let and = self.run("&", "");
                let mut s = self.pr("eqArr", "");
                for r in rows {
                    s += &match *align {
                        "c" => self.arg("e", Some(r)),
                        "l" => el("e", &(and.clone() + &self.items(r.items()))),
                        "r" => el("e", &(self.items(r.items()) + &and)),
                        _ => { let (a, b) = split_relation(r); el("e", &(self.items(a.items()) + &and + &self.items(b.items()))) }
                    }
                }
                el("eqArr", &s)
            }
            Matrix { rows, align, grid } => {
                let cols = rows.iter().map(Vec::len).max().unwrap_or(0);
                let jc = |c: char| match c { 'l' => "left", 'r' => "right", _ => "center" };
                let mc = |n: usize, c: char| el("mc", &el("mcPr", &(val("count", &n.to_string()) + &val("mcJc", jc(c)))));
                let mcs = match grid { Some(g) => g.cols.iter().map(|c| mc(1, *c)).collect(), None => mc(cols, align.chars().next().unwrap_or('c')) };
                let mut s = self.pr("m", &el("mcs", &mcs));
                for r in rows { s += &el("mr", &(0..cols).map(|i| self.arg("e", r.get(i))).collect::<String>()) }
                el("m", &s)
            }
            Strike { body, kind } => {
                let lines: &[&str] = match *kind { "h" => &["strikeH"], "up" => &["strikeBLTR"], "down" => &["strikeTLBR"], _ => &["strikeBLTR", "strikeTLBR"] };
                let p: String = ["hideTop", "hideBot", "hideLeft", "hideRight"].iter().chain(lines).map(|x| val(x, "1")).collect();
                el("borderBox", &(self.pr("borderBox", &p) + &self.arg("e", Some(body))))
            }
            Boxed(body) => el("borderBox", &(self.pr("borderBox", "") + &self.arg("e", Some(body)))),
            Size { body, factor } => {
                let outer = self.scale;
                self.scale *= factor;
                let s = self.items(body.items());
                self.scale = outer;
                s
            }
            Color { body, colour } => {
                let outer = std::mem::replace(&mut self.colour, colour.clone());
                let s = self.items(body.items());
                self.colour = outer;
                s
            }
            LongDiv { body, quotient } => {
                let inner = self.run(")", "") + &self.items(body.items());
                let s = el("bar", &(self.pr("bar", &val("pos", "top")) + &el("e", &inner)));
                match quotient { Some(q) => self.limit("limUpp", s, q), None => s }
            }
            n @ (Ch(..) | Space(_)) => self.items(std::slice::from_ref(n)),
        }
    }
}

/// sin, \sin^2, \lim_{x} ... : things that take the next items as their argument.
fn is_function(n: &Node) -> bool {
    match n {
        Text { kind: "func", .. } => true,
        Script { base: Some(b), pre: false, .. } => is_function(b.simple()),
        UnderOver { base, .. } => is_function(base.simple()),
        _ => false,
    }
}

/// End of the operand that starts at items[from].
fn operand(items: &[Node], from: usize, short: bool) -> usize {
    let mut depth = 0;
    for (i, n) in items.iter().enumerate().skip(from) {
        let closes = |c: char| ")]}".contains(c);
        match n {
            Ch(c, _) if "([{".contains(*c) => depth += 1,
            Ch(c, _) if closes(*c) => { if depth == 0 { return i; } depth -= 1 }
            Ch(c, _) => if depth == 0 && (is_relation(*c) || ",;".contains(*c) || short && is_binary(*c)) && !(short && i == from && "−+±".contains(*c)) { return i; },
            Script { base: Some(b), .. } if b.as_ch().is_some_and(closes) => { if depth == 0 { return i; } depth -= 1 }
            Space(w) if short && depth == 0 && *w >= 18 => return i,
            n if short && depth == 0 && i > from && is_function(n) => return i,
            _ => {}
        }
    }
    items.len()
}

/// Word has a matrix with its own alignment for each column, so aligned pairs stay.
fn lower_for_word(n: &Node) -> Node {
    match n {
        Matrix { rows, align, grid: Some(g) } if g.kind == "aligned" && g.cols.len() > 2 =>
            Matrix { rows: rows.iter().map(|r| r.iter().map(lower_for_word).collect()).collect(), align, grid: Some(g.clone()) },
        Matrix { .. } | Row(_) | Accent { .. } | Frac { .. } => match n {
            Row(i) => Row(i.iter().filter(|n| !matches!(n, Space(w) if *w <= 0)).map(lower_for_word).collect()),
            n @ Matrix { grid: Some(g), .. } if g.kind == "aligned" => lower(n),
            Accent { base, kind, under } => Accent { base: bx(lower_for_word(base)), kind: if *kind == "line" { "bar" } else { kind }, under: *under },
            Frac { num, den, kind } => Frac { num: bx(lower_for_word(num)), den: bx(lower_for_word(den)), kind: if *kind == "big" { "" } else { kind } },
            n => n.map(&mut lower_for_word),
        },
        n => n.map(&mut lower_for_word),
    }
}

/// Equation tree -> <m:oMath> markup.
pub fn to_omml(tree: &Node, look: &Look) -> String {
    let tree = &lower_for_word(tree);
    let face = encode(if look.font.is_empty() { "Cambria Math" } else { &look.font });
    let mut w = Writer { font: format!("<w:rFonts w:ascii=\"{face}\" w:hAnsi=\"{face}\"/>"), colour: look.colour.clone(), half: js_round(look.size * 2.0), scale: 1.0, operands: 0 };
    el("oMath", &w.items(tree.simple().items()))
}

const PR: &str = " f sSup sSub sSubSup sPre rad d nary func limLow limUpp acc bar groupChr m eqArr borderBox ";
const RPR: &str = "rStyle rFonts b bCs i iCs caps smallCaps strike dstrike outline shadow emboss imprint noProof snapToGrid vanish webHidden \
color spacing w kern position sz szCs highlight u effect bdr shd fitText vertAlign";

/// Give an existing <m:oMath> another font, size or colour; empty values keep what it has.
pub fn restyle_omml(src: &str, look: &Look) -> Res<String> {
    fn rank(name: &str) -> Option<usize> { RPR.split_ascii_whitespace().position(|w| name.strip_prefix("w:") == Some(w)) }
    fn set(rpr: &mut El, name: &str, attrs: &[(&str, &str)]) {
        let is = |k: &Kid, f: &dyn Fn(&El) -> bool| matches!(k, Kid::El(e) if f(e));
        rpr.kids.retain(|k| !is(k, &|e| e.name == name));
        let i = rpr.kids.iter().position(|k| is(k, &|e| rank(&e.name).is_none_or(|r| r > rank(name).unwrap()))).unwrap_or(rpr.kids.len());
        rpr.kids.insert(i, Kid::El(El { name: name.into(), attrs: attrs.iter().map(|(a, b)| (a.to_string(), b.to_string())).collect(), kids: vec![] }));
    }
    fn ensure<'a>(e: &'a mut El, name: &str, at: usize) -> &'a mut El {
        let i = e.kids.iter().position(|k| matches!(k, Kid::El(c) if c.name == name)).unwrap_or_else(|| {
            e.kids.insert(at, Kid::El(El { name: name.into(), ..El::default() }));
            at
        });
        if let Kid::El(c) = &mut e.kids[i] { c } else { unreachable!() }
    }
    fn change(rpr: &mut El, look: &Look) {
        if !look.font.is_empty() { set(rpr, "w:rFonts", &[("w:ascii", &look.font), ("w:hAnsi", &look.font)]) }
        if !look.colour.is_empty() { set(rpr, "w:color", &[("w:val", &look.colour)]) }
        if look.size > 0.0 { for n in ["w:sz", "w:szCs"] { set(rpr, n, &[("w:val", &js_round(look.size * 2.0).to_string())]) } }
    }
    fn visit(e: &mut El, look: &Look) {
        if e.name == "m:r" {
            let at = e.kids.iter().position(|k| matches!(k, Kid::El(c) if c.name == "m:rPr")).map_or(0, |i| i + 1);
            change(ensure(e, "w:rPr", at), look);
        } else if e.name.strip_prefix("m:").is_some_and(|n| listed(PR, n)) {
            let p = ensure(e, &format!("{}Pr", e.name.clone()), 0);
            let last = p.kids.len();
            change(ensure(ensure(p, "m:ctrlPr", last), "w:rPr", 0), look);
        }
        for k in &mut e.kids { if let Kid::El(c) = k { visit(c, look) } }
    }
    let Some(mut root) = parse(src) else { return err("err.damaged", "the equation data is damaged") };
    visit(&mut root, look);
    let mut out = String::new();
    root.write(&mut out);
    Ok(out)
}

// ------------------------------------------------------------- reader

fn from_acc(s: &str) -> &'static str {
    let c = s.chars().next().unwrap_or('\u{302}');
    if let Some((k, _)) = ACC_CHAR.iter().find(|a| a.1 == c) { return k; }
    match c { '\u{305}' | '\u{304}' | '¯' | '‾' | '―' | '_' => "bar", '\u{33f}' => "dbar", '~' => "tilde", '→' => "vec", '←' | '\u{20d6}' => "lvec", '↔' | '\u{20e1}' => "lrvec", '\u{311}' | '⏜' => "arc", '˙' => "dot",
        '¨' => "ddot", 'ˇ' => "check", '˘' => "breve", '´' => "acute", '`' => "grave", '˚' => "ring", _ => "hat" }
}
fn is_function_name(s: &str) -> bool { listed(FUNCTIONS, s) || s == "lim sup" || s == "lim inf" }
fn on(v: Option<&str>) -> bool { !matches!(v, None | Some("0" | "off" | "false")) }
fn pr<'a>(e: &'a El, group: &str, name: &str) -> Option<&'a str> {
    e.child(&format!("m:{group}"))?.child(&format!("m:{name}")).map(|x| x.attr("m:val").unwrap_or(""))
}
fn full(n: Node) -> Opt { if n.is_empty() { None } else { some(n) } }

/// The words of a function name are functions, not text.
fn named(n: Node) -> Node {
    match n {
        Text { s, kind: "text", .. } => text(s, "func"),
        Script { base: Some(b), sub, sup, pre } => script(named(b.into_simple()), sub, sup, pre),
        UnderOver { base, under, over } => UnderOver { base: bx(named(base.into_simple())), under, over },
        n => n,
    }
}

/// What most runs have; other sizes and colours become Size and Color.
#[derive(Default)]
struct Reader { size: f64, colour: Option<String> }

fn run_size(e: &El) -> f64 { e.child("w:rPr").and_then(|p| p.child("w:sz")).and_then(|s| s.attr("w:val")).and_then(|v| v.parse().ok()).unwrap_or(0.0) }
fn run_colour(e: &El) -> String {
    let c = e.child("w:rPr").and_then(|p| p.child("w:color")).and_then(|s| s.attr("w:val")).unwrap_or("").to_uppercase();
    if c.len() == 6 && c.bytes().all(|b| b.is_ascii_hexdigit()) { c } else { "000000".into() }
}

impl Reader {
    fn row(&self, e: &El) -> Node {
        let mut items = vec![];
        for k in e.elems() { self.into(k, &mut items) }
        Row(items)
    }
    fn part(&self, e: &El, name: &str) -> Node { e.child(&format!("m:{name}")).map_or_else(empty, |x| self.row(x)) }
    /// An argument that must not be empty: Word shows a placeholder, the editor a □.
    fn slot(&self, e: &El, name: &str) -> Node {
        match e.child(&format!("m:{name}")) {
            Some(x) if !x.elems().any(|k| k.name != "m:ctrlPr" && k.name != "m:argPr") => Row(vec![ch('□')]),
            _ => self.part(e, name),
        }
    }
    fn base(&self, e: &El) -> Node { self.slot(e, "e").into_simple() }

    fn into(&self, e: &El, items: &mut Vec<Node>) {
        let slot = |n: &str| bx(self.slot(e, n));
        let sc = |sub: Opt, sup: Opt, pre| script(self.base(e), sub, sup, pre);
        items.push(match e.name.as_str() {
            "m:r" => return self.run(e, items),
            "m:f" => Frac { num: slot("num"), den: slot("den"), kind: match pr(e, "fPr", "type") { Some("noBar") => "binom", Some("skw" | "lin") => "slash", _ => "" } },
            "m:sSup" => sc(None, Some(slot("sup")), false),
            "m:sSub" => sc(Some(slot("sub")), None, false),
            "m:sSubSup" => sc(Some(slot("sub")), Some(slot("sup")), false),
            "m:sPre" => sc(full(self.part(e, "sub")), full(self.part(e, "sup")), true),
            "m:rad" => Root { body: slot("e"), index: if on(pr(e, "radPr", "degHide")) { None } else { full(self.part(e, "deg")) } },
            "m:d" => self.delimited(e),
            "m:nary" => {
                let op = pr(e, "naryPr", "chr").and_then(|c| c.chars().next()).unwrap_or('∫');
                let limit = |hide: &str, n: &str| if on(pr(e, "naryPr", hide)) { None } else { full(self.slot(e, n)) };
                BigOp { op, sub: limit("subHide", "sub"), sup: limit("supHide", "sup"), body: some(self.part(e, "e")),
                    limits: pr(e, "naryPr", "limLoc").filter(|l| !l.is_empty()).map_or(!INTEGRALS.contains(op), |l| l == "undOvr") }
            }
            "m:func" => {
                items.extend(self.part(e, "fName").into_items().into_iter().map(named));
                items.extend(self.part(e, "e").into_items());
                return;
            }
            "m:limLow" => self.with_limit(e, false),
            "m:limUpp" => self.with_limit(e, true),
            "m:acc" => match pr(e, "accPr", "chr").unwrap_or("\u{302}") {
                c @ ("\u{20ee}" | "\u{20ef}") => Accent { base: bx(self.base(e)), kind: if c == "\u{20ee}" { "lvec" } else { "vec" }, under: true },
                "\u{332}" => Accent { base: bx(self.base(e)), kind: "bar", under: true },
                c => Accent { base: bx(self.base(e)), kind: from_acc(c), under: false },
            },
            "m:bar" => Accent { base: bx(self.base(e)), kind: "bar", under: pr(e, "barPr", "pos") != Some("top") },
            "m:groupChr" => {
                let c = pr(e, "groupChrPr", "chr").and_then(|c| c.chars().next()).unwrap_or('⏟');
                let (top, body) = (pr(e, "groupChrPr", "pos") == Some("top"), self.part(e, "e"));
                let accent = match c { '⏜' | '⌢' => "arc", '⏝' | '⌣' => "smile", '⇀' => "harpoon", '↼' => "lharpoon", _ => "" };
                if "⏞⏟⎴⎵".contains(c) { Brace { body: bx(body), note: None, top, square: "⎴⎵".contains(c) } }
                else if !accent.is_empty() { Accent { base: bx(body.into_simple()), kind: accent, under: !top } }
                else {
                    let arrow = match c { '→' => '⟶', '←' => '⟵', '↔' => '⟷', c => c };
                    let (under, over) = if top { (some(body), None) } else { (None, some(body)) };
                    UnderOver { base: bx(ch(arrow)), under, over }
                }
            }
            "m:m" => {
                let rows: Vec<Vec<Node>> = e.elems().filter(|r| r.name == "m:mr").map(|r| r.elems().filter(|c| c.name == "m:e").map(|c| self.row(c)).collect()).collect();
                if rows.is_empty() { return; }
                let n = rows.iter().map(Vec::len).max().unwrap_or(0);
                let mut mc = vec![];
                if let Some(p) = e.child("m:mPr") { p.find("m:mcPr", &mut mc) }
                let mut cols: Vec<char> = mc.iter().flat_map(|p| {
                    let get = |k: &str| p.child(k).and_then(|x| x.attr("m:val"));
                    let c = match get("m:mcJc") { Some("left") => 'l', Some("right") => 'r', _ => 'c' };
                    vec![c; get("m:count").and_then(|n| n.parse().ok()).unwrap_or(1usize).min(n)]
                }).collect();
                cols.resize(n, 'c');
                let mixed = cols.iter().any(|c| *c != cols[0]);
                let kind = if n > 1 && cols.iter().enumerate().all(|(i, c)| *c == if i % 2 == 0 { 'r' } else { 'l' }) { "aligned" } else { "" };
                let align = if mixed { "c" } else { match cols.first() { Some('l') => "l", Some('r') => "r", _ => "c" } };
                let grid = if mixed { Some(Box::new(Grid { kind, v: vec![0; n + 1], h: vec![0; rows.len() + 1], cols })) } else { None };
                Matrix { rows, align, grid }
            }
            "m:eqArr" => self.array(e),
            "m:borderBox" => {
                let get = |n: &str| on(pr(e, "borderBoxPr", n));
                let (up, down) = (get("strikeBLTR"), get("strikeTLBR"));
                let mut n = self.part(e, "e");
                if up || down || get("strikeH") { n = Row(vec![Strike { body: bx(n), kind: match (up, down) { (true, true) => "x", (true, _) => "up", (_, true) => "down", _ => "h" } }]) }
                if get("hideTop") && get("hideLeft") { n.into_simple() } else { Boxed(bx(n)) }
            }
            "m:phant" => { if pr(e, "phantPr", "show") != Some("0") { items.extend(self.part(e, "e").into_items()) } return; }
            "m:box" => { items.extend(self.part(e, "e").into_items()); return; }
            "m:oMath" | "m:oMathPara" | "w:ins" | "w:moveTo" | "w:sdt" | "w:sdtContent" | "w:hyperlink" | "w:smartTag" => {
                for k in e.elems() { self.into(k, items) }
                return;
            }
            _ => return, // properties, bookmarks, deleted text ...
        });
    }

    fn with_limit(&self, e: &El, top: bool) -> Node {
        let lim = Some(bx(self.slot(e, "lim")));
        match self.base(e) {
            Brace { body, note: None, top: t, square } if t == top => Brace { body, note: lim, top, square },
            UnderOver { base, under, over: None } if top => UnderOver { base, under, over: lim },
            UnderOver { base, under: None, over } if !top => UnderOver { base, under: lim, over },
            BigOp { op, sub, sup: None, body, .. } if top && body.as_ref().is_none_or(|b| b.is_empty()) => BigOp { op, sub, sup: lim, body: None, limits: true },
            BigOp { op, sub: None, sup, body, .. } if !top && body.as_ref().is_none_or(|b| b.is_empty()) => BigOp { op, sub: lim, sup, body: None, limits: true },
            b => { let (under, over) = if top { (None, lim) } else { (lim, None) }; UnderOver { base: bx(b), under, over } }
        }
    }

    fn delimited(&self, e: &El) -> Node {
        let get = |n: &str, d: char| pr(e, "dPr", n).map_or(Some(d), |v| v.chars().next().map(|c| match c { '〈' => '⟨', '〉' => '⟩', '∣' | '│' => '|', '∥' => '‖', c => c }));
        let sep = get("sepChr", '|');
        let mut items = vec![];
        for (i, k) in e.elems().filter(|k| k.name == "m:e").enumerate() {
            if i > 0 { match sep { Some(c) if "|‖/".contains(c) => items.push(Mid(c)), Some(c) => items.push(ch(c)), None => {} } }
            items.extend(self.row(k).into_items());
        }
        let (left, right) = (get("begChr", '('), get("endChr", ')'));
        if (left, right) == (Some('('), Some(')')) && matches!(items[..], [Frac { kind: "binom", .. }]) { return items.pop().unwrap(); }
        Fence { left, right, body: bx(Row(items)) }
    }

    fn array(&self, e: &El) -> Node {
        let is = |n: Option<&Node>, c: char| n.and_then(Node::as_ch) == Some(c);
        let (mut and, mut first, mut last) = (0, 0, 0);
        let mut rows = vec![];
        for k in e.elems().filter(|k| k.name == "m:e") {
            let mut items = self.row(k).into_items();
            if pr(e, "eqArrPr", "maxDist").is_some() { // Word's own "equation#(number)"
                if let Some(i) = items.iter().position(|n| is(Some(n), '#')) { items.truncate(i) }
            }
            and += items.iter().any(|n| is(Some(n), '&')) as usize;
            first += is(items.first(), '&') as usize;
            last += (items.len() > 1 && is(items.last(), '&')) as usize;
            items.retain(|n| !is(Some(n), '&'));
            rows.push(Row(items));
        }
        if rows.len() == 1 { return rows.pop().unwrap(); }
        let n = rows.len();
        Stack { rows, align: if and == 0 { "c" } else if first == n { "l" } else if last == n { "r" } else { "=" } }
    }

    fn run(&self, e: &El, items: &mut Vec<Node>) {
        let size = if self.size > 0.0 { run_size(e) } else { 0.0 };
        let factor = if size > 0.0 && size != self.size { nearest_size(size / self.size) } else { None };
        let colour = self.colour.as_ref().map(|_| run_colour(e)).filter(|c| Some(c) != self.colour.as_ref());
        if factor.is_none() && colour.is_none() { return plain_run(e, items); }
        let mut inside = vec![];
        plain_run(e, &mut inside);
        if inside.is_empty() { return; }
        if let Some(factor) = factor { inside = vec![Size { body: bx(Row(inside)), factor }] }
        if let Some(colour) = colour { inside = vec![Color { body: bx(Row(inside)), colour }] }
        items.extend(inside);
    }
}

fn plain_run(e: &El, items: &mut Vec<Node>) {
    let s: String = e.elems().filter(|k| k.name == "m:t").map(El::text).collect();
    if s.is_empty() { return; }
    if s.chars().all(|c| ('\u{2000}'..='\u{205f}').contains(&c) && space_width(c as u32).is_some()) {
        items.extend(s.chars().filter_map(|c| space_width(c as u32)).filter(|w| *w > 0).map(Space));
        return;
    }
    if on(pr(e, "rPr", "nor").map(|v| if v.is_empty() { "1" } else { v })) {
        let b = e.child("w:rPr").and_then(|p| p.child("w:b")).is_some_and(|b| on(Some(b.attr("w:val").unwrap_or("1"))));
        if let Some(Text { s: t, kind: "text", bold }) = items.last_mut() { if *bold == b { t.push_str(&s); return; } }
        items.push(Text { s, kind: "text", bold: b });
        return;
    }
    let style = match pr(e, "rPr", "sty") { Some("p") => "up", Some("b") => "b", Some("bi") => "bi", _ => "" };
    let face = match pr(e, "rPr", "scr") { Some("double-struck") => "bb", Some("fraktur") => "frak", Some("script") => "cal", _ => "" };
    if style == "up" && is_function_name(&s) { items.push(text(s, "func")); return; }
    let chars: Vec<char> = s.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        if style == "up" { // an upright word
            let len = chars[i..].iter().take_while(|c| c.is_ascii_alphabetic()).count();
            if len > 1 {
                let word: String = chars[i..i + len].iter().collect();
                let kind = if is_function_name(&word) { "func" } else { "text" };
                items.push(text(word, kind));
                i += len;
                continue;
            }
        }
        let (mut c, mut st) = (chars[i], style);
        i += 1;
        if let Some((p, s)) = plain(c) { c = p; st = if !s.is_empty() { s } else if style == "up" { "" } else { style } }
        if !face.is_empty() { c = alphabet(face, c) }
        c = match c { '-' => '−', '*' => '∗', '\'' => '′', '〈' => '⟨', '〉' => '⟩', c => c };
        if let Some(w) = space_width(c as u32) { if w > 0 { items.push(Space(w)) } }
        else if ('\u{2061}'..='\u{2064}').contains(&c) {} // invisible operators
        else if c.is_ascii_digit() { if st.starts_with('b') { items.push(Ch(c, "b")) } else { push_digit(items, c) } }
        else { items.push(Ch(c, if !is_alpha(c) || st == "up" && GREEK_UC.contains(c) { "" } else { st })) }
    }
}

/// Neighbours of the same size or colour become one.
fn join(n: &Node) -> Node {
    let Row(items) = n else { return n.map(&mut join) };
    let mut out: Vec<Node> = vec![];
    for x in items {
        let x = join(x);
        match (out.last_mut(), &x) {
            (Some(Size { body: a, factor: f }), Size { body: b, factor: g }) if f == g => { let mut i = a.items().to_vec(); i.extend_from_slice(b.items()); **a = Row(i) }
            (Some(Color { body: a, colour: f }), Color { body: b, colour: g }) if f == g => { let mut i = a.items().to_vec(); i.extend_from_slice(b.items()); **a = join(&Row(i)) }
            _ => out.push(x),
        }
    }
    Row(out)
}

/// <m:oMath> markup -> equation tree.  around: size in points of the words around it, or 0; tells which parts are normal.
pub fn from_omml(src: &str, around: f64) -> Res<Node> {
    let Some(math) = parse(src) else { return err("err.damaged", "the equation data is damaged") };
    let (mut runs, mut controls) = (vec![], vec![]);
    let holder = El { kids: vec![Kid::El(math)], ..El::default() };
    holder.find("m:r", &mut runs);
    holder.find("m:ctrlPr", &mut controls);
    let (mut sizes, mut colours): (HashMap<u32, usize>, HashMap<String, usize>) = Default::default();
    for r in &runs {
        let len = r.text().chars().count().max(1);
        let s = run_size(r);
        if s > 0.0 { *sizes.entry(s as u32).or_default() += len }
        *colours.entry(run_colour(r)).or_default() += len;
    }
    let mut reader = Reader::default();
    if sizes.len() > 1 {
        for c in controls { let s = run_size(c); if s > 0.0 { *sizes.entry(s as u32).or_default() += 1 } }
        let around = (around * 2.0) as u32;
        reader.size = if sizes.contains_key(&around) { around } else { *sizes.iter().max_by_key(|(s, n)| (**n, **s)).unwrap().0 } as f64;
    }
    if let Some(c) = ["", "auto", "000000"].iter().find(|c| colours.len() > 1 && colours.contains_key(**c)) { reader.colour = Some(c.to_string()) }
    else if colours.len() > 1 { reader.colour = colours.into_iter().max_by_key(|(c, n)| (*n, c.clone())).map(|c| c.0) }
    Ok(crate::mtef::tidy(&join(&reader.row(&holder))))
}
