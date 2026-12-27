//! MathML <-> equation tree.  Reads what LibreOffice Math, MathJax, Word and MathType write.
use crate::ast::{Node::*, *};
use crate::chars::*;
use crate::latex::{restyle, split_relation};
use crate::mtef::{attach, push_digit};
use crate::xml::{encode, parse, El};

// ------------------------------------------------------------- reader

fn mark(s: &str) -> Option<&'static str> {
    Some(match s {
        "^" | "ˆ" | "\u{302}" => "hat",
        "~" | "˜" | "\u{303}" => "tilde",
        "¯" | "\u{304}" | "\u{305}" | "‾" | "―" | "\u{332}" | "_" => "bar",
        "\u{20d7}" | "→" | "\u{20ef}" => "vec",
        "\u{20d1}" | "⇀" => "harpoon",
        "˙" | "\u{307}" | "." => "dot",
        "¨" | "\u{308}" => "ddot",
        "\u{20db}" | "..." => "dddot",
        "\u{20dc}" | "...." => "ddddot",
        "ˇ" | "\u{30c}" => "check",
        "˘" | "\u{306}" => "breve",
        "´" | "\u{301}" => "acute",
        "`" | "\u{300}" => "grave",
        "˚" | "\u{30a}" => "ring",
        "←" | "\u{20d6}" | "\u{20ee}" => "lvec",
        "↔" | "\u{20e1}" => "lrvec",
        "↼" => "lharpoon",
        "⌢" | "⏜" => "arc",
        "⌣" | "⏝" => "smile",
        _ => return None,
    })
}
/// The usual character for one that MathML writers use instead; None for invisible operators.
fn usual(c: char) -> Option<char> {
    Some(match c {
        '-' => '−', '*' => '∗', '〈' | '\u{2329}' => '⟨', '〉' | '\u{232a}' => '⟩', '∙' => '·', '\u{e091}' => '\u{302}', '⬚' | '\u{2751}' => '□',
        '\u{2061}'..='\u{2064}' => return None,
        c => c,
    })
}
fn long(c: char) -> Option<char> { Some(match c { '→' | '⟶' => '⟶', '←' | '⟵' => '⟵', '↔' | '⟷' => '⟷', '⇌' | '⇄' => c, _ => return None }) }

fn tag(e: &El) -> &str { e.name.rsplit(':').next().unwrap() }
fn kids(e: &El) -> Vec<&El> { e.elems().filter(|k| !tag(k).starts_with("annotation")).collect() }
fn content(e: &El) -> String { e.text().split_whitespace().collect::<Vec<_>>().join(" ") }
fn single(s: &str) -> Option<char> { let mut i = s.chars(); i.next().filter(|_| i.next().is_none()) }
fn arg(e: Option<&&El>) -> Node { Row(e.map_or(vec![], |e| row(&[e]))) }

/// Items of a list of elements, with matching stretchy brackets joined.
fn row(list: &[&El]) -> Vec<Node> {
    let mut items: Vec<Node> = vec![];
    let mut open: Vec<(Option<char>, usize, bool, bool)> = vec![]; // bracket, where its contents start, may be a dividing bar
    let blank = |e: &El, class: &str| tag(e) == "mrow" && e.elems().next().is_none() && e.attr("data-mjx-texclass") == Some(class); // around MathJax's \middle
    for (at, e) in list.iter().enumerate() {
        if tag(e) == "mo" {
            let s = content(e);
            let c = single(&s).and_then(usual).map(|c| match c { '∣' => '|', '∥' => '‖', c => c });
            let (form, stretchy) = (e.attr("form"), e.attr("stretchy") != Some("false"));
            let known = e.attr("fence") == Some("true") || e.attr("stretchy") == Some("true")
                || e.attr("data-mjx-texclass").is_some_and(|t| t.contains("OPEN") || t.contains("CLOSE"));
            let bar = matches!(c, Some('|' | '‖'));
            // Brackets of any shape whose side is stated, as in ]a, b[
            let side = |f: &str, class: &str| c.is_some() && ((e.attr("fence") == Some("true") || e.attr("stretchy") == Some("true")) && form == Some(f) || e.attr("data-mjx-texclass") == Some(class));
            let (first, second) = (side("prefix", "OPEN"), side("postfix", "CLOSE"));
            let none = s.is_empty() && known;
            if stretchy || none {
                let divides = c == Some('|') && e.attr("fence").is_none() && form.is_none()
                    && (e.attr("stretchy") == Some("true") || at > 0 && list.get(at + 1).is_some_and(|n| blank(list[at - 1], "CLOSE") && blank(n, "OPEN")));
                if divides && open.last().is_some_and(|o| o.0 != c) {
                    items.push(Mid('|'));
                    continue;
                }
                let opens = first || !second && c.is_some_and(|c| OPENERS.contains(c)) || bar && known && form != Some("postfix") && !open.iter().any(|o| o.0 == c || o.0.is_none())
                    || none && (form == Some("prefix") || open.is_empty() && items.is_empty());
                if opens { open.push((c, items.len(), divides, first)); continue; }
                // A bar that some writers call an opening one, as in { x | y }: it divides.
                while let ([.., (Some(l), ..), (Some(b @ ('|' | '‖')), at, ..)], Some(r @ (')' | ']' | '}' | '⟩'))) = (&open[..], c) {
                    if !matches!((l, r), ('(', ')') | ('[', ']') | ('{', '}') | ('⟨', '⟩')) { break }
                    items.insert(*at, Mid(*b));
                    open.pop();
                }
                if !open.is_empty() && (second || c.is_some_and(|c| CLOSERS.contains(c)) || bar && known || none) {
                    let (left, from, ..) = open.pop().unwrap();
                    items.truncate(items.len());
                    let body = Row(items.split_off(from));
                    let binom = (left, c) == (Some('('), Some(')')) && matches!(body.simple(), Frac { kind: "binom", .. });
                    let pair = left.zip(c).is_some_and(|(l, r)| ["()", "[]", "{}", "||", "‖‖"].contains(&format!("{l}{r}").as_str()));
                    let body = match body.simple() { // one column in brackets is a vector
                        Stack { rows, align: "c" } if pair => Row(vec![Matrix { rows: rows.iter().map(|r| vec![r.clone()]).collect(), align: "c", grid: None }]),
                        _ => body,
                    };
                    items.push(if binom { body.into_simple() } else { Fence { left, right: c, body: bx(body) } });
                    continue;
                }
                if open.is_empty() && second && !items.is_empty() { // LibreOffice: "left none a right rline"
                    let body = Row(std::mem::take(&mut items));
                    items.push(Fence { left: None, right: c, body: bx(body) });
                    continue;
                }
                if none { continue; }
            }
        }
        for n in node(e) {
            match n {
                Text { s, kind: "num", .. } => for c in s.chars() { if c.is_ascii_digit() { push_digit(&mut items, c) } else { items.push(ch(c)) } },
                n => items.push(n),
            }
        }
    }
    // Openers without a partner stay plain characters, but LibreOffice's "left lbrace a right none" is a bracket.
    for (c, at, divides, first) in open.into_iter().rev() {
        let Some(c) = c else { continue };
        if first && items.len() > at { let body = bx(Row(items.split_off(at))); items.push(Fence { left: Some(c), right: None, body }) }
        else { items.insert(at, if divides { Mid('|') } else { ch(c) }) }
    }
    // LibreOffice writes "operator, operand" as one two-element mrow.
    if let ([_, _], [BigOp { body: body @ None, .. }, _, ..]) = (list, &mut items[..]) {
        *body = some(empty());
        let rest = items.split_off(1);
        if let BigOp { body, .. } = &mut items[0] { *body = some(Row(rest)) }
    }
    items
}

/// Base of scripts or limits: upright words there are operators such as argmax.
fn base(b: Option<&&El>) -> Node {
    match arg(b).into_simple() {
        Text { s, kind: "text", bold } if b.is_some_and(|e| tag(e) == "mi") => Text { s, kind: "func", bold },
        n => n,
    }
}

fn scripted(b: Option<&&El>, sub: Opt, sup: Opt) -> Vec<Node> {
    match base(b) {
        BigOp { op, sub: None, sup: None, body: None, .. } => vec![BigOp { op, sub, sup, body: None, limits: false }],
        Row(mut i) if !i.is_empty() => {
            if i.last().and_then(Node::as_ch).is_some_and(|c| ")]}".contains(c)) { attach(&mut i, sub, sup); return i; } // keep ( a )^2 as a flat run
            vec![script(Row(i), sub, sup, false)]
        }
        n => {
            let mut i = if n.is_empty() { vec![] } else { vec![n] };
            attach(&mut i, sub, sup);
            i
        }
    }
}

fn limits(b: Option<&&El>, under: Opt, over: Opt, full: Option<&&El>) -> Vec<Node> {
    let base = match base(b) {
        BigOp { op, sub: None, sup: None, body: None, .. } => return vec![BigOp { op, sub: under, sup: over, body: None, limits: true }],
        Brace { body, note: None, top, square } => return vec![Brace { body, note: if top { over } else { under }, top, square }],
        n => n,
    };
    let arrow = base.as_ch().and_then(long);
    if under.is_none() != over.is_none() {
        let s = match over.as_ref().or(under.as_ref()).unwrap().simple() { Ch(c, _) => c.to_string(), Text { s, .. } => s.clone(), _ => String::new() };
        let (top, square) = (over.is_some(), matches!(s.as_str(), "⎴" | "⎵"));
        if square || matches!(s.as_str(), "⏞" | "⏟" | "︷" | "︸") { return vec![Brace { body: bx(base.into_row()), note: None, top, square }]; }
        if let Some(kind) = mark(&s).or(if s == "−" && !top { Some("bar") } else { None }) {
            let mo = |e: &&El| tag(e) == "mo" && (e.attr("stretchy") == Some("true") || content(e) == "―");
            let kind = if kind == "bar" && top && full.is_some_and(mo) && matches!(base, Ch(..) | Accent { .. }) { "line" } else { kind };
            if arrow.is_none() { return vec![Accent { base: bx(base), kind, under: !top }]; }
        }
    }
    vec![UnderOver { base: bx(arrow.map_or(base, ch)), under, over }]
}

fn table(e: &El) -> Vec<Node> {
    let (mut rows, mut aligns) = (vec![], vec![]);
    for tr in kids(e) {
        let cells = kids(tr);
        let columns: Vec<&str> = tr.attr("columnalign").or(e.attr("columnalign")).unwrap_or("center").split_whitespace().collect();
        aligns.push((0..cells.len()).map(|i| cells[i].attr("columnalign").or(columns.get(i).or(columns.last()).copied()).unwrap_or("center").chars().next().unwrap_or('c')).collect::<Vec<_>>());
        rows.push(cells.iter().map(|c| arg(Some(c))).collect::<Vec<_>>());
    }
    let cols = rows.iter().map(Vec::len).max().unwrap_or(0);
    let align = |c: char| match c { 'l' => "l", 'r' => "r", _ => "c" };
    if cols == 0 { return vec![]; }
    let first = aligns.iter().flatten().next().copied().unwrap_or('c');
    if cols == 1 { return vec![Stack { rows: rows.into_iter().map(|mut r| r.pop().unwrap_or_else(empty)).collect(), align: align(first) }]; }
    let relation = |n: &Node| n.items().first().is_none_or(|n| n.as_ch().is_some_and(is_relation));
    if aligns.iter().all(|a| a[..] == ['r', 'l']) && rows.iter().all(|r| relation(&r[1])) {
        return vec![Stack { rows: rows.into_iter().map(|r| Row(r.into_iter().flat_map(Node::into_items).collect())).collect(), align: "=" }];
    }
    // Column letters by the row that has the most of them; lines from the table's own attributes.
    let mut letters: Vec<char> = aligns.iter().max_by_key(|a| a.len()).cloned().unwrap_or_default().into_iter().map(|c| if "lr".contains(c) { c } else { 'c' }).collect();
    letters.resize(cols, 'c');
    if !aligns.iter().all(|a| a.iter().zip(&letters).all(|(a, b)| a == b || *b == 'c' && !"lr".contains(*a))) { letters = vec!['c'; cols] }
    let edge = matches!(e.attr("frame"), Some("solid" | "dashed")) as u8;
    let lines = |name: &str, n: usize| {
        let given: Vec<u8> = e.attr(name).unwrap_or("none").split_whitespace().map(|s| (s != "none") as u8).collect();
        let mut l = vec![edge; n + 1];
        for i in 1..n { l[i] = given.get(i - 1).or(given.last()).copied().unwrap_or(0) }
        l
    };
    let mixed = letters.iter().any(|c| *c != letters[0]);
    let pairs = cols % 2 == 0 && letters.iter().enumerate().all(|(i, c)| *c == if i % 2 == 0 { 'r' } else { 'l' }) && e.attr("displaystyle") == Some("true");
    let grid = Grid { kind: if pairs { "aligned" } else { "" }, v: lines("columnlines", cols), h: lines("rowlines", rows.len()), cols: letters };
    let align = if mixed { "c" } else { align(first) };
    vec![Matrix { rows, align, grid: if mixed || grid.lined() { Some(Box::new(grid)) } else { None } }]
}

fn style_of(variant: Option<&str>) -> &'static str { match variant { Some("bold") => "b", Some("bold-italic") => "bi", Some("normal") => "up", _ => "" } }

fn letter(c: char, style: &'static str) -> Option<Node> {
    if let Some((p, s)) = plain(c) { return Some(Ch(p, if s.is_empty() { style } else { s })); }
    let c = usual(c)?;
    Some(Ch(c, if style == "up" && (!is_alpha(c) || GREEK_UC.contains(c)) { "" } else { style }))
}

fn node(e: &El) -> Vec<Node> {
    let items = plain_node(e);
    match colour_of(e) { Some(colour) if !items.is_empty() => vec![Color { body: bx(Row(items)), colour }], _ => items }
}
/// RRGGBB, unless it is black
fn colour_of(e: &El) -> Option<String> {
    let colour = e.attr("mathcolor").or(e.attr("color")).unwrap_or("").trim();
    let hex = look(&COLOURS, colour.to_lowercase().as_str()).map_or_else(|| colour.trim_start_matches('#').to_uppercase(), String::from);
    Some(hex).filter(|h| h.len() == 6 && h != "000000" && h.bytes().all(|b| b.is_ascii_hexdigit()))
}

fn plain_node(e: &El) -> Vec<Node> {
    let (k, s, variant) = (kids(e), content(e), e.attr("mathvariant"));
    let o = |i: usize| some(arg(k.get(i)));
    let b = |i: usize| bx(arg(k.get(i)));
    let all = || bx(Row(row(&k)));
    match tag(e) {
        "mi" => {
            if let Some(c) = single(&s) {
                let face = match variant { Some("double-struck") => "bb", Some("script") => "cal", Some("fraktur") => "frak", _ => "" };
                if !face.is_empty() { return vec![ch(alphabet(face, c))]; }
                return letter(c, style_of(variant)).into_iter().collect();
            }
            if s.is_empty() { return vec![]; }
            let s = s.replace(['\u{2009}', '\u{a0}'], " ");
            if variant == Some("italic") || variant.is_none() && !s.chars().all(|c| is_alpha(c) || c == ' ') { return s.chars().filter_map(|c| letter(c, "")).collect(); }
            let func = listed(FUNCTIONS, &s) || matches!(s.as_str(), "lim sup" | "lim inf") || variant != Some("normal");
            vec![text(s, if func { "func" } else { "text" })]
        }
        "mn" if s.chars().any(|c| plain(c).is_some()) => s.chars().filter_map(|c| letter(c, "")).collect(),
        "mn" => vec![text(s, "num")],
        "mo" => match single(&s) {
            Some(c) if BIGOPS.contains(c) => vec![BigOp { op: c, sub: None, sup: None, body: None, limits: !INTEGRALS.contains(c) }],
            Some(c) => letter(c, "").into_iter().collect(),
            None if !s.is_empty() && s.chars().all(|c| c.is_ascii_alphabetic() || c == ' ') => vec![text(s, "func")],
            None => s.chars().filter_map(|c| letter(c, "")).collect(),
        },
        "mtext" | "ms" => {
            let t = e.text();
            if let Some(c) = single(&t) {
                if let Some(w) = space_width(c as u32) { return if w > 0 { vec![Space(w)] } else { vec![] }; }
                if BIGOPS.contains(c) { return vec![BigOp { op: c, sub: None, sup: None, body: None, limits: true }]; }
                if !c.is_ascii_alphanumeric() { return letter(c, "").into_iter().collect(); }
            }
            // bold words written with the bold letters of Unicode
            if t.chars().any(|c| matches!(plain(c), Some((_, "b")))) && t.chars().all(|c| matches!(plain(c), Some((_, "b"))) || !c.is_alphanumeric()) {
                return vec![Text { s: t.chars().map(|c| plain(c).map_or(c, |p| p.0)).collect::<String>().replace('\u{a0}', " "), kind: "text", bold: true }];
            }
            if t.is_empty() { vec![] } else { vec![Text { s: t.replace('\u{a0}', " "), kind: "text", bold: variant == Some("bold") }] }
        }
        "mspace" => {
            if e.attr("linebreak") == Some("newline") { return vec![]; }
            let w = e.attr("width").unwrap_or("0").trim();
            let digits = w.trim_end_matches(|c: char| c.is_ascii_alphabetic() || c == ' ');
            let unit = match &w[digits.len()..] { "ex" => 8.0, "px" => 1.125, "pt" => 1.5, _ => 18.0 };
            let w = digits.parse::<f64>().map_or(3.0, |n| (n * unit).round_ties_even()).min(720.0);
            if w > 0.0 { vec![Space(w as i32)] } else { vec![] }
        }
        "mfrac" => {
            let kind = if e.attr("linethickness").is_some_and(|t| t.starts_with('0')) { "binom" } else if e.attr("bevelled") == Some("true") { "slash" } else { "" };
            vec![Frac { num: b(0), den: b(1), kind }]
        }
        "msqrt" => vec![Root { body: all(), index: None }],
        "mroot" => vec![Root { body: b(0), index: o(1) }],
        "msub" => scripted(k.first(), o(1), None),
        "msup" => scripted(k.first(), None, o(1)),
        "msubsup" => scripted(k.first(), o(1), o(2)),
        "munder" => limits(k.first(), o(1), None, k.get(1)),
        "mover" => limits(k.first(), None, o(1), k.get(1)),
        "munderover" => limits(k.first(), o(1), o(2), None),
        "mmultiscripts" => {
            let cut = k.iter().position(|x| tag(x) == "mprescripts");
            let get = |i: usize| k.get(i).filter(|x| !matches!(tag(x), "none" | "mprescripts")).map(|x| bx(arg(Some(x))));
            let mut n = arg(k.first()).into_simple();
            if let Some(c) = cut { let (sub, sup) = (get(c + 1), get(c + 2)); if sub.is_some() || sup.is_some() { n = script(n, sub, sup, true) } }
            if cut != Some(1) { let (sub, sup) = (get(1), get(2).filter(|_| cut != Some(2))); if sub.is_some() || sup.is_some() { n = script(n, sub, sup, false) } }
            vec![n]
        }
        "mfenced" => {
            let sep: Vec<char> = e.attr("separators").unwrap_or(",").chars().filter(|c| !c.is_whitespace()).collect();
            let mut items = vec![];
            for (i, x) in k.iter().enumerate() {
                if i > 0 && !sep.is_empty() { items.push(ch(sep[i.min(sep.len()) - 1])) }
                items.extend(row(&[x]));
            }
            let side = |n: &str, d: &str| e.attr(n).unwrap_or(d).trim().chars().next().and_then(usual);
            vec![Fence { left: side("open", "("), right: side("close", ")"), body: bx(Row(items)) }]
        }
        "menclose" => {
            let how = e.attr("notation").unwrap_or("longdiv");
            let (up, down) = (how.contains("updiagonal"), how.contains("downdiagonal"));
            let kind = match (up, down) { (true, true) => "x", (true, _) => "up", (_, true) => "down", _ => "h" };
            if how.contains("strike") { vec![Strike { body: all(), kind }] }
            else if how.contains("box") { vec![Boxed(all())] }
            else if how.contains("longdiv") { vec![LongDiv { body: all(), quotient: None }] }
            else { row(&k) }
        }
        "mtable" => table(e),
        "mphantom" | "none" => vec![],
        "mstyle" => {
            let style = style_of(variant);
            let mut items = row(&k);
            if let ([Frac { kind: kind @ "", .. }], [f], Some(shown)) = (&mut items[..], &k[..], e.attr("displaystyle")) {
                if tag(f) == "mfrac" && e.attr("scriptlevel") == Some("0") { *kind = if shown == "true" { "big" } else { "small" } }
            }
            if let ([Matrix { rows, grid, .. }], Some("1")) = (&mut items[..], e.attr("scriptlevel")) {
                let n = rows.iter().map(Vec::len).max().unwrap_or(0);
                let (cols, v, h) = (vec!['c'; n], vec![0; n + 1], vec![0; rows.len() + 1]);
                grid.get_or_insert_with(|| Box::new(Grid { kind: "", cols, v, h })).kind = "small";
            }
            if !style.is_empty() {
                items = items.iter().flat_map(|n| match n {
                    Text { s, kind: "text", .. } => vec![Text { s: s.clone(), kind: "text", bold: style.starts_with('b') }],
                    Ch(c, _) if style == "up" && GREEK_UC.contains(*c) => vec![ch(*c)],
                    n => restyle(n, style).into_items(),
                }).collect();
            }
            let size = e.attr("mathsize").and_then(|s| s.strip_suffix('%').map(|s| (s, 100.0)).or_else(|| Some((s.strip_suffix("em")?, 1.0))))
                .and_then(|(s, unit)| Some(s.trim().parse::<f64>().ok()? / unit)).filter(|s| *s > 0.0).and_then(nearest_size);
            match size { Some(factor) if !items.is_empty() && !matches!(items[..], [BigOp { .. }]) => vec![Size { body: bx(Row(items)), factor }], _ => items }
        }
        _ => {
            if let [a, f, z] = k[..] {
                // Read here only when it is one: what is inside would be read twice otherwise.
                if tag(f) == "mfrac" && f.attr("linethickness").is_some_and(|t| t.starts_with('0')) && colour_of(f).is_none() && content(a) == "(" && content(z) == ")" { if let [n @ Frac { kind: "binom", .. }] = &node(f)[..] { return vec![n.clone()]; } }
            }
            row(&k)
        }
    }
}

/// MathML text -> equation tree.
pub fn from_mathml(src: &str) -> Res<Node> {
    /// Dividing bars belong directly inside brackets; elsewhere they are plain characters.
    fn settle(n: &Node, inside: bool) -> Node {
        match n {
            Mid(c) if !inside => ch(*c),
            Fence { left, right, body } => Fence { left: *left, right: *right, body: bx(settle(body, true)) },
            Row(i) if inside => Row(i.iter().flat_map(|n| match n { Row(j) if j.iter().any(|k| matches!(k, Mid(_))) => j.clone(), n => vec![n.clone()] })
                .map(|n| settle(&n, matches!(n, Mid(_)))).collect()),
            n => n.map(&mut |n| settle(n, false)),
        }
    }
    match parse(src) { Some(root) => Ok(crate::mtef::tidy(&settle(&Row(row(&[&root])), false))), None => err("err.mathml", "the MathML text is not well formed") }
}

// ------------------------------------------------------------- writer

/// Unicode mathematical letter for a character and a tree style.
pub fn math_char(c: char, style: &str) -> char {
    if let (true, Some(i)) = (matches!(style, "" | "it"), index("ıȷ", c)) { return char::from_u32(0x1D6A4 + i as u32).unwrap(); }
    let italic = matches!(style, "it" | "bi") || style.is_empty() && !GREEK_UC.contains(c);
    let bold = matches!(style, "b" | "bi");
    let from = |start: u32, i: usize| char::from_u32(start + i as u32).unwrap_or(c);
    if let Some(i) = LETTERS.find(c) {
        return match (bold, italic) { (false, true) if c == 'h' => 'ℎ', (false, true) => from(0x1D434, i), (true, false) => from(0x1D400, i), (true, true) => from(0x1D468, i), _ => c };
    }
    if c.is_ascii_digit() { return if bold { from(0x1D7CE, c as usize - 48) } else { c }; }
    let start = match (bold, italic) { (false, true) => 0x1D6E2, (true, false) => 0x1D6A8, (true, true) => 0x1D71C, _ => return c };
    match index("ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡϴΣΤΥΦΧΨΩ∇αβγδεζηθικλμνξοπρςστυφχψω∂ϵϑϰϕϱϖ", c) { Some(i) if !"∇∂".contains(c) => from(start, i), _ => c }
}

fn el(tag: &str, inner: String) -> String { format!("<{tag}>{inner}</{tag}>") }
fn op(c: &str, attributes: &str) -> String { format!("<mo{attributes}>{}</mo>", encode(c)) }
fn w_row(n: &Node) -> String {
    let parts: Vec<String> = n.items().iter().map(w_node).collect();
    if parts.len() == 1 { parts.into_iter().next().unwrap() } else { el("mrow", parts.concat()) }
}
/// One element, even for nodes that write several.
fn w_one(n: &Node) -> String {
    match n.simple() {
        Text { s, kind: "func", .. } => format!("<mi mathvariant=\"normal\">{}</mi>", encode(s)),
        n @ BigOp { body: Some(_), .. } => el("mrow", w_node(n)),
        _ => w_row(n),
    }
}
fn w_opt(n: &Opt) -> String { n.as_ref().map_or("<none/>".into(), |n| w_one(n)) }
fn w_attach(base: String, low: &Opt, high: &Opt, tags: [&str; 3]) -> String {
    match (low, high) {
        (None, None) => base,
        (Some(l), None) => el(tags[0], base + &w_one(l)),
        (None, Some(h)) => el(tags[1], base + &w_one(h)),
        (Some(l), Some(h)) => el(tags[2], base + &w_one(l) + &w_one(h)),
    }
}
const SUBSUP: [&str; 3] = ["msub", "msup", "msubsup"];
const UNDEROVER: [&str; 3] = ["munder", "mover", "munderover"];
fn w_table(rows: &[Vec<Node>], attributes: &str) -> String {
    let body: String = rows.iter().map(|r| el("mtr", r.iter().map(|c| el("mtd", w_one(c))).collect())).collect();
    format!("<mtable{attributes}>{body}</mtable>")
}
fn side(align: &str) -> &'static str { match align { "l" => " columnalign=\"left\"", "r" => " columnalign=\"right\"", _ => "" } }

fn w_node(n: &Node) -> String {
    match n {
        Row(_) => w_row(n),
        Ch(c, style) => {
            let (c, s) = (*c, c.to_string());
            if c.is_whitespace() { return "<mtext>\u{a0}</mtext>".into(); }
            if c.is_ascii_digit() { return el("mn", if style.starts_with('b') { math_char(c, "b").to_string() } else { s }); }
            if LETTERS.contains(c) || is_greek(c) {
                return match *style {
                    "up" => format!("<mi mathvariant=\"normal\">{c}</mi>"),
                    "" if GREEK_UC.contains(c) => format!("<mi mathvariant=\"normal\">{c}</mi>"),
                    "b" | "bi" => el("mi", math_char(c, style).to_string()),
                    _ => el("mi", s),
                };
            }
            if is_alpha(c) || "∞∂∇∅ℏ□…".contains(c) { return el("mi", encode(&s)); }
            op(&s, if OPENERS.contains(c) || CLOSERS.contains(c) || "|‖".contains(c) { " stretchy=\"false\"" } else { "" })
        }
        Text { s, kind: "num", .. } => el("mn", encode(s)),
        Text { s, kind: "func", .. } => format!("<mi mathvariant=\"normal\">{}</mi><mo>\u{2061}</mo>", encode(s)),
        Text { s, bold, .. } => format!("<mtext{}>{}</mtext>", if *bold { " mathvariant=\"bold\"" } else { "" }, encode(&s.replace(' ', "\u{a0}"))),
        Space(w) => format!("<mspace width=\"{}em\"/>", (*w as f64 / 18.0 * 1000.0).round() / 1000.0),
        Script { base, sub, sup, pre } => {
            let base = base.as_ref().map_or("<mrow/>".into(), |b| w_one(b));
            if *pre { return el("mmultiscripts", format!("{base}<mprescripts/>{}{}", w_opt(sub), w_opt(sup))); }
            w_attach(base, sub, sup, SUBSUP)
        }
        Frac { num, den, kind } => {
            let inside = w_one(num) + &w_one(den);
            match *kind {
                "slash" => format!("<mfrac bevelled=\"true\">{inside}</mfrac>"),
                "binom" => format!("<mrow><mo>(</mo><mfrac linethickness=\"0\">{inside}</mfrac><mo>)</mo></mrow>"),
                "small" => format!("<mstyle displaystyle=\"false\" scriptlevel=\"0\"><mfrac>{inside}</mfrac></mstyle>"),
                "big" => format!("<mstyle displaystyle=\"true\" scriptlevel=\"0\"><mfrac>{inside}</mfrac></mstyle>"),
                _ => el("mfrac", inside),
            }
        }
        Root { body, index: None } => el("msqrt", w_row(body)),
        Root { body, index: Some(i) } => el("mroot", w_one(body) + &w_one(i)),
        Fence { left, right, body } => {
            let s = |c: &Option<char>, form| op(&c.map(String::from).unwrap_or_default(), &format!(" fence=\"true\" form=\"{form}\" stretchy=\"true\""));
            el("mrow", s(left, "prefix") + &w_row(body) + &s(right, "postfix"))
        }
        Mid(c) => op(&c.to_string(), " stretchy=\"true\""),
        BigOp { op: c, sub, sup, body, limits } => {
            let c = match c { '∪' => '⋃', '∩' => '⋂', c => *c };
            w_attach(op(&c.to_string(), ""), sub, sup, if *limits { UNDEROVER } else { SUBSUP }) + &body.as_ref().map_or(String::new(), |b| w_row(b))
        }
        UnderOver { base, under, over } => w_attach(w_one(base), under, over, UNDEROVER),
        Accent { base, kind, under } => {
            let m = match *kind { "dddot" => "\u{20db}", "ddddot" => "\u{20dc}", "bar" | "line" | "dbar" | "joint" => "¯", "arc" => "⏜", "smile" => "⏝", k => look(&MARKS, k).unwrap_or("˙") };
            let m = op(m, match *kind { "bar" if matches!(base.simple(), Ch(..) | Accent { .. }) && !under => " stretchy=\"false\"", "bar" | "line" => " stretchy=\"true\"", _ => "" });
            if *under { format!("<munder accentunder=\"true\">{}{m}</munder>", w_one(base)) } else { format!("<mover accent=\"true\">{}{m}</mover>", w_one(base)) }
        }
        Brace { body, note, top, square } => {
            let tag = if *top { "mover" } else { "munder" };
            let sign = match (top, square) { (true, true) => "⎴", (true, _) => "⏞", (_, true) => "⎵", _ => "⏟" };
            let inner = el(tag, w_one(body) + &op(sign, ""));
            note.as_ref().filter(|n| !n.is_empty()).map_or(inner.clone(), |n| el(tag, inner + &w_one(n)))
        }
        Matrix { rows, align, grid: None } => w_table(rows, side(align)),
        Matrix { rows, grid: Some(g), .. } => {
            let words: Vec<&str> = g.cols.iter().map(|c| match c { 'l' => "left", 'r' => "right", _ => "center" }).collect();
            let mut a = format!(" columnalign=\"{}\"", words.join(" "));
            let inner = |l: &[u8]| l.get(1..l.len().max(2) - 1).unwrap_or(&[]).iter().map(|n| if *n > 0 { "solid" } else { "none" }).collect::<Vec<_>>().join(" ");
            for (name, l) in [("columnlines", inner(&g.v)), ("rowlines", inner(&g.h))] { if l.contains("solid") { a += &format!(" {name}=\"{l}\"") } }
            if [&g.v, &g.h].iter().all(|l| l.first().is_some_and(|n| *n > 0) && l.last().is_some_and(|n| *n > 0)) { a += " frame=\"solid\"" }
            if g.kind == "aligned" { a += &format!(" displaystyle=\"true\" columnspacing=\"{}\"", (1..g.cols.len()).map(|i| if i % 2 == 1 { "0" } else { "1em" }).collect::<Vec<_>>().join(" ")) }
            let t = w_table(rows, &a);
            if g.kind == "small" { format!("<mstyle scriptlevel=\"1\">{t}</mstyle>") } else { t }
        }
        Stack { rows, align: "=" } => w_table(&rows.iter().map(|r| { let (a, b) = split_relation(r); vec![a, b] }).collect::<Vec<_>>(),
            " displaystyle=\"true\" columnspacing=\"0\" columnalign=\"right left\""),
        Stack { rows, align } => w_table(&rows.iter().map(|r| vec![r.clone()]).collect::<Vec<_>>(), side(align)),
        Strike { body, kind } => {
            let how = match *kind { "h" => "horizontalstrike", "up" => "updiagonalstrike", "down" => "downdiagonalstrike", _ => "updiagonalstrike downdiagonalstrike" };
            format!("<menclose notation=\"{how}\">{}</menclose>", w_row(body))
        }
        Boxed(body) => format!("<menclose notation=\"box\">{}</menclose>", w_row(body)),
        Color { body, colour } => format!("<mstyle mathcolor=\"#{colour}\">{}</mstyle>", w_row(body)),
        Size { body, factor } => format!("<mstyle mathsize=\"{}%\">{}</mstyle>", (factor * 100.0).round(), w_row(body)),
        LongDiv { body, quotient } => {
            let s = format!("<menclose notation=\"longdiv\">{}</menclose>", w_row(body));
            quotient.as_ref().map_or(s.clone(), |q| el("mover", s + &w_one(q)))
        }
    }
}

/// Presentation MathML, as browsers, Word and MathType read it.
pub fn to_mathml(tree: &Node, display: bool) -> String {
    format!("<math xmlns=\"http://www.w3.org/1998/Math/MathML\"{}>{}</math>", if display { " display=\"block\"" } else { "" }, w_row(tree))
}
