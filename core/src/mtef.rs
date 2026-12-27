//! MathType equation data (MTEF).  Reads version 5 (MathType 4 and later) and versions 2-3
//! (Equation Editor 3.0, MathType 1-3); writes version 5.  Written from the published format
//! descriptions, not from MathType itself.
use crate::ast::{Node::*, *};
use crate::cfb::{self, u16_at, u32_at};
use crate::chars::*;

const STREAM: &str = "Equation Native";
const CLSID: [u8; 16] = [3, 0xCE, 2, 0, 0, 0, 0, 0, 0xC0, 0, 0, 0, 0, 0, 0, 0x46];
const MAX_DEPTH: usize = 60;
const FENCES: [&str; 9] = ["⟨⟩", "()", "{}", "[]", "||", "‖‖", "⌊⌋", "⌈⌉", "⟦⟧"];
const PRIMES: &str = "′″‴";

fn damaged<T>() -> Res<T> { err("err.damaged", "the equation data is damaged") }
fn align_of(n: u8) -> Option<&'static str> { [None, Some("l"), Some("c"), Some("r"), Some("="), Some("r")].get(n as usize).copied().flatten() }

// ------------------------------------------------------------- shared by the readers

/// Collect digits (and an inner '.' or ',') into one number.
pub fn push_digit(items: &mut Vec<Node>, c: char) {
    if let Some(Text { s, kind: "num", .. }) = items.last_mut() { s.push(c); return; }
    if let [.., Text { kind: "num", .. }, Ch(p @ ('.' | ','), "")] = items[..] {
        items.pop();
        if let Some(Text { s, .. }) = items.last_mut() { s.push(p); s.push(c); }
        return;
    }
    items.push(text(c, "num"));
}

pub fn is_primes(n: &Node) -> bool { !n.is_empty() && n.items().iter().all(|i| i.as_ch().is_some_and(|c| PRIMES.contains(c))) }

/// Hang scripts on the last item, merging with scripts already there.
pub fn attach(items: &mut Vec<Node>, sub: Opt, sup: Opt) {
    if matches!(items.last(), None | Some(Space(_))) { items.push(script(empty(), sub, sup, false)); return; }
    match items.pop().unwrap() {
        Script { base, sub: a, sup: b, pre: false }
            if (a.is_none() || sub.is_none()) && (b.is_none() || sup.is_none() || b.as_ref().is_some_and(|b| is_primes(b))) => {
            let sup = match (b, sup) {
                (Some(b), Some(s)) => { let mut i = b.into_items(); i.extend(s.into_items()); some(Row(i)) }
                (b, s) => s.or(b),
            };
            items.push(Script { base, sub: sub.or(a), sup, pre: false });
        }
        last => items.push(script(last, sub, sup, false)),
    }
}

// ------------------------------------------------------------- reader

struct Raw { code: u32, face: i32, start: bool, embells: Vec<u8>, bold: bool, italic: bool }

impl Raw {
    fn char(&self) -> char {
        let n = self.code;
        let c = private(n).unwrap_or(if (0xD800..0xF900).contains(&n) || n < 32 { '\u{fffd}' } else { char::from_u32(n).unwrap_or('\u{fffd}') });
        match c { '-' if self.face != 1 => '−', '\'' if self.face != 1 => '′', c => c }
    }
    fn embellish(&self, mut node: Node) -> Node {
        let mut primes = vec![];
        for &e in &self.embells {
            node = match e {
                5 => { primes.push(ch('′')); node }
                6 => { primes.push(ch('″')); node }
                18 => { primes.push(ch('‴')); node }
                7 => script(node, None, some(Row(vec![ch('‵')])), true),
                10 | 16 | 21 | 22 | 23 => match (&node, e) {
                    (Ch(c, style), 10) if negate(*c).is_some() => Ch(negate(*c).unwrap(), style),
                    _ => Strike { body: bx(node), kind: match e { 16 => "h", 21 => "x", 23 => "down", _ => "up" } },
                },
                _ => match ACCENTS.iter().find(|(_, (over, under))| *over == e || *under == e) {
                    Some((kind, (over, _))) => Accent { base: bx(node), kind, under: *over != e },
                    None => node,
                },
            };
        }
        if primes.is_empty() { node } else { script(node, None, some(Row(primes)), false) }
    }
}

enum Rec { Slot(Option<Node>), Char(Raw), Node(Node), Embell(u8), Colour(Option<String>) }

struct Reader<'a> {
    d: &'a [u8], p: usize, styles: Vec<u8>, colours: Vec<String>,
    /// sizes in points: full, script, second script, symbol, small symbol
    points: Vec<f64>, now: f64,
    /// 5, or the old version and how its embellishments are written
    version: u8, loose: bool,
}

fn from_position(face: i32, pos: u32) -> u32 {
    if (4..=6).contains(&face) { if let Some(c) = symbol_at(pos) { return c as u32; } }
    if pos == 0 { 63 } else { pos }
}

impl Reader<'_> {
    fn u8(&mut self) -> Res<u8> { self.p += 1; self.d.get(self.p - 1).copied().map_or_else(damaged, Ok) }
    fn u16(&mut self) -> Res<u16> { Ok(self.u8()? as u16 | (self.u8()? as u16) << 8) }
    fn uint(&mut self) -> Res<usize> { let b = self.u8()?; Ok(if b == 255 { self.u16()? as usize } else { b as usize }) }
    fn sint(&mut self) -> Res<i32> { let b = self.u8()?; Ok(if b == 255 { self.u16()? as i32 - 32768 } else { b as i32 - 128 }) }
    fn cstr(&mut self) -> Res<()> { while self.u8()? != 0 {} Ok(()) }
    fn nudge(&mut self, on: bool) -> Res<()> {
        if on && (self.u8()?, self.u8()?) == (128, 128) { self.p += 4 }
        Ok(())
    }

    fn dimensions(&mut self) -> Res<Vec<f64>> {
        let mut half = None;
        let mut values = vec![];
        for _ in 0..self.u8()? {
            let mut nibble = |r: &mut Self| -> Res<u8> {
                if let Some(h) = half.take() { return Ok(h); }
                let b = r.u8()?;
                half = Some(b & 15);
                Ok(b >> 4)
            };
            nibble(self)?; // unit: points for the first size, percent for the others
            let mut s = String::new();
            loop { match nibble(self)? { 15 => break, d => s.push_str(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "-"].get(d as usize).unwrap_or(&"")) } }
            values.push(s.parse().unwrap_or(0.0));
        }
        Ok(values)
    }

    fn finish(&mut self) -> Res<Node> {
        let items: Vec<Node> = self.objects(0)?.into_iter().filter_map(|r| match r {
            Rec::Slot(n) => Some(n.unwrap_or_else(empty)),
            Rec::Node(n) => Some(n),
            Rec::Char(c) => Some(assemble(vec![Rec::Char(c)])),
            _ => None,
        }).collect();
        Ok(if items.len() == 1 { Row(items).into_simple() } else { Row(items) })
    }

    /// Records up to END; definitions are absorbed.
    fn objects(&mut self, depth: usize) -> Res<Vec<Rec>> {
        if depth > MAX_DEPTH { return damaged(); }
        if self.version != 5 { return self.old_objects(depth); }
        let mut out = vec![];
        let mut own: Option<(usize, f64)> = None; // where text of a size of its own starts
        loop {
            let t = if depth == 0 && self.p >= self.d.len() { 0 } else { self.u8()? }; // some writers drop the last END
            if matches!(t, 0 | 9..=14) { if let Some((from, factor)) = own.take() { sized(&mut out, from, factor) } }
            match t {
                0 => return Ok(out),
                1 => {
                    let o = self.u8()?;
                    self.nudge(o & 8 != 0)?;
                    out.push(Rec::Slot(self.line(depth, o & 4 != 0, o & 2 != 0, o & 1 != 0)?));
                }
                2 => out.push(Rec::Char(self.char(depth)?)),
                3 => out.push(Rec::Node(self.template(depth)?)),
                4 => { let o = self.u8()?; self.nudge(o & 8 != 0)?; out.push(Rec::Slot(Some(self.pile(depth, o & 2 != 0)?))) }
                5 => { let o = self.u8()?; self.nudge(o & 8 != 0)?; out.push(Rec::Node(self.matrix(depth)?)) }
                6 => { let o = self.u8()?; self.nudge(o & 8 != 0)?; out.push(Rec::Embell(self.u8()?)) }
                7 => self.ruler()?,
                8 => { self.uint()?; let s = self.u8()?; self.styles.push(s) }
                9 => own = self.size()?.map(|f| (out.len(), f)),
                10..=14 => if let Some(p) = self.points.get(t as usize - 10) { self.now = *p },
                15 => { let i = self.uint()?; out.push(Rec::Colour(i.checked_sub(1).and_then(|i| self.colours.get(i).cloned()))) }
                16 => {
                    let o = self.u8()?;
                    let mut v = vec![];
                    for _ in 0..if o & 1 != 0 { 4 } else { 3 } { v.push((self.u16()? as f64 / 1000.0).min(1.0)) }
                    if o & 1 != 0 { let k = v[3]; v = v[..3].iter().map(|x| (1.0 - x) * (1.0 - k)).collect() } // CMYK
                    self.colours.push(v.iter().map(|x| format!("{:02X}", (x * 255.0).round_ties_even() as u8)).collect());
                    if o & 4 != 0 { self.cstr()? }
                }
                17 => { self.uint()?; self.cstr()? }
                18 => {
                    self.u8()?;
                    let sizes = self.dimensions()?;
                    let full = sizes.first().copied().filter(|x| *x > 0.0).unwrap_or(12.0);
                    let part = |i: usize| full * sizes.get(i).copied().filter(|x| *x > 0.0).unwrap_or(100.0) / 100.0;
                    self.points = vec![full, part(1), part(2), part(3), part(4)];
                    self.now = full;
                    self.dimensions()?;
                    for _ in 0..self.u8()? { if self.uint()? != 0 { self.u8()?; } }
                }
                19 => self.cstr()?,
                100.. => { let n = self.uint()?; self.p += n }
                _ => return damaged(),
            }
        }
    }

    /// Factor for text with a size of its own.
    fn size(&mut self) -> Res<Option<f64>> {
        Ok(match self.u8()? {
            101 => { let s = self.u16()? as f64 / 32.0; if self.now > 0.0 && s > 0.0 { nearest_size(s / self.now) } else { None } }
            b => { self.p += if b == 100 { 3 } else { 1 }; None }
        })
    }
    fn ruler(&mut self) -> Res<()> { let n = self.u8()? as usize; self.p += 3 * n; Ok(()) }
    fn ruler_if(&mut self, on: bool) -> Res<()> {
        if !on { return Ok(()); }
        if self.u8()? & 15 != 7 { return damaged(); }
        self.ruler()
    }

    fn line(&mut self, depth: usize, spacing: bool, ruler: bool, missing: bool) -> Res<Option<Node>> {
        if spacing { self.u16()?; }
        self.ruler_if(ruler)?;
        if missing { return Ok(None); }
        Ok(Some(assemble(self.objects(depth + 1)?)))
    }

    fn slots(&mut self, depth: usize) -> Res<(Vec<Option<Node>>, Vec<Raw>)> {
        let (mut slots, mut chars) = (vec![], vec![]);
        for r in self.objects(depth + 1)? {
            match r { Rec::Slot(n) => slots.push(n.map(Node::into_row)), Rec::Char(c) => chars.push(c), _ => {} }
        }
        Ok((slots, chars))
    }

    fn pile(&mut self, depth: usize, ruler: bool) -> Res<Node> {
        let align = align_of(self.u8()?).unwrap_or("l");
        self.u8()?;
        self.ruler_if(ruler)?;
        let mut rows: Vec<Node> = self.slots(depth)?.0.into_iter().map(|n| n.unwrap_or_else(empty)).collect();
        Ok(if rows.len() == 1 { rows.pop().unwrap() } else { Stack { rows, align } })
    }

    fn matrix(&mut self, depth: usize) -> Res<Node> {
        self.u8()?;
        let align = match align_of(self.u8()?) { None | Some("=") => "c", Some(a) => a };
        self.u8()?;
        let (rows, cols) = (self.u8()? as usize, self.u8()? as usize);
        let mut lines = |n: usize| -> Vec<u8> { // two bits each, the first lowest; 1 solid, 2 dashed, 3 dotted
            let at = self.p;
            self.p += (2 * (n + 1)).div_ceil(8);
            (0..=n).map(|i| self.d.get(at + i / 4).map_or(0, |b| (b >> (2 * (i % 4)) & 3 != 0) as u8)).collect()
        };
        let (h, v) = (lines(rows), lines(cols));
        let cells: Vec<Node> = self.slots(depth)?.0.into_iter().map(|n| n.unwrap_or_else(empty)).collect();
        if cols == 0 || cells.len() != rows * cols { return damaged(); }
        let g = Grid { kind: "", cols: vec![align.chars().next().unwrap(); cols], v, h };
        Ok(Matrix { rows: cells.chunks(cols).map(<[Node]>::to_vec).collect(), align, grid: if g.lined() { Some(Box::new(g)) } else { None } })
    }

    fn raw(&mut self, depth: usize, code: u32, face: i32, start: bool, embells: bool) -> Res<Raw> {
        let mut list = vec![];
        if embells { for r in self.objects(depth + 1)? { if let Rec::Embell(e) = r { list.push(e) } } }
        let style = if face < 0 { self.styles.get((-face - 1) as usize).copied().unwrap_or(0) } else { 0 };
        Ok(Raw { code, face, start, embells: list, bold: style & 1 != 0, italic: style & 2 != 0 })
    }

    fn char(&mut self, depth: usize) -> Res<Raw> {
        let o = self.u8()?;
        self.nudge(o & 8 != 0)?;
        let face = self.sint()?;
        let code = if o & 32 != 0 { None } else { Some(self.u16()? as u32) };
        let pos = if o & 4 != 0 { self.u8()? as u32 } else if o & 16 != 0 { self.u16()? as u32 } else { 0 };
        self.raw(depth, code.unwrap_or_else(|| from_position(face, pos)), face, o & 2 != 0, o & 1 != 0)
    }

    fn template(&mut self, depth: usize) -> Res<Node> {
        let o = self.u8()?;
        self.nudge(o & 8 != 0)?;
        let sel = self.u8()?;
        let mut v = self.u8()? as u32;
        if v & 0x80 != 0 { v = v & 0x7F | (self.u8()? as u32) << 8 }
        self.u8()?;
        let (slots, chars) = self.slots(depth)?;
        let opt = |i: usize| -> Opt { slots.get(i).cloned().flatten().map(bx) };
        let slot = |i: usize| opt(i).unwrap_or_else(|| bx(empty()));
        let has = |bit: u32| v & bit != 0;
        let accent = |kind, under| Accent { base: slot(0), kind, under };
        Ok(match sel {
            0..=8 => Fence { left: at(FENCES[sel as usize], 0).filter(|_| has(1)), right: at(FENCES[sel as usize], 1).filter(|_| has(2)), body: slot(0) },
            9 => Fence { left: at("()[]", (v & 3) as usize), right: at("()[]", (v >> 4 & 3) as usize), body: slot(0) },
            10 => Root { body: slot(0), index: opt(1).filter(|_| has(1)) },
            11 => Frac { num: slot(0), den: slot(1), kind: if has(2) { "slash" } else if has(1) { "small" } else { "" } },
            12 | 13 => accent(if has(1) { "dbar" } else { "bar" }, sel == 12),
            14 => {
                let arrow = if has(1) { '⇄' } else if has(2) { '⇌' } else { match v & 0x30 { 0x10 => '⟵', 0x20 => '⟶', _ => '⟷' } };
                UnderOver { base: bx(ch(arrow)), under: opt(1), over: opt(0) }
            }
            15..=22 => {
                let op = match sel {
                    15 => {
                        let n = (v & 3).max(1) as usize - 1;
                        match v >> 2 & 3 { 0 => at("∫∬∭", n), k if k == 1 || n > 0 => at("∮∯∰", n), 2 => Some('∲'), _ => Some('∳') }.unwrap()
                    }
                    16..=20 => at("∑∏∐⋃⋂", sel as usize - 16).unwrap(),
                    _ => chars.first().map(Raw::char).or_else(|| slot(3).simple().as_ch()).unwrap_or('∑'),
                };
                BigOp { op, sub: opt(1).filter(|_| has(0x10)), sup: opt(2).filter(|_| has(0x20)), body: Some(slot(0)), limits: has(0x40) }
            }
            23 => UnderOver { base: bx(slot(0).into_simple()), under: opt(1), over: opt(2) },
            24 | 25 => Brace { body: slot(0), note: Some(slot(1)), top: has(1), square: sel == 25 },
            26 => LongDiv { body: slot(0), quotient: opt(1).filter(|_| has(1)) },
            27..=29 => Script { base: None, sub: opt(0).filter(|_| sel != 28), sup: opt(1).filter(|_| sel != 27), pre: has(1) },
            30 => dirac(*slot(0), *slot(1), v & 3),
            31 => accent(match (has(8), has(1), has(2)) { (true, l, _) => if l { "lharpoon" } else { "harpoon" }, (_, true, true) => "lrvec", (_, true, _) => "lvec", _ => "vec" }, has(4)),
            32..=35 => accent(["tilde", "hat", "arc", "joint"][sel as usize - 32], false),
            36 => Strike { body: slot(0), kind: if has(1) { "h" } else { match v & 6 { 6 => "x", 4 => "down", _ => "up" } } },
            37 => Boxed(slot(0)),
            _ => return err_arg("err.template", "MathType template %s is not supported", sel.to_string()),
        })
    }

    // -- versions 2 and 3: options sit in the high half of the tag byte
    fn old_objects(&mut self, depth: usize) -> Res<Vec<Rec>> {
        let mut out = vec![];
        loop {
            if depth == 0 && self.p >= self.d.len() { return Ok(out); }
            let tag = self.u8()?;
            let has = |bit: u8| tag & bit != 0;
            if (1..=6).contains(&(tag & 15)) { self.nudge(has(0x80))? }
            match tag & 15 {
                0 => return Ok(out),
                1 => out.push(Rec::Slot(self.line(depth, has(0x40), has(0x20), has(0x10))?)),
                2 => {
                    let face = self.u8()? as i32 - 128;
                    let mut code = if self.version < 3 { self.u8()? as u32 } else { self.u16()? as u32 };
                    if self.version < 3 { code = from_position(face, code) }
                    if (0xEB00..=0xEB08).contains(&code) { code += 0x400 }
                    out.push(Rec::Char(self.raw(depth, code, face, has(0x10), has(0x20))?));
                }
                3 => out.push(Rec::Node(self.old_template(depth)?)),
                4 => out.push(Rec::Slot(Some(self.pile(depth, has(0x20))?))),
                5 => out.push(Rec::Node(self.matrix(depth)?)),
                6 => {
                    out.push(Rec::Embell(self.u8()?));
                    if self.loose { loop { match self.u8()? { 0 => break, e => out.push(Rec::Embell(e)) } } }
                }
                7 => self.ruler()?,
                8 => {
                    let i = (127 - self.u8()? as i32).max(0) as usize;
                    let style = self.u8()?;
                    if self.styles.len() <= i { self.styles.resize(i + 1, 0) }
                    self.styles[i] = style;
                    self.cstr()?;
                }
                9 => { self.size()?; }
                10..=14 => {}
                _ => return damaged(),
            }
        }
    }

    fn old_template(&mut self, depth: usize) -> Res<Node> {
        let (sel, v) = (self.u8()?, self.u8()?);
        self.u8()?;
        let (slots, _) = self.slots(depth)?;
        let opt = |i: usize| -> Opt { slots.get(i).cloned().flatten().map(bx) };
        let slot = |i: usize| opt(i).unwrap_or_else(|| bx(empty()));
        let first = || slots.iter().flatten().next().cloned().map(bx).or(some(empty()));
        let s = sel as usize;
        Ok(match sel {
            0..=7 => Fence { left: at(FENCES[s], 0).filter(|_| v != 2), right: at(FENCES[s], 1).filter(|_| v != 1), body: slot(0) },
            8..=12 => Fence { left: at("[]][(", s - 8), right: at("[][)]", s - 8), body: slot(0) },
            13 => Root { body: slot(0), index: opt(1).filter(|_| v != 0) },
            14 => Frac { num: slot(0), den: slot(1), kind: if v != 0 { "small" } else { "" } },
            15 | 44 => {
                let (sub, sup) = match v { 0 => (None, first()), 1 => (first(), None), _ => (opt(0), opt(1)) };
                Script { base: None, sub, sup, pre: sel == 44 }
            }
            16 | 17 => Accent { base: slot(0), kind: if v != 0 { "dbar" } else { "bar" }, under: sel == 16 },
            18..=20 => { let (under, over) = if v != 0 { (first(), None) } else { (None, first()) }; UnderOver { base: bx(ch(at("⟵⟶⟷", s - 18).unwrap())), under, over } }
            21..=26 => {
                let (ring, sub, sup) = match sel {
                    21 => (v >= 3, matches!(v, 1 | 2 | 4), v == 2),
                    24 => (v == 2, true, v == 0),
                    25 | 26 => (v == 0, true, false),
                    _ => (v >= 2, v == 1 || v == 3, false),
                };
                BigOp { op: at(if ring { "∮∯∰" } else { "∫∬∭" }, (s - 21) % 3).unwrap(), sub: opt(1).filter(|_| sub), sup: opt(2).filter(|_| sup), body: Some(slot(0)), limits: sel >= 24 }
            }
            27 | 28 => Brace { body: slot(0), note: Some(slot(1)), top: sel == 27, square: false },
            29..=38 => BigOp { op: at("∑∏∐⋃⋂", (s - 29) / 2).unwrap(), sub: opt(1).filter(|_| v < 2), sup: opt(2).filter(|_| v == 1), body: Some(slot(0)), limits: (s - 29) % 2 == 0 },
            39 => {
                let base = bx(slot(0).into_simple());
                let limit = opt(1).or(opt(2));
                let (under, over) = match v { 2 => (opt(1), opt(2)), 0 => (None, limit), _ => (limit, None) };
                UnderOver { base, under, over }
            }
            40 => LongDiv { body: slot(0), quotient: opt(1).filter(|_| v == 0) },
            41 => Frac { num: slot(0), den: slot(1), kind: "slash" },
            45 => dirac(*slot(0), *slot(1), if v == 0 { 3 } else { v as u32 }),
            46 | 47 => Accent { base: slot(0), kind: ["lvec", "vec", "lrvec"].get(v as usize).unwrap_or(&"vec"), under: sel == 46 },
            48 => Accent { base: slot(0), kind: "arc", under: false },
            _ => return err_arg("err.template", "MathType template %s is not supported", sel.to_string()),
        })
    }
}

fn dirac(left: Node, right: Node, parts: u32) -> Node {
    if parts == 3 {
        let mut items = left.into_items();
        items.push(Mid('|'));
        items.extend(right.into_items());
        return Fence { left: Some('⟨'), right: Some('⟩'), body: bx(Row(items)) };
    }
    if parts & 1 != 0 { return Fence { left: Some('⟨'), right: Some('|'), body: bx(left) }; }
    Fence { left: Some('|'), right: Some('⟩'), body: bx(if right.is_empty() { left } else { right }) }
}

/// Wrap the records from an index on in a Size.
fn sized(out: &mut Vec<Rec>, from: usize, factor: f64) {
    let part = out.split_off(from);
    if part.is_empty() { return; }
    // A colour that is still on at the end also holds for what follows.
    let last = part.iter().rev().find_map(|r| if let Rec::Colour(c) = r { Some(c.clone()) } else { None });
    let body = assemble(part);
    if !body.is_empty() { out.push(Rec::Node(Size { body: bx(body), factor })) }
    if let Some(c) = last { out.push(Rec::Colour(c)) }
}

/// From flat records to a tree: scripts are hung on their bases.
fn assemble(objs: Vec<Rec>) -> Node {
    struct Out { items: Vec<Node>, pre: Option<(Opt, Opt)>, colour: Option<String>, start: usize }
    impl Out {
        fn push(&mut self, n: Node) {
            let n = if matches!(n, Space(_)) { n } else if let Some((sub, sup)) = self.pre.take() { script(n, sub, sup, true) } else { n };
            self.items.push(n);
        }
        fn recolour(&mut self, new: Option<String>) {
            if let Some(colour) = self.colour.take() {
                let part = self.items.split_off(self.start.min(self.items.len()));
                if !part.is_empty() { self.items.push(Color { body: bx(Row(part)), colour }) }
            }
            self.colour = new.filter(|c| c != "000000");
            self.start = self.items.len();
        }
    }
    let mut o = Out { items: vec![], pre: None, colour: None, start: 0 };
    for r in objs {
        match r {
            Rec::Colour(c) => o.recolour(c),
            Rec::Char(r) => push_char(&mut o.items, &mut o.pre, r),
            Rec::Embell(_) | Rec::Slot(None) => {}
            Rec::Node(Script { base: None, sub, sup, pre }) => if pre { o.pre = Some((sub, sup)) } else { attach(&mut o.items, sub, sup) },
            Rec::Slot(Some(n)) | Rec::Node(n) => if let Row(i) = n { for n in i { o.push(n) } } else { o.push(n) },
        }
    }
    o.recolour(None);
    if let Some((sub, sup)) = o.pre { o.items.push(script(empty(), sub, sup, true)) }
    Row(join_letters(o.items))
}

/// Function names whose letters each came alone, as in some version 3 files: l i m -> lim.
fn join_letters(items: Vec<Node>) -> Vec<Node> {
    let letter = |n: &Node| match n { Text { s, kind: "func", bold: false } if s.chars().count() == 1 => Some(s.clone()), _ => None };
    let (mut out, mut i) = (vec![], 0);
    while i < items.len() {
        let word: String = items[i..].iter().map_while(letter).collect();
        let n = word.chars().count();
        if n > 1 && listed(FUNCTIONS, &word) { out.push(text(word, "func")); i += n } else {
            out.extend_from_slice(&items[i..i + n.max(1)]);
            i += n.max(1);
        }
    }
    out
}

fn push_char(items: &mut Vec<Node>, pre: &mut Option<(Opt, Opt)>, r: Raw) {
    // The rest of a word or number whose first sign took the scripts before it.
    if let (None, true, true, Some(Script { base: Some(b), pre: true, .. })) = (&pre, r.embells.is_empty(), !r.start, items.last_mut()) {
        if let Text { s, kind, .. } = &mut **b {
            let c = r.char();
            if *kind == "func" && r.face == 2 && is_alpha(c) || *kind == "num" && !r.bold && r.face != 7 && c.is_ascii_digit() || *kind == "text" && r.face == 1 { s.push(c); return; }
        }
    }
    let mut push = |items: &mut Vec<Node>, n: Node| {
        let n = if matches!(n, Space(_)) { n } else if let Some((sub, sup)) = pre.take() { script(n, sub, sup, true) } else { n };
        items.push(n);
    };
    if r.face != 1 {
        if let Some(w) = space_width(r.code) { if w > 0 { push(items, Space(w)) } return; }
    }
    let mut c = r.char();
    let plain = r.embells.is_empty();
    if r.face == 1 || r.face == 12 || r.face < 0 && !r.italic && c.is_ascii_alphabetic() {
        if c == '\u{a0}' { c = ' ' }
        if is_greek(c) { push(items, r.embellish(Ch(c, if r.bold { "b" } else { "up" }))); return; }
        if let Some(Text { s, kind: "text", bold }) = items.last_mut() { if plain && *bold == r.bold { s.push(c); return; } }
        push(items, r.embellish(Text { s: c.into(), kind: "text", bold: r.bold }));
    } else if r.face == 2 && is_alpha(c) {
        if let Some(Text { s, kind: "func", .. }) = items.last_mut() { if plain && !r.start { s.push(c); return; } }
        push(items, r.embellish(text(c, "func")));
    } else if c.is_ascii_digit() && plain && r.face != 7 && !r.bold {
        if pre.is_some() { let n = text(c, "num"); let (sub, sup) = pre.take().unwrap(); items.push(script(n, sub, sup, true)) } else { push_digit(items, c) }
    } else {
        push(items, r.embellish(Ch(c, if r.face == 7 || r.bold && !r.italic { "b" } else if r.bold { "bi" } else { "" })));
    }
}

/// Bytes of one equation; the largest that MAX_SIGNS allows has far fewer.
const MAX_BYTES: usize = 2 << 20;

/// MTEF bytes -> equation tree.
pub fn parse_mtef(d: &[u8]) -> Res<Node> {
    if d.len() > MAX_BYTES { return err("err.toolarge", "the equation is too large"); }
    let version = d.first().copied().unwrap_or(0);
    let reader = |loose| Reader { d, p: 5, styles: vec![], colours: vec![], points: vec![], now: 0.0, version, loose };
    if version == 5 {
        let mut r = reader(false);
        r.cstr()?;
        r.u8()?;
        return Ok(tidy(&binomials(&r.finish()?)));
    }
    if version != 2 && version != 3 { return err_arg("err.version", "MathType format version %s is not supported", version.to_string()); }
    let read = |loose| -> Res<Node> {
        let mut r = reader(loose);
        let tree = r.finish()?;
        // Only zero padding may follow.
        if d.get(r.p..).is_some_and(|rest| rest.iter().any(|b| *b != 0)) { return damaged(); }
        Ok(tidy(&binomials(&numbers(&tree))))
    };
    read(true).or_else(|_| read(false))
}

/// What a file cannot say: an upright letter alone is no word, and the comma in (1,2) is not part of a number.
pub fn tidy(n: &Node) -> Node {
    match n {
        Text { s, kind: "text", bold: false } if s.len() == 1 && all_alpha(s) => Ch(s.chars().next().unwrap(), "up"),
        Ch(op, _) if BIGOPS.contains(*op) => BigOp { op: *op, sub: None, sup: None, body: None, limits: !INTEGRALS.contains(*op) },
        Script { base, sub, sup, pre } => {
            let list = |n: &Opt| n.as_ref().map(|n| bx(tidy(&commas(n, true))));
            let (sub, mut sup) = (list(sub), list(sup));
            match base.as_ref().map(|b| b.simple()) {
                Some(Ch(op, _)) if BIGOPS.contains(*op) && !*pre => BigOp { op: *op, sub, sup, body: None, limits: false },
                // x′ as the base of a script: the prime belongs with it
                Some(Row(i)) if i.len() > 1 && i.last().is_some_and(is_primes) && !*pre => {
                    let from = i.iter().rposition(|n| !is_primes(n)).map_or(0, |n| n + 1);
                    let mut marks = i[from..].to_vec();
                    marks.extend(sup.take().map_or(vec![], |n| n.into_items()));
                    Script { base: Some(bx(tidy(&Row(i[..from].to_vec())))), sub, sup: some(Row(marks)), pre: false }
                }
                _ => Script { base: base.as_ref().map(|n| bx(tidy(n))), sub, sup, pre: *pre },
            }
        }
        Fence { left, right, body } => {
            let mut body = commas(body, true).into_items();
            if let [Text { s, kind: kind @ "func", .. }, Space(_), _, ..] = &mut body[..] { if s == "mod" { (*s, *kind) = ("mod ".into(), "text"); body.remove(1); } }
            Fence { left: *left, right: *right, body: bx(tidy(&Row(body))) }
        }
        BigOp { op, sub, sup, body, limits } => {
            let list = |n: &Opt| n.as_ref().map(|n| match n.simple() { // lines of conditions written as a table of one column
                Matrix { rows, grid: None, .. } if rows.iter().all(|r| r.len() == 1) => bx(Stack { rows: rows.iter().map(|r| tidy(&r[0])).collect(), align: "c" }),
                n => bx(tidy(n)),
            });
            BigOp { op: *op, sub: list(sub), sup: list(sup), body: body.as_ref().map(|n| bx(tidy(n))), limits: *limits }
        }
        Row(_) => {
            let mut out: Vec<Node> = vec![];
            for n in words(commas(n, false).into_items()) {
                // x, then a prime that carries the scripts
                let n = match n {
                    Script { base: Some(b), sub, sup, pre: false } if is_primes(&b) && !matches!(out.last(), None | Some(Space(_))) => {
                        let mut marks = b.into_items();
                        marks.extend(sup.map_or(vec![], |n| n.into_items()));
                        attach(&mut out, sub, some(Row(marks)));
                        continue;
                    }
                    n => n,
                };
                if is_primes(&n) && !matches!(n, Row(_)) && !matches!(out.last(), None | Some(Space(_))) && !out.last().is_some_and(|n| n.as_ch().is_some_and(|c| !is_alpha(c) && !")]}|".contains(c))) { attach(&mut out, None, some(Row(vec![n]))) } else { out.push(n) }
            }
            Row(out).map(&mut tidy)
        }
        UnderOver { base, under, over: Some(o) } if matches!(o.simple(), Ch('ˇ' | '˘' | '´' | '`' | '˚' | '˙' | '¨' | 'ˆ' | '˜', _)) => {
            let kind = match o.simple().as_ch() { Some('ˇ') => "check", Some('˘') => "breve", Some('´') => "acute", Some('`') => "grave", Some('˚') => "ring", Some('˙') => "dot", Some('¨') => "ddot", Some('ˆ') => "hat", _ => "tilde" };
            let marked = Accent { base: bx(tidy(base)), kind, under: false };
            if under.is_some() { UnderOver { base: bx(marked), under: under.as_ref().map(|n| bx(tidy(n))), over: None } } else { marked }
        }
        UnderOver { base, under, over } => {
            let list = |n: &Opt| n.as_ref().map(|n| bx(tidy(n)));
            let base = Row(words(tidy(base).into_items())).into_simple();
            let (under, over) = (list(under), list(over));
            let sign = |n: &Opt| n.as_ref().and_then(|n| n.simple().as_ch());
            match (base, sign(&under), sign(&over)) {
                (BigOp { op, sub: None, sup: None, body: None, .. }, ..) => BigOp { op, sub: under, sup: over, body: None, limits: true },
                (Brace { body, note: None, top, square }, ..) if (if top { &under } else { &over }).is_none() => Brace { body, note: if top { over } else { under }, top, square },
                (base, Some(c @ ('⏟' | '⎵')), None) if over.is_none() => Brace { body: bx(base.into_row()), note: None, top: false, square: c == '⎵' },
                (base, None, Some(c @ ('⏞' | '⎴'))) if under.is_none() => Brace { body: bx(base.into_row()), note: None, top: true, square: c == '⎴' },
                (Text { s, kind: "text", bold: false }, ..) if under.is_some() && s.chars().all(|c| c.is_ascii_alphabetic() || c == ' ') => UnderOver { base: bx(text(s.trim(), "func")), under, over },
                (base, ..) => UnderOver { base: bx(base), under, over },
            }
        }
        n => n.map(&mut tidy),
    }
}

/// lim, a small space, sup -> lim sup: the names that LaTeX sets as one.
fn words(mut items: Vec<Node>) -> Vec<Node> {
    let mut i = 0;
    while i + 2 < items.len() {
        let name = match (&items[i], &items[i + 1], &items[i + 2]) {
            (Text { s: a, kind: "func" | "text", bold: false }, Space(1..=5), Text { s: b, kind: "func", bold: false })
                if matches!((a.as_str(), b.as_str()), ("lim", "sup" | "inf") | ("arg", "max" | "min") | ("inj" | "proj", "lim") | ("ess", "sup" | "inf")) => Some(format!("{a} {b}")),
            _ => None,
        };
        if let Some(name) = name { items.splice(i..i + 3, [text(name, "func")]); }
        i += 1;
    }
    items
}
/// Two centred lines in round brackets.
fn binomials(n: &Node) -> Node {
    if let Fence { left: Some('('), right: Some(')'), body } = n {
        if let Stack { rows, align: "c" } = body.simple() {
            if let [a, b] = &rows[..] { return Frac { num: bx(binomials(a)), den: bx(binomials(b)), kind: "binom" }; }
        }
    }
    n.map(&mut binomials)
}
fn commas(n: &Node, listed: bool) -> Node {
    let Row(items) = n else { return n.clone() };
    let mut out = vec![];
    for (i, k) in items.iter().enumerate() {
        let Text { s, kind: "num", .. } = k else { out.push(k.clone()); continue };
        let groups: Vec<&str> = s.split('.').next().unwrap_or("").split(',').collect();
        let thousands = groups.len() > 1 && groups[0].len() <= 3 && groups[1..].iter().all(|g| g.len() == 3);
        let side = |n: Option<&Node>| n.map_or(listed, |n| n.as_ch().is_some_and(|c| OPENERS.contains(c) || CLOSERS.contains(c) || c == ','));
        let single = groups.len() == 2 && !side(i.checked_sub(1).map(|i| &items[i])) && !side(items.get(i + 1));
        if !s.contains(',') || thousands || single { out.push(k.clone()); continue; }
        for (j, part) in s.split(',').enumerate() {
            if j > 0 { out.push(ch(',')) }
            if !part.is_empty() { out.push(text(part, "num")) }
        }
    }
    Row(out)
}

/// Some old writers put numbers in the text style.
fn numbers(n: &Node) -> Node {
    if let Text { s, kind: "text", bold: false } = n { if s.bytes().all(|b| b.is_ascii_digit()) { return text(s, "num"); } }
    n.map(&mut numbers)
}

fn native(d: &[u8]) -> Res<Vec<u8>> {
    let Some(s) = cfb::read_stream(d, STREAM)? else { return err("err.noequation", "no equation data in this object") };
    if s.len() < 29 { return damaged(); }
    let (start, size) = (u16_at(&s, 0).unwrap() as usize, u32_at(&s, 8).unwrap() as usize);
    let end = start.checked_add(size).filter(|e| size > 0 && *e <= s.len()).unwrap_or(s.len());
    s.get(start..end).map_or_else(damaged, |x| Ok(x.to_vec()))
}

const COMMENT: &[u8] = b"AppsMFCC";
const SIGNATURE: &[u8] = b"Design Science, Inc.\0";

/// MTEF bytes inside an OLE object (.bin) or a MathType picture (.wmf).
pub fn extract(d: &[u8]) -> Res<Vec<u8>> {
    if d.starts_with(&cfb::MAGIC) { return native(d); }
    let (mut out, mut total, mut i) = (vec![], None, 0usize);
    while total.is_none_or(|t| out.len() < t) {
        let Some(at) = d[i..].windows(COMMENT.len()).position(|w| w == COMMENT) else { break };
        let head = i + at + COMMENT.len() + 2;
        let (Some(t), Some(size)) = (u32_at(d, head), u32_at(d, head + 4)) else { return damaged() };
        let Some(start) = d[head + 8..].iter().position(|b| *b == 0).map(|n| head + 9 + n) else { return damaged() };
        let Some(part) = start.checked_add(size as usize).and_then(|end| d.get(start..end)) else { return damaged() };
        out.extend_from_slice(part);
        total = Some(t as usize);
        i = start + size as usize;
    }
    if out.is_empty() { return err("err.noequation", "no MathType equation in this file"); }
    out.truncate(total.unwrap_or(0));
    Ok(out)
}
pub fn read_file(d: &[u8]) -> Res<Node> { parse_mtef(&extract(d)?) }

// ------------------------------------------------------------- writer

const SIZE_VALUES: &str = "4:58 4:42 4:150 4:100 4:75 4:150 2:1";
// As MathType writes them itself (percent of the full size), line spacing to fence gap; the 13th is the fraction bar.
const SPACINGS: &str = "4:150 4:150 4:100 4:45 4:25 4:8 4:25 4:100 4:100 4:35 4:100 4:8 4:5 4:2.5 4:8 4:8 4:100 4:100 4:0 4:8 4:17 4:8 \
4:100 4:12.5 4:45 4:5 4:5 4:5 4:5 4:10";
const STYLES: [u8; 23] = [1, 0, 1, 0, 1, 2, 2, 2, 2, 0, 2, 0, 1, 1, 1, 0, 3, 0, 1, 0, 4, 0, 0];

fn dimensions(values: &str) -> Vec<u8> {
    let (mut nib, mut count) = (vec![], 0);
    for v in values.split_ascii_whitespace() {
        nib.extend(v.chars().filter(|c| *c != ':').filter_map(|c| index("0123456789.", c)).map(|i| i as u8));
        nib.push(15);
        count += 1;
    }
    if nib.len() % 2 != 0 { nib.push(0) }
    std::iter::once(count).chain(nib.chunks(2).map(|n| n[0] << 4 | n[1])).collect()
}

fn preamble(inline: bool, size: f64) -> Vec<u8> {
    let mut o = b"\x05\x01\x00\x04\x00DSMT4\0".to_vec();
    o.push(inline as u8);
    o.extend(b"\x13WinAllBasicCodePages\0\x11\x05Times New Roman\0\x11\x03Symbol\0\x11\x05Courier New\0\x11\x04MT Extra\0\x12\x00");
    o.extend(dimensions(&format!("2:{size} {SIZE_VALUES}")));
    o.extend(dimensions(SPACINGS));
    o.push(12);
    o.extend(STYLES);
    o
}

/// A slot that still has to be filled in: MathType shows its own box there.
fn open(n: &Node) -> Node { if n.items() == [ch('□')] { empty() } else { n.clone() } }

/// operands: how many operators we are in
struct Writer { points: f64, out: Vec<u8>, level: u8, bold_italic: bool, colours: Vec<String>, colour: String, operands: usize }

fn left_code(c: char) -> u16 { match c { '|' => 0xEC07, '‖' => 0xEC09, '⌊' => 0xF8F0, '⌈' => 0xF8EE, '⟨' => 0x2329, '⟦' => 0x301A, c => c as u16 } }
fn right_code(c: char) -> u16 { match c { '|' => 0xEC08, '‖' => 0xEC0A, '⌋' => 0xF8FB, '⌉' => 0xF8F9, '⟩' => 0x232A, '⟧' => 0x301B, c => c as u16 } }

impl Writer {
    fn put(&mut self, b: &[u8]) { self.out.extend_from_slice(b) }

    fn raw(&mut self, face: i8, code: u16, pos: Option<u8>, embells: &[u8], start: bool) {
        let [lo, hi] = code.to_le_bytes();
        self.put(&[2, (pos.is_some() as u8) << 2 | !embells.is_empty() as u8 | (start as u8) << 1, (face as i16 + 128) as u8, lo, hi]);
        if let Some(p) = pos { self.put(&[p]) }
        if !embells.is_empty() {
            for e in embells { self.put(&[6, 0, *e]) }
            self.put(&[0]);
        }
    }
    fn sign(&mut self, code: u16) { self.raw(22, code, None, &[], false) }

    fn ch(&mut self, c: char, style: &str, embells: &[u8]) {
        let c = if c == '-' { '−' } else { c };
        let n = c as u32;
        let code = match c {
            '⟨' => 0x2329,
            '⟩' => 0x232A,
            _ if n <= 0xFFFF => n as u16,
            _ => alpha_private(c).map_or(if (0x1D7D8..=0x1D7E1).contains(&n) { (0xF0C0 + n - 0x1D7D8) as u16 } else { 0xFFFD }, |p| p as u16),
        };
        let (face, pos) = if style == "bi" {
            if !std::mem::replace(&mut self.bold_italic, true) { self.put(&[8, 1, 3]) }
            (-1, None)
        } else if style == "b" { (7, None) }
        else if c.is_ascii_digit() { (8, None) }
        else if style == "up" && c.is_ascii_alphabetic() { (1, None) }
        else if GREEK_LC.contains(c) { (4, symbol_position(c)) }
        else if GREEK_UC.contains(c) { (5, symbol_position(c)) }
        else if is_alpha(c) && n < 0x250 { (3, None) }
        else if ".,;:!?'()[]{}/%&@#$\"".contains(c) { (2, None) }
        else if let Some(p) = look(&MTEXTRA, c) { (11, Some(p)) }
        else { (6, symbol_position(c)) };
        self.raw(face, code, pos, embells, false);
    }

    fn text(&mut self, s: &str, kind: &str, bold: bool) {
        for (i, c) in s.chars().enumerate() {
            let face = match kind { "func" => 2, "num" => if c.is_ascii_digit() { 8 } else { 2 }, _ => if bold { 7 } else { 1 } };
            self.raw(face, u16::try_from(c as u32).unwrap_or(0xFFFD), None, &[], kind == "func" && i == 0);
        }
    }

    // -- structure
    fn line(&mut self, content: Option<&Node>) -> Res<()> {
        let Some(n) = content else { self.put(&[1, 1]); return Ok(()) };
        self.put(&[1, 0]);
        if let Stack { rows, align } = n.simple() { self.stack(rows, align)? } else { self.row(n.items())? }
        self.put(&[0]);
        Ok(())
    }
    /// Slots written one script size smaller.
    fn small(&mut self, contents: &[Option<&Node>]) -> Res<()> {
        let old = self.level;
        self.level = (old + 1).min(2);
        self.restore();
        for c in contents { self.line(*c)? }
        self.level = old;
        Ok(())
    }
    fn restore(&mut self) { self.put(&[10 + self.level]) }
    fn close(&mut self) { self.put(&[0]); self.restore() }
    fn template(&mut self, selector: u8, v: u8) { self.put(&[3, 0, selector, v, 0]) }

    fn row(&mut self, items: &[Node]) -> Res<()> {
        let mut i = 0;
        while i < items.len() {
            let n = &items[i];
            i += 1;
            if let BigOp { op, sub, sup, body: None, limits } = n {
                // MathType keeps the summand inside the operator template.
                let len = items[i..].iter().position(|x| x.as_ch().is_some_and(|c| is_relation(c) || ",;)]}".contains(c))).unwrap_or(items.len() - i);
                let len = if self.operands < MAX_OPERANDS { len } else { 0 };
                self.operands += 1;
                self.bigop(*op, sub, sup, &Row(items[i..i + len].to_vec()), *limits)?;
                self.operands -= 1;
                i += len;
            } else { self.node(n)? }
        }
        Ok(())
    }

    fn node(&mut self, n: &Node) -> Res<()> {
        match n {
            Row(i) => self.row(i)?,
            Ch(c, style) => self.ch(*c, style, &[]),
            Text { s, kind, bold } => self.text(s, kind, *bold),
            Space(w) => {
                for _ in 0..(w / 18).clamp(0, 100) { self.raw(24, 0xEF05, None, &[], false) }
                let mut rest = w.max(&0) % 18;
                for (n, code) in [(5, 0xEF04), (4, 0xEF03), (3, 0xEF02), (1, 0xEF08)] { while rest >= n { self.raw(24, code, None, &[], false); rest -= n } }
            }
            Script { base, sub, sup, pre } => self.script(base.as_deref().unwrap_or(&empty()), sub, sup, *pre)?,
            Frac { num, den, kind: "binom" } => {
                let stack = Stack { rows: vec![Row(num.items().to_vec()), Row(den.items().to_vec())], align: "c" };
                self.fence(Some('('), Some(')'), &stack)?;
            }
            Frac { num, den, kind } => {
                self.template(11, match *kind { "small" => 1, "slash" => 2, _ => 0 });
                let (num, den) = (Some(open(num)), Some(open(den)));
                if *kind == "small" { self.small(&[num.as_ref(), den.as_ref()])? } else { self.line(num.as_ref())?; self.line(den.as_ref())? }
                self.close();
            }
            Root { body, index } => {
                self.template(10, index.is_some() as u8);
                self.line(Some(&open(body)))?;
                self.small(&[index.as_deref()])?;
                self.close();
            }
            Fence { left, right, body } => self.fence(*left, *right, body)?,
            Mid(c) => self.ch(*c, "", &[]),
            BigOp { op, sub, sup, body, limits } => self.bigop(*op, sub, sup, body.as_deref().unwrap_or(&empty()), *limits)?,
            UnderOver { base, under, over } => self.underover(base, under.as_deref(), over.as_deref())?,
            Accent { base, kind, under } => self.accent(n, base, kind, *under)?,
            Brace { body, note, top, square } => {
                self.template(if *square { 25 } else { 24 }, *top as u8);
                self.line(Some(body))?;
                self.small(&[note.as_deref()])?;
                self.restore();
                self.sign(match (square, top) { (true, true) => 0xEC0D, (true, _) => 0xEC0C, (_, true) => 0xFE37, _ => 0xFE38 });
                self.close();
            }
            Stack { rows, align } => self.stack(rows, align)?,
            Matrix { rows, align, grid } => {
                let cols = rows.iter().map(Vec::len).max().unwrap_or(0);
                let (Ok(r), Ok(c)) = (u8::try_from(rows.len()), u8::try_from(cols)) else { return err("err.toolarge", "the equation is too large") };
                self.put(&[5, 0, 1, match *align { "l" => 1, "r" => 3, _ => 2 }, 1, r, c]);
                for (n, lines) in [(rows.len(), grid.as_ref().map(|g| &g.h)), (cols, grid.as_ref().map(|g| &g.v))] {
                    let mut bits = vec![0u8; (2 * (n + 1)).div_ceil(8)];
                    for (i, k) in lines.into_iter().flatten().enumerate().take(n + 1) { if *k > 0 { bits[i / 4] |= 1 << (2 * (i % 4)) } }
                    self.put(&bits);
                }
                for r in rows { for i in 0..cols { self.line(Some(r.get(i).unwrap_or(&empty())))? } }
                self.put(&[0]);
            }
            Strike { body, kind } => self.wrap(36, match *kind { "h" => 1, "up" => 2, "down" => 4, _ => 6 }, body)?,
            Boxed(body) => self.wrap(37, 0x1E, body)?,
            LongDiv { body, quotient } => {
                self.template(26, quotient.is_some() as u8);
                self.line(Some(body))?;
                self.line(quotient.as_deref())?;
                self.put(&[0]);
            }
            Size { body, factor } => {
                let outer = self.points;
                self.points *= factor;
                let size = (self.points * [100.0, 58.0, 42.0][self.level as usize] / 100.0 * 32.0 + 0.5).floor().clamp(1.0, 65535.0) as u16;
                self.put(&[9, 101, size as u8, (size >> 8) as u8]);
                self.row(body.items())?;
                self.points = outer;
                self.restore();
            }
            Color { body, colour } => {
                for c in ["000000", colour] {
                    if self.colours.iter().any(|x| x == c) { continue; }
                    self.colours.push(c.into());
                    self.put(&[16, 0]);
                    for i in [0, 2, 4] {
                        let v = u8::from_str_radix(&c[i..i + 2], 16).unwrap_or(0) as f64;
                        self.put(&((v * 1000.0 / 255.0).round_ties_even() as u16).to_le_bytes());
                    }
                }
                let before = std::mem::replace(&mut self.colour, colour.clone());
                self.set_colour();
                self.row(body.items())?;
                self.colour = before;
                self.set_colour();
            }
        }
        Ok(())
    }
    fn set_colour(&mut self) {
        let i = 1 + self.colours.iter().position(|c| *c == self.colour).unwrap_or(0);
        if i < 255 { self.put(&[15, i as u8]) } else { self.put(&[15, 255, i as u8, (i >> 8) as u8]) }
    }
    fn wrap(&mut self, selector: u8, v: u8, body: &Node) -> Res<()> {
        self.template(selector, v);
        self.line(Some(body))?;
        self.put(&[0]);
        Ok(())
    }

    fn script(&mut self, base: &Node, sub: &Opt, sup: &Opt, pre: bool) -> Res<()> {
        let mut sup = sup.as_deref().cloned();
        if !pre {
            let inner = base.simple();
            let items = sup.as_ref().map_or(&[][..], Node::items);
            let primes = items.iter().take_while(|n| is_primes(n)).count();
            let count: usize = items[..primes].iter().filter_map(Node::as_ch).filter_map(|c| index(PRIMES, c)).map(|i| i + 1).sum();
            match embellishments(inner) {
                Some((c, style, mut codes)) if (1..=3).contains(&count) => {
                    codes.push([5, 6, 18][count - 1]);
                    self.ch(c, style, &codes);
                    sup = if items.len() > primes { Some(Row(items[primes..].to_vec())) } else { None };
                    if sub.is_none() && sup.is_none() { return Ok(()); }
                }
                _ => self.node(inner)?,
            }
        }
        self.template(match (sub, &sup) { (Some(_), Some(_)) => 29, (None, Some(_)) => 28, _ => 27 }, pre as u8);
        self.small(&[sub.as_deref(), sup.as_ref()])?;
        self.close();
        if pre { self.node(base)? }
        Ok(())
    }

    fn accent(&mut self, n: &Node, base: &Node, kind: &str, under: bool) -> Res<()> {
        if let Some((c, style, codes)) = embellishments(n) { self.ch(c, style, &codes); return Ok(()); }
        let char = match kind {
            "bar" | "dbar" => { self.template(if under { 12 } else { 13 }, (kind == "dbar") as u8); None }
            "vec" | "lvec" | "lrvec" | "harpoon" | "lharpoon" => {
                let (v, c) = match kind { "vec" => (2, 0x20D7), "lvec" => (1, 0x20D6), "lrvec" => (3, 0x20E1), "harpoon" => (10, 0x20D1), _ => (9, 0x20D0) };
                self.template(31, v | (under as u8) << 2);
                Some(c)
            }
            "tilde" | "hat" | "arc" | "joint" if !under => {
                let (sel, c) = match kind { "tilde" => (32, 0x303), "hat" => (33, 0x302), "arc" => (34, 0x2322), _ => (35, 0xEE0D) };
                self.template(sel, 0);
                Some(c)
            }
            _ => { // no such template: put the mark in a limit slot
                let mark = Row(vec![ch(if kind == "ddddot" { '\u{20dc}' } else { look(&MARKS, kind).and_then(|m| m.chars().next()).unwrap_or('˙') })]);
                return self.underover(base, Some(&mark).filter(|_| under), Some(&mark).filter(|_| !under));
            }
        };
        self.line(Some(base))?;
        if let Some(c) = char { self.sign(c) }
        self.put(&[0]);
        Ok(())
    }

    fn fence(&mut self, l: Option<char>, r: Option<char>, body: &Node) -> Res<()> {
        let items = body.items();
        let mids: Vec<usize> = (0..items.len()).filter(|i| matches!(items[*i], Mid('|'))).collect();
        if mids.len() == 1 && (l, r) == (Some('⟨'), Some('⟩')) {
            self.template(30, 3);
            self.line(Some(&Row(items[..mids[0]].to_vec())))?;
            self.line(Some(&Row(items[mids[0] + 1..].to_vec())))?;
            for c in [0x2329, 0xEC07, 0x232A] { self.sign(c) }
            self.put(&[0]);
            return Ok(());
        }
        let body = Row(items.iter().map(|x| if let Mid(c) = x { ch(*c) } else { x.clone() }).collect());
        for (sel, pair) in FENCES.iter().enumerate() {
            if (l.is_some() || r.is_some()) && l.is_none_or(|l| at(pair, 0) == Some(l)) && r.is_none_or(|r| at(pair, 1) == Some(r)) {
                self.template(sel as u8, l.is_some() as u8 | (r.is_some() as u8) << 1);
                return self.fence_body(&body, l, r);
            }
        }
        match (l, r) {
            (None, None) => self.row(body.items())?,
            (Some(a), Some(b)) if "()[]".contains(a) && "()[]".contains(b) => {
                self.template(9, (index("()[]", a).unwrap() | index("()[]", b).unwrap() << 4) as u8);
                self.fence_body(&body, l, r)?;
            }
            (Some('⟨'), Some('|')) | (Some('|'), Some('⟩')) => {
                let bra = l == Some('⟨');
                self.template(30, if bra { 1 } else { 2 });
                self.line(Some(&body).filter(|_| bra))?;
                self.line(Some(&body).filter(|_| !bra))?;
                self.sign(left_code(l.unwrap()));
                self.sign(if bra { 0xEC07 } else { 0x232A });
                self.put(&[0]);
            }
            (Some(_), Some(_)) => { // mixed pair: nest two one-sided fences
                self.fence(l, None, &Row(vec![Fence { left: None, right: r, body: bx(body) }]))?;
            }
            _ => { // a lone bracket facing the other way
                if let Some(c) = l { self.ch(c, "", &[]) }
                self.row(body.items())?;
                if let Some(c) = r { self.ch(c, "", &[]) }
            }
        }
        Ok(())
    }
    fn fence_body(&mut self, body: &Node, l: Option<char>, r: Option<char>) -> Res<()> {
        self.line(Some(body))?;
        if let Some(c) = l { self.sign(left_code(c)) }
        if let Some(c) = r { self.sign(right_code(c)) }
        self.put(&[0]);
        Ok(())
    }

    fn bigop(&mut self, op: char, sub: &Opt, sup: &Opt, body: &Node, limits: bool) -> Res<()> {
        let mut v = (sub.is_some() as u8) << 4 | (sup.is_some() as u8) << 5 | (limits as u8) << 6;
        let mut chars: Vec<(i8, u16, u8)> = vec![];
        let mut custom = false;
        let sel = match op {
            '∫' | '∬' | '∭' | '∮' | '∯' | '∰' | '∲' | '∳' => {
                let count = match op { '∬' | '∯' => 2u8, '∭' | '∰' => 3, _ => 1 };
                v |= count;
                match op {
                    '∮' | '∯' | '∰' => { v |= 4; chars.push((11, 0xEE10 + count as u16, 208 + count)) }
                    '∲' => { v |= 8; chars.push((11, 0xEE01, 106)) }
                    '∳' => { v |= 12; chars.push((11, 0xEE00, 105)) }
                    _ => {}
                }
                chars.extend(vec![(6, 0x222B, 242); count as usize]);
                15
            }
            '∑' | '∏' => { chars.push((6, op as u16, symbol_position(op).unwrap_or(0))); if op == '∑' { 16 } else { 17 } }
            '∐' | '⋃' | '⋂' | '∪' | '∩' => {
                let c = match op { '⋃' => '∪', '⋂' => '∩', c => c };
                chars.push((11, c as u16, look(&MTEXTRA, c).unwrap_or(0)));
                match c { '∐' => 18, '∪' => 19, _ => 20 }
            }
            _ => { custom = true; if limits { 22 } else { 21 } }
        };
        self.template(sel, v);
        self.line(Some(body))?;
        self.small(&[sub.as_deref(), sup.as_deref()])?;
        self.put(&[if self.level == 0 { 13 } else { 14 }]);
        if custom { self.line(Some(&Row(vec![ch(op)])))? }
        for (face, code, pos) in chars { self.raw(face, code, Some(pos), &[], false) }
        self.close();
        Ok(())
    }

    fn underover(&mut self, base: &Node, under: Option<&Node>, over: Option<&Node>) -> Res<()> {
        let arrow: Option<(u8, &[u16])> = base.simple().as_ch().and_then(|c| Some(match c {
            '⟵' | '←' => (0x10, &[0x2190][..]), '⟶' | '→' => (0x20, &[0x2192][..]), '⟷' | '↔' => (0x30, &[0x2194][..]),
            '⇄' => (1, &[0x2192, 0x2190][..]), '⇌' => (2, &[0x21C0, 0x21BD][..]), _ => return None,
        }));
        if let Some((v, signs)) = arrow {
            self.template(14, v | (over.is_some() as u8) << 2 | (under.is_some() as u8) << 3);
            self.small(&[over, under])?;
            self.restore();
            for c in signs { self.sign(*c) }
        } else {
            self.template(23, (under.is_some() as u8) << 4 | (over.is_some() as u8) << 5);
            self.line(Some(base))?;
            self.small(&[under, over])?;
        }
        self.close();
        Ok(())
    }

    fn stack(&mut self, rows: &[Node], align: &str) -> Res<()> {
        self.put(&[4, 0, match align { "c" => 2, "r" => 3, "=" => 4, _ => 1 }, 1]);
        for r in rows { self.line(Some(r))? }
        self.put(&[0]);
        Ok(())
    }
}

/// (character, style, codes) when n can be written as one embellished character.
fn embellishments(mut n: &Node) -> Option<(char, &'static str, Vec<u8>)> {
    let mut codes = vec![];
    while let Accent { base, kind, under } = n {
        let (over, below) = look(&ACCENTS, *kind)?;
        codes.insert(0, Some(if *under { below } else { over }).filter(|c| *c != 0)?);
        n = base.simple();
    }
    if let Ch(c, style) = n { Some((*c, style, codes)) } else { None }
}

/// Equation tree -> MTEF 5 bytes.  size: points of full-size letters.
pub fn write_mtef(tree: &Node, inline: bool, size: f64) -> Res<Vec<u8>> {
    let tree = &lower(tree);
    let size = if size > 0.0 { size.min(999.0) } else { 12.0 };
    let mut w = Writer { points: size, out: vec![10], level: 0, bold_italic: false, colours: vec![], colour: "000000".into(), operands: 0 };
    if let Stack { rows, align } = tree.simple() { w.stack(rows, align)? } else { w.line(Some(tree))? }
    w.put(&[0]);
    let mut o = preamble(inline, size);
    o.extend(w.out);
    Ok(o)
}

/// Equation tree -> MathType OLE object (compound file).
pub fn write_ole(tree: &Node, inline: bool, size: f64) -> Res<Vec<u8>> {
    let mtef = write_mtef(tree, inline, size)?;
    let mut native = vec![28, 0, 0, 0, 2, 0, 0, 0];
    native.extend((mtef.len() as u32).to_le_bytes());
    native.extend([0; 16]);
    native.extend(mtef);
    let mut comp = vec![1, 0, 0xFE, 0xFF, 3, 10, 0, 0, 255, 255, 255, 255];
    comp.extend(CLSID);
    for s in ["MathType Equation", "MathType EF", "Equation.DSMT4"] {
        comp.extend((s.len() as u32 + 1).to_le_bytes());
        comp.extend(s.bytes().chain([0]));
    }
    comp.extend(0x71B2_39F4u32.to_le_bytes());
    comp.extend([0; 12]);
    let mut ole = vec![1, 0, 0, 2];
    ole.extend([0; 16]);
    cfb::build(vec![("\x01Ole", ole), ("\x01CompObj", comp), ("\x03ObjInfo", vec![0, 0, 3, 0, 1, 0]), (STREAM, native)], &CLSID)
}

/// Comment payloads (META_ESCAPE, MFCOMMENT) that keep the equation in a WMF picture, as MathType stores it.
pub fn wmf_comments(tree: &Node, size: f64) -> Res<Vec<Vec<u8>>> {
    let mtef = write_mtef(tree, true, size)?;
    Ok(mtef.chunks(30000).map(|part| {
        let mut o = COMMENT.to_vec();
        o.extend([1, 0]);
        o.extend((mtef.len() as u32).to_le_bytes());
        o.extend((part.len() as u32).to_le_bytes());
        o.extend(SIGNATURE);
        o.extend(part);
        o
    }).collect())
}
