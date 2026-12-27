//! Equation tree shared by every reader and writer, and its JSON form.
//!
//! The JSON is that of the add-ins' JavaScript: `{"t":"Row","items":[...]}`, `{"t":"Ch","c":"x","style":""}` ...

use crate::json::J;

#[derive(Clone, Debug, PartialEq)]
pub enum Node {
    Row(Vec<Node>),
    /// style: "" automatic, "up" upright, "b" bold upright, "bi" bold italic, "it" italic
    Ch(char, &'static str),
    /// kind: "text", "func" (sin, lim ...) or "num"
    Text { s: String, kind: &'static str, bold: bool },
    /// 1/18 em
    Space(i32),
    /// base is None only inside the MTEF reader; pre: the scripts stand left of the base
    Script { base: Opt, sub: Opt, sup: Opt, pre: bool },
    /// kind: "" normal, "small", "big" (full size inside something smaller), "slash", "binom" (no bar)
    Frac { num: Box<Node>, den: Box<Node>, kind: &'static str },
    Root { body: Box<Node>, index: Opt },
    Fence { left: Option<char>, right: Option<char>, body: Box<Node> },
    /// A growing bar (or other bracket) inside a Fence
    Mid(char),
    /// limits: above and below the operator
    BigOp { op: char, sub: Opt, sup: Opt, body: Opt, limits: bool },
    UnderOver { base: Box<Node>, under: Opt, over: Opt },
    Accent { base: Box<Node>, kind: &'static str, under: bool },
    Brace { body: Box<Node>, note: Opt, top: bool, square: bool },
    /// align: "l" "c" "r", or "=" (at the relations)
    Stack { rows: Vec<Node>, align: &'static str },
    /// grid: what align cannot say
    Matrix { rows: Vec<Vec<Node>>, align: &'static str, grid: Option<Box<Grid>> },
    /// kind: "h" "up" "down" "x"
    Strike { body: Box<Node>, kind: &'static str },
    Boxed(Box<Node>),
    /// RRGGBB
    Color { body: Box<Node>, colour: String },
    LongDiv { body: Box<Node>, quotient: Opt },
    /// factor: size of the letters compared with what they would have here
    Size { body: Box<Node>, factor: f64 },
}
pub type Opt = Option<Box<Node>>;
/// kind: "" array, "small" (smallmatrix), "aligned" (pairs of columns that meet at a relation).
/// cols: l, c or r per column; v and h: number of lines before each column and row, and after the last.
#[derive(Clone, Debug, PartialEq, Default)]
pub struct Grid { pub kind: &'static str, pub cols: Vec<char>, pub v: Vec<u8>, pub h: Vec<u8> }
impl Grid {
    pub fn lined(&self) -> bool { self.v.iter().chain(&self.h).any(|n| *n > 0) }
}
use Node::*;

pub const SIZES: [(&str, f64); 8] = [("tiny", 0.5), ("scriptsize", 0.7), ("small", 0.85), ("large", 1.2),
    ("Large", 1.44), ("LARGE", 1.73), ("huge", 2.07), ("Huge", 2.49)];

/// The nearest of those sizes, or None for (nearly) normal.
pub fn nearest_size(ratio: f64) -> Option<f64> {
    let mut best = 1.0f64;
    for (_, s) in SIZES {
        if (s / ratio).ln().abs() < (best / ratio).ln().abs() { best = s; }
    }
    if best == 1.0 { None } else { Some(best) }
}

/// An error the add-ins translate: `key` as in the Word add-in, `message` as in the LibreOffice add-in.
#[derive(Clone, Debug, PartialEq)]
pub struct EqError { pub key: &'static str, pub message: &'static str, pub arg: Option<String>, pub position: Option<usize> }
pub type Res<T> = Result<T, EqError>;

pub fn err<T>(key: &'static str, message: &'static str) -> Res<T> { Err(EqError { key, message, arg: None, position: None }) }
pub fn err_arg<T>(key: &'static str, message: &'static str, arg: impl Into<String>) -> Res<T> {
    Err(EqError { key, message, arg: Some(arg.into()), position: None })
}

pub fn bx(n: Node) -> Box<Node> { Box::new(n) }
pub fn some(n: Node) -> Opt { Some(Box::new(n)) }
pub fn ch(c: char) -> Node { Ch(c, "") }
pub fn text(s: impl Into<String>, kind: &'static str) -> Node { Text { s: s.into(), kind, bold: false } }
pub fn empty() -> Node { Row(vec![]) }
pub fn script(base: Node, sub: Opt, sup: Opt, pre: bool) -> Node { Script { base: some(base), sub, sup, pre } }

impl Node {
    /// The node inside Rows that hold exactly one item.
    pub fn simple(&self) -> &Node {
        let mut n = self;
        while let Row(i) = n { if i.len() == 1 { n = &i[0] } else { break } }
        n
    }
    pub fn into_simple(mut self) -> Node {
        loop {
            match self {
                Row(mut i) if i.len() == 1 => self = i.pop().unwrap(),
                n => return n,
            }
        }
    }
    /// The items of a Row; anything else counts as a Row of one.
    pub fn items(&self) -> &[Node] { if let Row(i) = self { i } else { std::slice::from_ref(self) } }
    pub fn into_items(self) -> Vec<Node> { if let Row(i) = self { i } else { vec![self] } }
    pub fn into_row(self) -> Node { Row(self.into_items()) }
    pub fn is_empty(&self) -> bool { self.items().is_empty() }
    pub fn as_ch(&self) -> Option<char> { if let Ch(c, _) = self { Some(*c) } else { None } }
    pub fn is_func(&self) -> bool { matches!(self, Text { kind: "func", .. }) }

    /// A copy with `f` applied to every direct child.
    pub fn map(&self, f: &mut dyn FnMut(&Node) -> Node) -> Node {
        let mut b = |n: &Node| bx(f(n));
        macro_rules! o { ($x:expr) => { $x.as_ref().map(|n| b(n)) } }
        match self {
            Row(i) => Row(i.iter().map(|n| *b(n)).collect()),
            Ch(..) | Text { .. } | Space(_) | Mid(_) => self.clone(),
            Script { base, sub, sup, pre } => Script { base: o!(base), sub: o!(sub), sup: o!(sup), pre: *pre },
            Frac { num, den, kind } => Frac { num: b(num), den: b(den), kind },
            Root { body, index } => Root { body: b(body), index: o!(index) },
            Fence { left, right, body } => Fence { left: *left, right: *right, body: b(body) },
            BigOp { op, sub, sup, body, limits } => BigOp { op: *op, sub: o!(sub), sup: o!(sup), body: o!(body), limits: *limits },
            UnderOver { base, under, over } => UnderOver { base: b(base), under: o!(under), over: o!(over) },
            Accent { base, kind, under } => Accent { base: b(base), kind, under: *under },
            Brace { body, note, top, square } => Brace { body: b(body), note: o!(note), top: *top, square: *square },
            Stack { rows, align } => Stack { rows: rows.iter().map(|n| *b(n)).collect(), align },
            Matrix { rows, align, grid } => Matrix { rows: rows.iter().map(|r| r.iter().map(|n| *b(n)).collect()).collect(), align, grid: grid.clone() },
            Strike { body, kind } => Strike { body: b(body), kind },
            Boxed(body) => Boxed(b(body)),
            Color { body, colour } => Color { body: b(body), colour: colour.clone() },
            LongDiv { body, quotient } => LongDiv { body: b(body), quotient: o!(quotient) },
            Size { body, factor } => Size { body: b(body), factor: *factor },
        }
    }
}

/// How many operators in a row may each hold the next one as their operand.
pub const MAX_OPERANDS: usize = 40;
/// Characters and other single signs of one equation; a page of formulas has a few thousand.
pub const MAX_SIGNS: usize = 30_000;
/// Limit on the cells that writers add to short rows of tables.
pub const MAX_PADDING: usize = 20_000;
pub fn padding<T>(rows: &[Vec<T>]) -> usize {
    let n = rows.iter().map(Vec::len).max().unwrap_or(0);
    rows.iter().fold(0, |sum: usize, r| sum.saturating_add(n - r.len()))
}
/// The tree itself, unless it is too large, also with the cells that its tables lack.
pub fn complete(tree: Node) -> Res<Node> {
    fn count(n: &Node, signs: &mut usize, cells: &mut usize) {
        match n {
            Row(i) => return i.iter().for_each(|k| count(k, signs, cells)),
            Text { s, .. } => *signs += s.chars().count(),
            Matrix { rows, .. } => *cells = cells.saturating_add(padding(rows)),
            _ => *signs += 1,
        }
        n.map(&mut |k| { count(k, signs, cells); empty() });
    }
    let (mut signs, mut cells) = (0, 0);
    count(&tree, &mut signs, &mut cells);
    if signs > MAX_SIGNS || cells > MAX_PADDING { return err("err.toolarge", "the equation is too large"); }
    Ok(tree)
}

/// The same equation for formats without some of LaTeX's distinctions: a bar is a bar, no negative spaces, and
/// aligned columns stand in pairs.
pub fn lower(n: &Node) -> Node {
    match n {
        Row(i) => Row(i.iter().filter(|n| !matches!(n, Space(w) if *w <= 0)).map(lower).collect()),
        Accent { base, kind: "line", under } => Accent { base: bx(lower(base)), kind: "bar", under: *under },
        Frac { num, den, kind: "big" } => Frac { num: bx(lower(num)), den: bx(lower(den)), kind: "" },
        Matrix { rows, grid: Some(g), .. } if g.kind == "aligned" => {
            let pair = |c: &[Node]| Row(c.iter().flat_map(|n| lower(n).into_items()).collect());
            if g.cols.len() <= 2 { return Stack { rows: rows.iter().map(|r| pair(r)).collect(), align: "=" }; }
            Matrix { rows: rows.iter().map(|r| r.chunks(2).map(pair).collect()).collect(), align: "l", grid: None }
        }
        n => n.map(&mut lower),
    }
}

// ------------------------------------------------------------- JSON

const WORDS: [&str; 46] = ["", "up", "b", "bi", "it", "text", "func", "num", "small", "slash", "binom", "l", "c", "r", "=", "h",
    "down", "x", "dot", "ddot", "dddot", "ddddot", "tilde", "hat", "bar", "vec", "lvec", "lrvec", "harpoon", "lharpoon", "arc",
    "smile", "dbar", "check", "breve", "acute", "grave", "ring", "joint", "bb", "cal", "frak", "line", "big", "aligned", "array"];
/// The constant equal to s, if it is one of the words used in trees.
pub fn word(s: &str) -> Option<&'static str> { WORDS.iter().find(|w| **w == s).copied() }

pub fn to_json(n: &Node) -> J {
    fn o(n: &Opt) -> J { n.as_ref().map_or(J::Null, |n| to_json(n)) }
    fn c(c: &Option<char>) -> J { J::Str(c.map(String::from).unwrap_or_default()) }
    let list = |r: &[Node]| J::Arr(r.iter().map(to_json).collect());
    let (t, fields): (&str, Vec<(&str, J)>) = match n {
        Row(i) => ("Row", vec![("items", list(i))]),
        Ch(c, style) => ("Ch", vec![("c", J::Str(c.to_string())), ("style", J::s(style))]),
        Text { s, kind, bold } => ("Text", vec![("s", J::s(s)), ("kind", J::s(kind)), ("bold", J::Bool(*bold))]),
        Space(w) => ("Space", vec![("width", J::Num(*w as f64))]),
        Script { base, sub, sup, pre } => ("Script", vec![("base", o(base)), ("sub", o(sub)), ("sup", o(sup)), ("pre", J::Bool(*pre))]),
        Frac { num, den, kind } => ("Frac", vec![("num", to_json(num)), ("den", to_json(den)), ("kind", J::s(kind))]),
        Root { body, index } => ("Root", vec![("body", to_json(body)), ("index", o(index))]),
        Fence { left, right, body } => ("Fence", vec![("left", c(left)), ("right", c(right)), ("body", to_json(body))]),
        Mid(c) => ("Mid", vec![("c", J::Str(c.to_string()))]),
        BigOp { op, sub, sup, body, limits } => ("BigOp", vec![("op", J::Str(op.to_string())), ("sub", o(sub)), ("sup", o(sup)), ("body", o(body)), ("limits", J::Bool(*limits))]),
        UnderOver { base, under, over } => ("UnderOver", vec![("base", to_json(base)), ("under", o(under)), ("over", o(over))]),
        Accent { base, kind, under } => ("Accent", vec![("base", to_json(base)), ("kind", J::s(kind)), ("under", J::Bool(*under))]),
        Brace { body, note, top, square } => ("Brace", vec![("body", to_json(body)), ("note", o(note)), ("top", J::Bool(*top)), ("square", J::Bool(*square))]),
        Stack { rows, align } => ("Stack", vec![("rows", list(rows)), ("align", J::s(align))]),
        Matrix { rows, align, grid } => {
            let mut f = vec![("rows", J::Arr(rows.iter().map(|r| list(r)).collect())), ("align", J::s(align))];
            if let Some(g) = grid {
                let lines = |l: &[u8]| J::Arr(l.iter().map(|n| J::Num(*n as f64)).collect());
                f.push(("grid", J::obj(vec![("kind", J::s(g.kind)), ("cols", J::Str(g.cols.iter().collect())), ("v", lines(&g.v)), ("h", lines(&g.h))])));
            }
            ("Matrix", f)
        }
        Strike { body, kind } => ("Strike", vec![("body", to_json(body)), ("kind", J::s(kind))]),
        Boxed(body) => ("Box", vec![("body", to_json(body))]),
        Color { body, colour } => ("Color", vec![("body", to_json(body)), ("colour", J::s(colour))]),
        LongDiv { body, quotient } => ("LongDiv", vec![("body", to_json(body)), ("quotient", o(quotient))]),
        Size { body, factor } => ("Size", vec![("body", to_json(body)), ("factor", J::Num(*factor))]),
    };
    J::Obj(std::iter::once(("t".to_string(), J::s(t))).chain(fields.into_iter().map(|(k, v)| (k.to_string(), v))).collect())
}

fn one_of(s: &str, allowed: &[&'static str]) -> Res<&'static str> {
    allowed.iter().find(|a| **a == s).copied().map_or_else(|| err("err.damaged", "the equation data is damaged"), Ok)
}

pub fn from_json(j: &J) -> Res<Node> {
    let bad = || EqError { key: "err.damaged", message: "the equation data is damaged", arg: None, position: None };
    let st = |k: &str| j.get(k).and_then(J::as_str).unwrap_or("");
    let flag = |k: &str| j.get(k).is_some_and(J::truthy);
    let num = |k: &str| j.get(k).and_then(J::as_f64).unwrap_or(0.0);
    let opt = |k: &str| -> Res<Opt> { match j.get(k) { None | Some(J::Null) => Ok(None), Some(v) => Ok(some(from_json(v)?)) } };
    let req = |k: &str| -> Res<Box<Node>> { Ok(opt(k)?.unwrap_or_else(|| bx(empty()))) };
    let list = |v: Option<&J>| -> Res<Vec<Node>> {
        match v { Some(J::Arr(a)) => a.iter().map(|x| if matches!(x, J::Null) { Ok(empty()) } else { from_json(x) }).collect(), _ => Err(bad()) }
    };
    let side = |k: &str| st(k).chars().next();
    const ALIGN: [&str; 4] = ["l", "c", "r", "="];
    let align = || one_of(if st("align").is_empty() { "c" } else { st("align") }, &ALIGN);
    Ok(match st("t") {
        "Row" => Row(list(j.get("items"))?),
        "Ch" => {
            let style = one_of(st("style"), &["", "up", "b", "bi", "it"])?;
            let mut cs: Vec<Node> = st("c").chars().map(|c| Ch(c, style)).collect();
            if cs.len() == 1 { cs.pop().unwrap() } else { Row(cs) }
        }
        "Text" => Text { s: st("s").into(), kind: one_of(if st("kind").is_empty() { "text" } else { st("kind") }, &["text", "func", "num"])?, bold: flag("bold") },
        "Space" => Space(num("width").clamp(-1e6, 1e6).round() as i32),
        "Script" => Script { base: Some(req("base")?), sub: opt("sub")?, sup: opt("sup")?, pre: flag("pre") },
        "Frac" => Frac { num: req("num")?, den: req("den")?, kind: one_of(st("kind"), &["", "small", "big", "slash", "binom"])? },
        "Root" => Root { body: req("body")?, index: opt("index")? },
        "Fence" => Fence { left: side("left"), right: side("right"), body: req("body")? },
        "Mid" => Mid(side("c").unwrap_or('|')),
        "BigOp" => BigOp { op: side("op").ok_or_else(bad)?, sub: opt("sub")?, sup: opt("sup")?, body: opt("body")?, limits: flag("limits") },
        "UnderOver" => UnderOver { base: req("base")?, under: opt("under")?, over: opt("over")? },
        "Accent" => Accent { base: req("base")?, kind: if st("kind") == "line" { "line" } else { one_of(st("kind"), &WORDS[18..39])? }, under: flag("under") },
        "Brace" => Brace { body: req("body")?, note: opt("note")?, top: flag("top"), square: flag("square") },
        "Stack" => Stack { rows: list(j.get("rows"))?, align: align()? },
        "Matrix" => match j.get("rows") {
            Some(J::Arr(rows)) => {
                let rows = rows.iter().map(|r| list(Some(r))).collect::<Res<Vec<_>>>()?;
                let grid = match j.get("grid") {
                    None | Some(J::Null) => None,
                    Some(g) => {
                        let lines = |k: &str, n: usize| {
                            let mut l: Vec<u8> = if let Some(J::Arr(a)) = g.get(k) { a.iter().map(|x| x.as_f64().unwrap_or(0.0).clamp(0.0, 3.0) as u8).collect() } else { vec![] };
                            l.resize(n + 1, 0);
                            l
                        };
                        let n = rows.iter().map(Vec::len).max().unwrap_or(0);
                        let mut cols: Vec<char> = g.get("cols").and_then(J::as_str).unwrap_or("").chars().map(|c| if "lr".contains(c) { c } else { 'c' }).collect();
                        cols.resize(n, 'c');
                        let kind = one_of(g.get("kind").and_then(J::as_str).unwrap_or(""), &["", "small", "aligned"])?;
                        Some(Box::new(Grid { kind, cols, v: lines("v", n), h: lines("h", rows.len()) }))
                    }
                };
                Matrix { rows, align: align()?, grid }
            }
            _ => return Err(bad()),
        },
        "Strike" => Strike { body: req("body")?, kind: one_of(st("kind"), &["h", "up", "down", "x"])? },
        "Box" => Boxed(req("body")?),
        "Color" => {
            let c = st("colour");
            if c.len() != 6 || !c.bytes().all(|b| b.is_ascii_hexdigit()) { return Err(bad()); }
            Color { body: req("body")?, colour: c.to_uppercase() }
        }
        "LongDiv" => LongDiv { body: req("body")?, quotient: opt("quotient")? },
        "Size" => {
            let f = num("factor");
            if !(0.05..=20.0).contains(&f) { return Err(bad()); }
            Size { body: req("body")?, factor: f }
        }
        _ => return Err(bad()),
    })
}
