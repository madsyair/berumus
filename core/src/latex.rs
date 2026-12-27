//! LaTeX math <-> equation tree.
use crate::ast::{Node::*, *};
use crate::chars::*;
use crate::mtef::{attach, is_primes, push_digit};
use std::collections::HashSet;

const BIG: [(&str, char); 18] = [("sum", '∑'), ("prod", '∏'), ("coprod", '∐'), ("int", '∫'), ("iint", '∬'), ("iiint", '∭'), ("oint", '∮'),
    ("oiint", '∯'), ("oiiint", '∰'), ("bigcup", '⋃'), ("bigcap", '⋂'), ("bigoplus", '⨁'), ("bigotimes", '⨂'), ("bigodot", '⨀'),
    ("bigvee", '⋁'), ("bigwedge", '⋀'), ("ointclockwise", '∲'), ("ointctrclockwise", '∳')];
const ACC: [(&str, &str); 23] = [("dot", "dot"), ("ddot", "ddot"), ("dddot", "dddot"), ("ddddot", "ddddot"), ("tilde", "tilde"),
    ("widetilde", "tilde"), ("hat", "hat"), ("widehat", "hat"), ("bar", "bar"), ("overline", "bar"), ("vec", "vec"),
    ("overrightarrow", "vec"), ("overleftarrow", "lvec"), ("overleftrightarrow", "lrvec"), ("check", "check"), ("breve", "breve"),
    ("acute", "acute"), ("grave", "grave"), ("mathring", "ring"), ("overarc", "arc"), ("wideparen", "arc"), ("overrightharpoon", "harpoon"), ("overline", "line")];
const UACC: [(&str, &str); 4] = [("underline", "bar"), ("underrightarrow", "vec"), ("underleftarrow", "lvec"), ("underleftrightarrow", "lrvec")];
const SPACE: [(&str, i32); 15] = [(",", 3), (":", 4), (">", 4), (";", 5), (" ", 5), ("quad", 18), ("qquad", 36), ("enspace", 9),
    ("thinspace", 3), ("medspace", 4), ("thickspace", 5), ("!", -3), ("negthinspace", -3), ("\n", 5), ("\t", 5)];
const TEXTCMD: &str = "text textrm mbox hbox textnormal mathrm rm textup operatorname textbf textit mathsf textsf mathtt texttt";
const IGNORE: &str = "displaystyle textstyle scriptstyle scriptscriptstyle limits nolimits nonumber notag allowbreak hfill hline strut \
boldmath big Big bigg Bigg bigl bigr Bigl Bigr biggl biggr Biggl Biggr bigm Bigm biggm Biggm displaylimits centering relax \
smash mathllap mathrlap mathclap llap rlap clap mathord mathbin mathrel mathopen mathclose mathpunct mathinner ensuremath";
/// Commands that size one bracket, with the ones that size its partner.
const SIZED: [(&str, &[Key]); 8] = [("bigl", BIGR), ("Bigl", BIGR), ("biggl", BIGR), ("Biggl", BIGR), ("big", &[(K::Cmd, "big")]), ("Big", &[(K::Cmd, "Big")]),
    ("bigg", &[(K::Cmd, "bigg")]), ("Bigg", &[(K::Cmd, "Bigg")])];
const BIGR: &[Key] = &[(K::Cmd, "bigr"), (K::Cmd, "Bigr"), (K::Cmd, "biggr"), (K::Cmd, "Biggr")];
const MATRIX: [(&str, &str); 8] = [("matrix", ""), ("pmatrix", "()"), ("bmatrix", "[]"), ("Bmatrix", "{}"), ("vmatrix", "||"),
    ("Vmatrix", "‖‖"), ("smallmatrix", ""), ("array", "")];
const ALIGNED: &str = "aligned align align* split eqnarray eqnarray* alignat alignat* alignedat flalign flalign*";
const GATHER: &str = "gather gather* gathered multline multline* substack";
const CASES: &str = "cases dcases rcases";
const WRAP: &str = "equation equation* displaymath math";
const NOT_TEX: &str = "lcm mod tg ctg sgn arccot sech csch arsinh arcosh artanh";
/// Characters with a meaning of their own in TeX and no command: written as the accent over a thin space.
const MARKED: [(char, &str); 2] = [('^', "hat"), ('~', "tilde")];
const PRIMES: &str = "′″‴";

fn is_limited(s: &str) -> bool { matches!(s, "lim" | "max" | "min" | "sup" | "inf" | "lim sup" | "lim inf" | "det" | "gcd" | "Pr") }
/// One character, with or without accents.
fn one(n: &Node) -> bool { match n.simple() { Ch(..) => true, Accent { base, .. } => one(base), _ => false } }
/// Every command an editor can offer when searching.
pub fn command_names() -> Vec<&'static str> { commands().into_iter().chain(BIG.iter().map(|b| b.0)).collect() }

// ------------------------------------------------------------- reader

#[derive(Clone, Copy, PartialEq, Debug)]
enum K { Cmd, Char, Space, End }
type Key<'a> = (K, &'a str);
/// inner: how many fractions, scripts and tables we are in, where TeX sets fractions small
/// unpaired: where brackets begin that were tried and have no partner; padding: cells that tables lack
struct Parser<'a> { t: Vec<(K, &'a str, usize)>, len: usize, i: usize, depth: usize, optional: bool, inner: usize, unpaired: HashSet<usize>, padding: usize }

const CLOSE: &[Key] = &[(K::Char, "}")];
const END: &[Key] = &[(K::End, "")];
const MISPLACED: &[Key] = &[(K::Cmd, "right"), (K::Cmd, "end"), (K::Cmd, "\\"), (K::Cmd, "middle"), (K::Cmd, "cr"), (K::Char, "&")];

fn tokens(src: &str) -> Vec<(K, &str, usize)> {
    let (mut out, mut i, mut pos) = (vec![], 0, 0);
    while i < src.len() {
        let rest = &src[i..];
        let c = rest.chars().next().unwrap();
        let run = |f: &dyn Fn(char) -> bool, from: usize| rest[from..].find(|c| !f(c)).map_or(rest.len(), |n| from + n);
        let next = rest[c.len_utf8()..].chars().next();
        let (tok, n) = match (c, next) {
            ('\\', Some(d)) if d.is_ascii_alphabetic() => {
                let e = run(&|c| c.is_ascii_alphabetic(), 1);
                let star = if rest[e..].starts_with('*') { e + 1 } else { e };
                (Some((K::Cmd, &rest[1..if &rest[1..e] == "operatorname" { star } else { e }])), run(&|c| matches!(c, ' ' | '\t' | '\n'), star))
            }
            ('\\', Some(d)) => (Some((K::Cmd, &rest[1..1 + d.len_utf8()])), 1 + d.len_utf8()),
            ('%', _) => (None, rest.find('\n').map_or(rest.len(), |n| n + 1)),
            _ if c.is_whitespace() => (Some((K::Space, " ")), run(&char::is_whitespace, 0)),
            _ => (Some((K::Char, &rest[..c.len_utf8()])), c.len_utf8()),
        };
        if let Some((k, v)) = tok { out.push((k, v, pos)) }
        pos += rest[..n].chars().count();
        i += n;
    }
    out
}

impl<'a> Parser<'a> {
    fn peek_raw(&self) -> Key<'a> { self.t.get(self.i).map_or((K::End, ""), |t| (t.0, t.1)) }
    fn peek(&mut self) -> Key<'a> {
        while self.peek_raw().0 == K::Space { self.i += 1 }
        self.peek_raw()
    }
    fn next(&mut self) -> Key<'a> { let t = self.peek(); self.i += 1; t }
    fn at(&mut self, k: K, v: &str) -> bool { self.peek() == (k, v) }

    fn fail<T>(&self, key: &'static str, message: &'static str, arg: Option<&str>) -> Res<T> {
        let pos = self.t.get(self.i).map_or(self.len, |t| t.2);
        Err(EqError { key, message, arg: arg.map(String::from), position: Some(pos + 1) })
    }
    fn deeper(&mut self) -> Res<()> {
        self.depth += 1;
        if self.depth > 160 { return self.fail("err.deep", "formula nested too deeply", None); }
        Ok(())
    }

    /// Items until a stop token (left unread).
    fn row(&mut self, stop: &[Key]) -> Res<Vec<Node>> {
        self.deeper()?;
        let mut items = vec![];
        loop {
            let tok = self.peek();
            if stop.contains(&tok) { break; }
            if tok.0 == K::End { return self.fail("err.incomplete", "formula is incomplete", None); }
            if tok == (K::Char, "}") { return self.fail("err.brace", "unmatched }", None); }
            if MISPLACED.contains(&tok) {
                let shown = if tok.0 == K::Cmd { format!("\\{}", tok.1) } else { tok.1.into() };
                return self.fail("err.misplaced", "'%s' is out of place", Some(&shown));
            }
            if tok.0 == K::Cmd && matches!(tok.1, "over" | "choose" | "atop") {
                self.next();
                let (num, den) = (Row(items), Row(self.row(stop)?));
                items = vec![match tok.1 {
                    "atop" => Stack { rows: vec![num, den], align: "c" },
                    w => Frac { num: bx(num), den: bx(den), kind: if w == "over" { "" } else { "binom" } },
                }];
                break;
            }
            self.item(&mut items)?;
        }
        self.depth -= 1;
        Ok(join_prescripts(items))
    }

    /// The end of a group, for commands that hold until then.
    fn at_end(&mut self) -> bool {
        let t = self.peek();
        t.0 == K::End || t == (K::Char, "}") || t == (K::Char, "]") && self.optional || MISPLACED.contains(&t)
            || t.0 == K::Cmd && matches!(t.1, "over" | "choose" | "atop" | "mright")
    }
    fn rest(&mut self) -> Res<Vec<Node>> {
        let mut rest = vec![];
        while !self.at_end() { self.item(&mut rest)? }
        Ok(join_prescripts(rest))
    }

    fn item(&mut self, items: &mut Vec<Node>) -> Res<()> {
        self.deeper()?;
        let (kind, v) = self.next();
        match (kind, v) {
            (K::Char, "^" | "_") => { self.i -= 1; self.scripts(items)? }
            (K::Char, "'") => {
                let mut n = 1;
                while self.at(K::Char, "'") { self.next(); n += 1 }
                attach(items, None, some(Row(vec![ch('′'); n])));
            }
            (K::Char, "{") => {
                let inner = self.row(CLOSE)?;
                self.next();
                items.push(Row(inner).into_simple());
            }
            (K::Char, "~") => items.push(Space(5)),
            (K::Char, "$") => {}
            (K::Char, _) => {
                let c = v.chars().next().unwrap();
                if c.is_ascii_digit() {
                    let after = matches!(items[..], [.., Text { kind: "num", .. }, Ch(',', "")]);
                    if after && !self.decimal() { items.push(text(c, "num")) } else { push_digit(items, c) }
                } else { items.push(ch(match c { '-' => '−', '*' => '∗', c => c })) }
            }
            (K::Cmd, _) => self.command(v, items)?,
            _ => {}
        }
        self.depth -= 1;
        Ok(())
    }

    /// Whether the comma before the digit just read belongs to a number: 3{,}14, and also 0,5 and 1,000 but not 1, 2 or (0,5).
    fn decimal(&self) -> bool {
        let at = |i: usize| self.t.get(i).map_or((K::End, ""), |t| (t.0, t.1));
        let i = self.i - 1;
        if i >= 3 && at(i - 1) == CLOSE[0] { return at(i - 2).1 == "," && at(i - 3).1 == "{"; }
        if i < 2 || at(i - 1).1 != "," { return false; }
        let part = |k: Key| k.0 == K::Space || k.0 == K::Char && k.1.bytes().all(|b| b.is_ascii_digit() || b == b',' || b == b'.');
        let (mut a, mut b) = (i, i);
        while a > 0 && part(at(a - 1)) { a -= 1 }
        while part(at(b)) { b += 1 }
        let run: String = (a..b).map(|k| at(k).1).collect();
        let groups: Vec<&str> = run.trim().split('.').next().unwrap_or("").split(',').collect();
        let digits = |s: &str| s.bytes().all(|b| b.is_ascii_digit());
        if groups.len() > 1 && (1..=3).contains(&groups[0].len()) && groups.iter().all(|g| digits(g)) && groups[1..].iter().all(|g| g.len() == 3) { return true; }
        let before = if a > 0 { at(a - 1) } else { (K::End, "") };
        let opened = matches!(before.1, "(" | "[" | "]" | "|" | "langle" | "left") || before == (K::Cmd, "{") || before.1 == "{" && a > 1 && matches!(at(a - 2).1, "_" | "^");
        run.matches(',').count() == 1 && !opened && !matches!(at(b).1, ")" | "]" | "[" | "right" | "ldots" | "dots" | "rangle") && at(b) != (K::Cmd, "}")
    }

    fn script_pair(&mut self) -> Res<(Opt, Opt)> {
        let (mut sub, mut sup): (Opt, Opt) = (None, None);
        while self.at(K::Char, "_") || self.at(K::Char, "^") {
            let which = self.next().1;
            let value = some(Row(self.inside()?));
            if which == "_" {
                if sub.is_some() { return self.fail("err.doublesub", "double subscript", None); }
                sub = value;
            } else {
                if sup.is_some() { return self.fail("err.doublesup", "double superscript", None); }
                sup = value;
            }
        }
        Ok((sub, sup))
    }

    fn scripts(&mut self, items: &mut Vec<Node>) -> Res<()> {
        let (sub, sup) = self.script_pair()?;
        match items.last_mut() {
            Some(BigOp { sub: a @ None, sup: b @ None, body: None, .. }) => { *a = sub; *b = sup; }
            Some(Text { kind: "func", s, .. }) if sup.is_none() && is_limited(s) => {
                let base = bx(items.pop().unwrap());
                items.push(UnderOver { base, under: sub, over: None });
            }
            Some(Brace { note: note @ None, top, .. }) => {
                let (own, other) = if *top { (sup, sub) } else { (sub, sup) };
                *note = own;
                if other.is_some() {
                    let (sub, sup) = if *top { (other, None) } else { (None, other) };
                    attach(items, sub, sup);
                }
            }
            _ => attach(items, sub, sup),
        }
        Ok(())
    }

    /// One TeX argument.
    fn arg(&mut self) -> Res<Vec<Node>> {
        let tok = self.peek();
        if tok == (K::Char, "{") {
            self.next();
            let r = self.row(CLOSE)?;
            self.next();
            return Ok(r);
        }
        if tok.0 == K::End || matches!(tok.1, "}" | "&" | "\\" | "right" | "end") { return self.fail("err.argument", "missing argument", None); }
        if tok.0 == K::Char && tok.1.as_bytes()[0].is_ascii_digit() {
            self.next();
            return Ok(vec![text(tok.1, "num")]);
        }
        let mut items = vec![];
        self.item(&mut items)?;
        Ok(items)
    }
    fn arg_box(&mut self) -> Res<Box<Node>> { Ok(bx(Row(self.arg()?))) }
    /// An argument that TeX sets smaller.
    fn inside(&mut self) -> Res<Vec<Node>> {
        self.inner += 1;
        let r = self.arg();
        self.inner -= 1;
        r
    }
    fn inside_box(&mut self) -> Res<Box<Node>> { Ok(bx(Row(self.inside()?))) }

    /// Try something; if it fails, go on as if it had not been tried.
    fn attempt(&mut self, f: &mut dyn FnMut(&mut Self) -> Res<Node>) -> Option<Node> {
        let old = (self.i, self.depth, self.optional, self.inner);
        f(self).map_err(|_| (self.i, self.depth, self.optional, self.inner) = old).ok()
    }

    /// \bigl( ... \bigr): brackets with something between them, or None.
    fn sized(&mut self, close: &'static [Key<'static>]) -> Option<Node> {
        let start = self.i;
        if self.unpaired.contains(&start) { return None; }
        let found = self.attempt(&mut |p| {
            let left = p.delimiter()?;
            if left.is_none_or(|c| CLOSERS.contains(c)) { return err("err.delimiter", ""); }
            let body = bx(Row(p.row(close)?));
            p.next();
            let right = p.delimiter()?;
            if right.is_none_or(|c| OPENERS.contains(c)) { return err("err.delimiter", ""); }
            Ok(Fence { left, right, body })
        });
        if found.is_none() { self.unpaired.insert(start); }
        found
    }

    /// An operator whose scripts stand under and over it.
    fn operator(&mut self, base: Node, items: &mut Vec<Node>) -> Res<()> {
        let mut limits = true;
        while self.at(K::Cmd, "limits") || self.at(K::Cmd, "nolimits") { limits = self.next().1 == "limits" }
        items.push(base);
        if !limits || !(self.at(K::Char, "_") || self.at(K::Char, "^")) { return Ok(()); }
        let (under, over) = self.script_pair()?;
        let base = bx(items.pop().unwrap());
        items.push(UnderOver { base, under, over });
        Ok(())
    }

    /// Length as TeX writes it -> 1/18 em.
    fn length(&mut self, braces: bool) -> Res<i32> {
        let s = if braces { self.raw_arg()? } else {
            let mut s = String::new();
            while self.peek().0 == K::Char && self.peek().1.contains(|c: char| c.is_ascii_digit() || ".-".contains(c)) { s += self.next().1 }
            for _ in 0..2 { if self.peek().0 == K::Char { s += self.next().1 } }
            s
        };
        let s = s.replace(' ', "");
        let n = s.trim_end_matches(|c: char| c.is_ascii_alphabetic());
        let unit = match &s[n.len()..] { "em" => 18.0, "ex" => 7.75, "mu" => 1.0, "pt" => 1.8, "cm" => 51.2, "mm" => 5.12, "in" => 130.1, _ => 0.0 };
        Ok((n.parse::<f64>().unwrap_or(0.0) * unit).round().clamp(-720.0, 720.0) as i32)
    }

    /// Text, with $...$ inside it as math.
    fn mixed(&mut self, bold: bool, items: &mut Vec<Node>) -> Res<()> {
        let end = (self.i..self.t.len()).scan(0, |level, i| {
            *level += match (self.t[i].0, self.t[i].1) { (K::Char, "{") => 1, (K::Char, "}") => -1, _ => 0 };
            Some((i, *level))
        }).find(|x| x.1 == 0).map(|x| x.0);
        let math = self.at(K::Char, "{") && end.is_some_and(|e| self.t[self.i..e].iter().any(|t| (t.0, t.1) == (K::Char, "$")));
        if !math {
            let s = self.raw_arg()?;
            if !s.is_empty() { items.push(Text { s, kind: "text", bold }) }
            return Ok(());
        }
        self.next();
        loop {
            let mut s = String::new();
            loop {
                let (kind, v) = self.peek_raw();
                match (kind, v) {
                    (K::Char, "$" | "}") | (K::End, _) => break,
                    (K::Cmd, "%" | "&" | "#" | "$" | "_" | "{" | "}") => s.push_str(v),
                    (K::Cmd, _) => if look(&SPACE, v).is_some() { s.push(' ') } else if let Some(c) = command(v) { s.push(c) },
                    (_, "~") => s.push(' '),
                    (_, "{") => {}
                    _ => s.push_str(v),
                }
                self.i += 1;
            }
            if !s.is_empty() { items.push(Text { s, kind: "text", bold }) }
            if self.next().1 != "$" { return Ok(()); }
            items.extend(self.row(&[(K::Char, "$")])?);
            self.next();
        }
    }

    /// Argument as source text (for \text and names).
    fn raw_arg(&mut self) -> Res<String> {
        if !self.at(K::Char, "{") { return Ok(self.next().1.into()); }
        self.next();
        let (mut out, mut level) = (String::new(), 1);
        loop {
            let (kind, v) = self.peek_raw();
            self.i += 1;
            match (kind, v) {
                (K::End, _) => return self.fail("err.incomplete", "missing }", None),
                (K::Char, "{") => level += 1,
                (K::Char, "}") => { level -= 1; if level == 0 { return Ok(out); } }
                (K::Cmd, "%" | "&" | "#" | "$" | "_" | "{" | "}") => out.push_str(v),
                (K::Cmd, _) => if look(&SPACE, v).is_some() { out.push(' ') } else if let Some(c) = command(v) { out.push(c) },
                (_, "$") => {}
                (_, "~") => out.push(' '),
                _ => out.push_str(v),
            }
        }
    }

    fn option(&mut self) -> Res<Option<Vec<Node>>> {
        if !self.at(K::Char, "[") { return Ok(None); }
        self.next();
        let outer = std::mem::replace(&mut self.optional, true);
        let r = self.row(&[(K::Char, "]")])?;
        self.optional = outer;
        self.next();
        Ok(Some(r))
    }

    fn delimiter(&mut self) -> Res<Option<char>> {
        let (kind, v) = self.next();
        let c = v.chars().next();
        match (kind, v) {
            (K::Char, ".") => return Ok(None),
            (K::Char, "<") => return Ok(Some('⟨')),
            (K::Char, ">") => return Ok(Some('⟩')),
            (K::Char, "(" | ")" | "[" | "]" | "|" | "/") | (K::Cmd, "{" | "}") => return Ok(c),
            (K::Cmd, "|") => return Ok(Some('‖')),
            (K::Cmd, "backslash") => return Ok(Some('\\')),
            (K::Cmd, _) => if let Some(c) = command(v).filter(|c| OPENERS.contains(*c) || CLOSERS.contains(*c) || "|‖↑↓⇑⇓↕⇕".contains(*c)) { return Ok(Some(c)); },
            _ => {}
        }
        self.i -= 1;
        self.fail("err.delimiter", "unknown bracket: %s", Some(v))
    }

    fn command(&mut self, v: &'a str, items: &mut Vec<Node>) -> Res<()> {
        if let Some(factor) = look(&SIZES, v) { // holds to the end of the group
            let body = self.rest()?;
            if !body.is_empty() { items.push(Size { body: bx(Row(body)), factor }) }
            return Ok(());
        }
        if let Some(op) = look(&BIG, v) {
            let mut limits = !INTEGRALS.contains(op);
            while self.at(K::Cmd, "limits") || self.at(K::Cmd, "nolimits") { limits = self.next().1 == "limits" }
            items.push(BigOp { op, sub: None, sup: None, body: None, limits });
            return Ok(());
        }
        if v == "dots" { // low between commas, centred between operations
            let next = self.peek();
            let c = match next.0 { K::Char => next.1.chars().next(), K::Cmd => command(next.1).or(look(&BIG, next.1)), _ => None };
            items.push(ch(if c.is_some_and(|c| c == '-' || c != ':' && is_relation(c) || is_binary(c) && c != '/' || BIGOPS.contains(c)) { '⋯' } else { '…' }));
            return Ok(());
        }
        if let Some(close) = look(&SIZED, v) {
            if let Some(n) = self.sized(close) { items.push(n) }
            return Ok(());
        }
        if let Some(c) = command(v) { items.push(ch(c)); return Ok(()); }
        if let Some(w) = look(&SPACE, v) { items.push(Space(w)); return Ok(()); }
        if v == "overline" {
            let base = self.arg_box()?;
            items.push(Accent { kind: if one(&base) { "line" } else { "bar" }, base, under: false });
            return Ok(());
        }
        if let Some(kind) = look(&ACC, v) {
            let base = self.arg_box()?;
            if let Some(c) = MARKED.iter().find(|m| m.1 == v && base.items() == [Space(3)]).map(|m| m.0) { items.push(ch(c)); return Ok(()); }
            items.push(Accent { base, kind, under: false }); return Ok(()); }
        if let Some(kind) = look(&UACC, v) { let base = self.arg_box()?; items.push(Accent { base, kind, under: true }); return Ok(()); }
        match v {
            "|" => items.push(ch('‖')),
            "{" | "}" | "%" | "&" | "#" | "$" | "_" => items.push(ch(v.chars().next().unwrap())),
            "normalsize" => { let r = self.rest()?; items.extend(r) }
            "placeholder" => {
                let inside = if self.at(K::Char, "{") { self.arg()? } else { vec![] };
                if inside.is_empty() { items.push(ch('□')) } else { items.extend(inside) }
            }
            "differentialD" => items.push(ch('d')),
            "exponentialE" => items.push(Ch('e', "up")),
            "imaginaryI" => items.push(Ch('i', "up")),
            "frac" | "dfrac" | "cfrac" | "tfrac" | "sfrac" | "nicefrac" | "binom" | "dbinom" | "tbinom" => {
                let kind = match v { "dfrac" | "cfrac" if self.inner > 0 => "big", "tfrac" => "small", "sfrac" | "nicefrac" => "slash", "binom" | "dbinom" | "tbinom" => "binom", _ => "" };
                let num = self.inside_box()?;
                items.push(Frac { num, den: self.inside_box()?, kind });
            }
            "genfrac" => {
                let side = |p: &mut Self| -> Res<Option<char>> { Ok(p.raw_arg()?.chars().next().filter(|c| *c != '.')) };
                let (left, right) = (side(self)?, side(self)?);
                let bare = self.raw_arg()?.trim_start().starts_with('0');
                self.raw_arg()?;
                let (num, den) = (self.inside_box()?, self.inside_box()?);
                items.push(match (bare, left, right) {
                    (true, Some('('), Some(')')) => Frac { num, den, kind: "binom" },
                    (true, None, None) => Stack { rows: vec![*num, *den], align: "c" },
                    (_, None, None) => Frac { num, den, kind: "" },
                    _ => Fence { left, right, body: bx(Row(vec![if bare { Stack { rows: vec![*num, *den], align: "c" } } else { Frac { num, den, kind: "" } }])) },
                });
            }
            "root" => {
                let index = Some(bx(Row(self.row(&[(K::Cmd, "of")])?)));
                self.next();
                items.push(Root { body: self.arg_box()?, index });
            }
            "prescript" => {
                let sup = some(Row(self.inside()?)).filter(|n| !n.is_empty());
                let sub = some(Row(self.inside()?)).filter(|n| !n.is_empty());
                let base = self.arg_box()?.into_simple();
                items.push(if sub.is_some() || sup.is_some() { script(base, sub, sup, true) } else { base });
            }
            "bra" | "ket" | "braket" | "abs" | "norm" => {
                let (left, right) = match v { "bra" => ('⟨', '|'), "ket" => ('|', '⟩'), "braket" => ('⟨', '⟩'), "abs" => ('|', '|'), _ => ('‖', '‖') };
                let mut body = self.arg()?;
                if v == "braket" { for n in &mut body { if *n == ch('|') { *n = Mid('|') } } }
                items.push(Fence { left: Some(left), right: Some(right), body: bx(Row(body)) });
            }
            "sqrt" => {
                let index = self.option()?.map(|r| bx(Row(r)));
                items.push(Root { body: self.arg_box()?, index });
            }
            "overbrace" | "underbrace" | "overbracket" | "underbracket" =>
                items.push(Brace { body: self.arg_box()?, note: None, top: v.starts_with('o'), square: v.ends_with("et") }),
            "left" | "mleft" => {
                let left = self.delimiter()?;
                let body = bx(Row(self.fence_body()?));
                items.push(Fence { left, right: self.delimiter()?, body });
            }
            "overset" | "stackrel" => { let over = some(Row(self.arg()?)); items.push(UnderOver { base: self.arg_box()?, under: None, over }) }
            "underset" => { let under = some(Row(self.arg()?)); items.push(UnderOver { base: self.arg_box()?, under, over: None }) }
            "xrightarrow" | "xleftarrow" | "xleftrightarrow" | "xrightleftharpoons" | "xRightarrow" | "xLeftarrow" | "xLeftrightarrow"
            | "xhookrightarrow" | "xhookleftarrow" | "xmapsto" => {
                let under = self.option()?.map(|r| bx(Row(r)));
                let base = match v { "xrightarrow" => '⟶', "xleftarrow" => '⟵', "xleftrightarrow" => '⟷', "xRightarrow" => '⟹', "xLeftarrow" => '⟸',
                    "xLeftrightarrow" => '⟺', "xhookrightarrow" => '↪', "xhookleftarrow" => '↩', "xmapsto" => '↦', _ => '⇌' };
                items.push(UnderOver { base: bx(ch(base)), under, over: some(Row(self.arg()?)) });
            }
            "bf" | "it" | "cal" | "rm" if v != "rm" || !self.at(K::Char, "{") => { // old commands: the rest of the group
                for n in self.rest()? {
                    items.push(match (v, &n) {
                        ("cal", Ch(c, _)) => ch(alphabet("cal", *c)),
                        _ => restyle(&n, match v { "bf" => "b", "it" => "it", "rm" => "up", _ => "" }),
                    });
                }
            }
            "mathop" => {
                let body = self.arg()?;
                let word: Option<String> = body.iter().map(|n| match n { Ch(c, "up") => Some(c.to_string()), Text { s, .. } => Some(s.clone()), Space(_) => Some(" ".into()), _ => None }).collect();
                self.operator(word.map_or(Row(body).into_simple(), |w| text(w, "func")), items)?;
            }
            "operatorname*" => { let s = self.raw_arg()?; self.operator(text(s, "func"), items)? }
            "injlim" | "projlim" | "varinjlim" | "varprojlim" => self.operator(text(if v.contains("inj") { "inj lim" } else { "proj lim" }, "func"), items)?,
            _ if listed(TEXTCMD, v) => self.textual(v, items)?,
            "mathbf" | "boldsymbol" | "bm" | "pmb" | "mathbfit" | "mathit" | "mathnormal" | "bold" => {
                let style = match v { "mathbf" | "bold" => "b", "mathit" => "it", "mathnormal" => "", _ => "bi" };
                for n in self.arg()? { items.extend(restyle(&n, style).into_items()) }
            }
            "mathbb" | "Bbb" | "mathcal" | "mathfrak" | "mathscr" => {
                let name = match v { "mathbb" | "Bbb" => "bb", "mathfrak" => "frak", _ => "cal" };
                items.extend(self.raw_arg()?.chars().filter(|c| !c.is_whitespace()).map(|c| ch(alphabet(name, c))));
            }
            "boxed" | "fbox" => items.push(Boxed(self.arg_box()?)),
            "cancel" | "bcancel" | "xcancel" | "sout" => {
                let kind = match v { "cancel" => "up", "bcancel" => "down", "xcancel" => "x", _ => "h" };
                items.push(Strike { body: self.arg_box()?, kind });
            }
            "not" => {
                let mut inside = vec![];
                self.item(&mut inside)?;
                let n = if inside.is_empty() { ch('/') } else { inside.swap_remove(0) };
                items.push(match n.as_ch().and_then(negate) { Some(c) => ch(c), None => Strike { body: bx(n), kind: "up" } });
            }
            "limsup" | "varlimsup" => items.push(text("lim sup", "func")),
            "liminf" | "varliminf" => items.push(text("lim inf", "func")),
            _ if listed(FUNCTIONS, v) => items.push(text(v, "func")),
            "bmod" => items.push(text(" mod ", "text")),
            "pmod" | "pod" => {
                let mut body = if v == "pmod" { vec![text("mod ", "text")] } else { vec![] };
                body.extend(self.arg()?);
                items.push(Fence { left: Some('('), right: Some(')'), body: bx(Row(body)) });
            }
            "begin" => self.environment(items)?,
            "substack" => {
                if !self.at(K::Char, "{") { return self.fail("err.argument", "missing argument", None); }
                self.next();
                let rows = self.grid(CLOSE)?.into_iter().map(|mut r| r.swap_remove(0)).collect();
                self.next();
                items.push(Stack { rows, align: "c" });
            }
            "phantom" | "hphantom" => { // as much space as letters usually take
                fn width(n: &Node) -> i32 {
                    let mut sum = match n { Ch(c, _) if is_binary(*c) || is_relation(*c) => 22, Ch(..) => 10, Text { s, .. } => 9 * s.chars().count() as i32, Space(w) => *w, _ => 0 };
                    n.map(&mut |k| { sum += width(k); empty() });
                    sum
                }
                let w = width(&Row(self.arg()?)).clamp(0, 720);
                if w > 0 { items.push(Space(w)) }
            }
            "hspace" => { let w = self.length(true)?; items.push(Space(w)) }
            "mspace" => { let w = self.length(true)?; items.push(Space(w)) }
            "kern" | "mkern" | "hskip" | "mskip" => { let w = self.length(false)?; items.push(Space(w)) }
            "tag" => { let s = self.raw_arg()?; items.extend([Space(36), text(format!("({s})"), "text")]) }
            "colon" => items.push(ch(':')),
            "vphantom" | "label" | "vspace" => { self.raw_arg()?; }
            "textcolor" => { let colour = self.colour()?; items.push(Color { body: self.arg_box()?, colour }) }
            "color" => { // the rest of the group
                let colour = self.colour()?;
                let body = bx(Row(self.rest()?));
                items.push(Color { body, colour });
            }
            "href" => { self.raw_arg()?; let r = self.arg()?; items.extend(r) }
            "(" | ")" | "[" | "]" => {}
            _ if listed(IGNORE, v) => {}
            _ => {
                self.i -= 1;
                return self.fail("err.command", "unknown command: %s", Some(&format!("\\{v}")));
            }
        }
        Ok(())
    }

    /// [model]{value} -> RRGGBB
    fn colour(&mut self) -> Res<String> {
        let mut model = String::new();
        if self.at(K::Char, "[") {
            self.next();
            loop { match self.next().1 { "]" | "" => break, s => model.push_str(s) } }
        }
        let value = self.raw_arg()?.replace(' ', "");
        let hex = value.trim_start_matches('#').to_uppercase();
        if (model == "HTML" || value.starts_with('#')) && hex.len() == 6 && hex.bytes().all(|b| b.is_ascii_hexdigit()) { return Ok(hex); }
        if model.eq_ignore_ascii_case("rgb") {
            let scale = if model == "rgb" { 255.0 } else { 1.0 };
            let parts: Vec<f64> = value.split(',').filter_map(|x| x.parse::<f64>().ok()).map(|x| (x * scale).round_ties_even()).collect();
            if parts.len() == 3 && value.split(',').count() == 3 && parts.iter().all(|x| (0.0..=255.0).contains(x)) {
                return Ok(parts.iter().map(|x| format!("{:02X}", *x as u8)).collect());
            }
        }
        if let Some(c) = look(&COLOURS, value.as_str()) { return Ok(c.into()); }
        self.fail("err.colour", "unknown colour: %s", Some(&value))
    }

    fn textual(&mut self, v: &str, items: &mut Vec<Node>) -> Res<()> {
        let save = self.i;
        let s = self.raw_arg()?;
        let math = matches!(v, "mathrm" | "rm");
        if v == "operatorname" { items.push(text(s, "func")) }
        else if math && s.chars().count() == 1 && all_alpha(&s) { items.push(Ch(s.chars().next().unwrap(), "up")) }
        else if s.is_empty() || math && !(all_alpha(&s) && !s.chars().any(is_greek)) {
            self.i = save; // contains real math: keep the contents
            for n in self.arg()? { items.push(restyle(&n, "up")) }
        } else if math && v != "rm" && listed(FUNCTIONS, &s) { items.push(text(s, "func")) }
        else if math { items.push(text(s, "text")) }
        else { self.i = save; self.mixed(v == "textbf", items)? }
        Ok(())
    }

    fn fence_body(&mut self) -> Res<Vec<Node>> {
        let mut items = vec![];
        loop {
            items.extend(self.row(&[(K::Cmd, "right"), (K::Cmd, "mright"), (K::Cmd, "middle")])?);
            if self.next().1 != "middle" { return Ok(items); }
            items.extend(self.delimiter()?.map(Mid));
        }
    }

    fn grid(&mut self, stop: &[Key]) -> Res<Vec<Vec<Node>>> { Ok(self.lined_grid(stop)?.0) }

    /// Rows, and the number of lines above each and below the last.
    fn lined_grid(&mut self, stop: &[Key]) -> Res<(Vec<Vec<Node>>, Vec<u8>)> {
        let ends: Vec<Key> = [(K::Char, "&"), (K::Cmd, "\\"), (K::Cmd, "cr")].iter().chain(stop).copied().collect();
        let (mut rows, mut row, mut lines): (Vec<Vec<Node>>, Vec<Node>, Vec<u8>) = (vec![], vec![], vec![0]);
        loop {
            while row.is_empty() && self.peek().0 == K::Cmd && matches!(self.peek().1, "hline" | "toprule" | "midrule" | "bottomrule" | "cline") {
                if self.next().1 == "cline" { self.raw_arg()?; } else { let n = lines.last_mut().unwrap(); *n = n.saturating_add(1) }
            }
            row.push(Row(self.row(&ends)?));
            let tok = self.peek();
            if stop.contains(&tok) {
                if rows.is_empty() || row.iter().any(|c| !c.is_empty()) { rows.push(row); lines.push(0) }
                self.padding = self.padding.saturating_add(padding(&rows));
                if self.padding > MAX_PADDING { return self.fail("err.toolarge", "the equation is too large", None); }
                return Ok((rows, lines));
            }
            self.next();
            if tok.0 != K::Char {
                if self.at(K::Char, "[") { while !matches!(self.next().1, "]" | "") {} }
                rows.push(std::mem::take(&mut row));
                lines.push(0);
            }
        }
    }

    /// The argument of array: letters, lines, and column forms such as p{3cm} and *{3}{c}.
    fn columns(&mut self, cols: &mut Vec<char>, v: &mut Vec<u8>) -> Res<()> {
        if !self.at(K::Char, "{") { return self.fail("err.argument", "missing argument", None); }
        self.next();
        loop {
            match self.next().1 {
                "}" => return Ok(()),
                "" => return self.fail("err.incomplete", "missing }", None),
                "|" => { let n = v.last_mut().unwrap(); *n = n.saturating_add(1) }
                c @ ("l" | "c" | "r" | "p" | "m" | "b") => {
                    if "pmb".contains(c) { self.raw_arg()?; }
                    cols.push(if "pmb".contains(c) { 'l' } else { c.chars().next().unwrap() });
                    v.push(0);
                }
                "@" | "!" | ">" | "<" => { self.raw_arg()?; }
                "*" => {
                    let n = self.raw_arg()?.trim().parse::<usize>().unwrap_or(1).min(50);
                    let start = self.i;
                    self.deeper()?;
                    for _ in 0..n {
                        let before = (cols.len(), v.last().copied());
                        self.i = start;
                        self.columns(cols, v)?;
                        if cols.len() > 200 { return self.fail("err.deep", "formula nested too deeply", None); }
                        if before == (cols.len(), v.last().copied()) { break; }
                    }
                    self.depth -= 1;
                }
                _ => {}
            }
        }
    }

    fn environment(&mut self, items: &mut Vec<Node>) -> Res<()> {
        let name = self.raw_arg()?;
        let (mut cols, mut v): (Vec<char>, Vec<u8>) = (vec![], vec![0]);
        if name.starts_with("alignat") || name == "alignedat" { if name == "alignedat" { self.option()?; } self.raw_arg()?; }
        if name == "array" { self.option()?; self.columns(&mut cols, &mut v)? }
        let pair = look(&MATRIX, name.as_str());
        if pair.is_none() && !listed(ALIGNED, &name) && !listed(GATHER, &name) && !listed(WRAP, &name) && !listed(CASES, &name) {
            return self.fail("err.environment", "unknown environment: %s", Some(&name));
        }
        let small = !listed(ALIGNED, &name) && !listed(GATHER, &name) && !listed(WRAP, &name) && name != "dcases";
        self.inner += small as usize;
        let (mut rows, h) = self.lined_grid(&[(K::Cmd, "end")])?;
        self.inner -= small as usize;
        self.next();
        if self.raw_arg()? != name { return self.fail("err.end", "\\end does not match \\begin{%s}", Some(&name)); }
        if let Some(pair) = pair {
            let (n, mut align, mut grid) = (rows.iter().map(Vec::len).max().unwrap_or(0), "c", None);
            cols.resize(n, 'c');
            v.resize(n + 1, 0);
            if cols.iter().all(|c| *c == cols[0]) { align = word(&cols[0].to_string()).unwrap_or("c") }
            let g = Grid { kind: if name == "smallmatrix" { "small" } else { "" }, cols, v, h };
            if g.lined() || !g.kind.is_empty() || g.cols.iter().any(|c| *c != g.cols[0]) { grid = Some(Box::new(g)) }
            let m = Matrix { rows, align, grid };
            items.push(if pair.is_empty() { m } else { Fence { left: at(pair, 0), right: at(pair, 1), body: bx(Row(vec![m])) } });
        } else if listed(CASES, &name) {
            if name != "cases" { // these set their fractions in full size
                for f in rows.iter_mut().flatten().flat_map(|c| match c { Row(items) => items.iter_mut().collect(), c => vec![c] }) {
                    if let Frac { kind: kind @ "", .. } = f { *kind = "big" }
                }
            }
            let inner = if rows.iter().any(|r| r.len() > 1) { Matrix { rows, align: "l", grid: None } }
                else { Stack { rows: rows.iter_mut().map(|r| r.swap_remove(0)).collect(), align: "l" } };
            let (left, right) = if name == "rcases" { (None, Some('}')) } else { (Some('{'), None) };
            items.push(Fence { left, right, body: bx(Row(vec![inner])) });
        } else if listed(WRAP, &name) {
            items.extend(rows.swap_remove(0).swap_remove(0).into_items());
        } else {
            let n = lines(rows, if listed(GATHER, &name) { "c" } else if name.starts_with("eqn") { "=" } else { "" });
            if let Row(line) = n { items.extend(line) } else { items.push(n) }
        }
        Ok(())
    }
}

/// Lines of aligned or centred equations as one node; a single line stays a Row.  align "": find out.
fn lines(mut rows: Vec<Vec<Node>>, align: &'static str) -> Node {
    if rows.len() == 1 { return joined(rows).pop().unwrap(); }
    if !align.is_empty() { return Stack { rows: joined(rows), align }; }
    if rows.iter().all(|r| r.len() > 1 && r[0].is_empty()) && rows.iter().all(|r| r.len() == 2) { return Stack { rows: joined(rows), align: "l" }; }
    // Usually the lines meet at their first relation; anything else needs its columns kept.
    let n = rows.iter().map(Vec::len).max().unwrap_or(0);
    let usual = n <= 2 && rows.iter().all(|r| {
        let line = Row(r.iter().flat_map(|c| c.items().to_vec()).collect());
        split_relation(&line).0.items() == r[0].items()
    });
    if usual { return Stack { rows: joined(rows), align: "=" }; }
    for r in &mut rows { r.resize(n, empty()) }
    let grid = Grid { kind: "aligned", cols: (0..n).map(|i| if i % 2 == 0 { 'r' } else { 'l' }).collect(), v: vec![0; n + 1], h: vec![0; rows.len() + 1] };
    Matrix { rows, align: "c", grid: Some(Box::new(grid)) }
}

fn joined(rows: Vec<Vec<Node>>) -> Vec<Node> {
    rows.into_iter().map(|r| Row(r.into_iter().flat_map(Node::into_items).collect())).collect()
}

/// {}_a^b X is TeX's way to write scripts on the left of X.
fn join_prescripts(items: Vec<Node>) -> Vec<Node> {
    let mut out: Vec<Node> = vec![];
    for n in items {
        let fits = match &n {
            Ch(c, _) => !(is_relation(*c) || is_binary(*c) || OPENERS.contains(*c) || CLOSERS.contains(*c) || ",;".contains(*c)),
            Text { .. } | Script { .. } | Fence { .. } | Accent { .. } => true,
            _ => false,
        };
        if !fits || !matches!(out.last(), Some(Script { base: Some(b), pre: false, .. }) if b.is_empty()) { out.push(n); continue; }
        let Some(Script { sub, sup, .. }) = out.pop() else { unreachable!() };
        out.push(match n {
            Script { base: Some(b), sub: s, sup: t, pre } => script(script(*b, sub, sup, true), s, t, pre),
            n => script(n, sub, sup, true),
        });
    }
    out
}

pub fn restyle(n: &Node, style: &'static str) -> Node {
    match n {
        Text { s, kind: "num", .. } if style == "b" || style == "bi" =>
            Row(s.chars().map(|c| Ch(c, if c.is_ascii_digit() { "b" } else { "" })).collect()),
        Row(i) => Row(i.iter().map(|k| restyle(k, style)).collect()),
        Ch(c, _) if is_alpha(*c) => Ch(*c, style),
        Script { base: Some(b), sub, sup, pre } => script(restyle(b.simple(), style), sub.clone(), sup.clone(), *pre),
        n => n.clone(),
    }
}

/// Whether scripts can follow it without braces; behind other scripts they would be too many.
fn carries(n: &Node) -> bool {
    match n {
        Script { base, pre: true, .. } => base.as_ref().is_none_or(|b| carries(b.simple())),
        Ch('°', _) => false,            // a superscript itself
        n => matches!(n, Ch(..) | Text { .. } | Fence { .. } | Size { .. } | Accent { .. }),
    }
}

/// Formula without surrounding $, \[ \], [tex] [/tex] ...
pub fn unwrap(src: &str) -> &str {
    let s = src.trim();
    for (a, b) in [("[tex]", "[/tex]"), ("[latex]", "[/latex]"), ("$$", "$$"), ("\\[", "\\]"), ("\\(", "\\)"), ("$", "$")] {
        if s.len() >= a.len() + b.len() && s.is_char_boundary(a.len()) && s.is_char_boundary(s.len() - b.len())
            && s[..a.len()].eq_ignore_ascii_case(a) && s[s.len() - b.len()..].eq_ignore_ascii_case(b) { return &s[a.len()..s.len() - b.len()]; }
    }
    s
}

/// LaTeX math -> equation tree (always a Row).
pub fn from_latex(src: &str) -> Res<Node> {
    let src = unwrap(src);
    let mut p = Parser { t: tokens(src), len: src.chars().count(), i: 0, depth: 0, optional: false, inner: 0, unpaired: HashSet::new(), padding: 0 };
    let rows = p.grid(END)?;
    let align = if rows.iter().any(|r| r.len() > 1) { "" } else { "l" };
    Ok(sizes(&match lines(rows, align) { n @ Row(_) => n, n => Row(vec![n]) }, 1.0, true))
}

/// LaTeX's \large and so on are fixed sizes, those of a tree are relative to what is around them.
fn sizes(n: &Node, around: f64, relative: bool) -> Node {
    let Size { body, factor } = n else { return n.map(&mut |n| sizes(n, around, relative)) };
    if relative { Size { body: bx(sizes(body, *factor, relative)), factor: factor / around } }
    else { Size { body: bx(sizes(body, factor * around, relative)), factor: factor * around } }
}

// ------------------------------------------------------------- writer

/// Split a line in front of its first relation sign.
pub fn split_relation(row: &Node) -> (Node, Node) {
    let items = row.items();
    let i = items.iter().position(|n| n.as_ch().is_some_and(|c| c != ':' && is_relation(c))).unwrap_or(items.len());
    (Row(items[..i].to_vec()), Row(items[i..].to_vec()))
}

fn name(c: char) -> Option<String> {
    Some(match c {
        '%' | '&' | '#' | '$' | '_' | '{' | '}' => format!("\\{c}"),
        '‖' => "\\|".into(),
        '−' => "-".into(),
        '·' => "\\cdot".into(),
        '°' => "^{\\circ}".into(),
        '|' | '[' | ']' => c.into(),
        '\u{20db}' => "\\dddot{}".into(),
        '\\' => "\\backslash".into(),
        '^' | '~' => format!("\\{}{{\\,}}", look(&MARKED, c)?),
        '∐' | '∑' | '∏' | '⋃' | '⋂' | '⨁' | '⨂' => big_name(c)?,
        _ => match command_for(c) {
            Some(n) => format!("\\{n}"),
            None => format!("\\not{}", name(unnegate(c)?).filter(|n| n.starts_with('\\'))?),
        },
    })
}
fn big_name(c: char) -> Option<String> {
    let c = match c { '∪' => '⋃', '∩' => '⋂', c => c };
    BIG.iter().find(|b| b.1 == c).map(|b| format!("\\{}", b.0))
}
/// A bracket after \left, \middle or \right; None if TeX does not take the character there.
fn bracket(c: char) -> Option<String> {
    if "()[]|/<>".contains(c) { return Some(c.into()); }
    if c == '\\' || c == '‖' || OPENERS.contains(c) || CLOSERS.contains(c) || "↑↓⇑⇓↕⇕".contains(c) { name(c) } else { None }
}
fn ends_with_command(s: &str) -> bool {
    let word = s.trim_end_matches(|c: char| c.is_ascii_alphabetic());
    word.len() < s.len() && word.ends_with('\\')
}

fn row(node: &Node) -> String {
    let (mut out, mut previous): (String, Option<&Node>) = (String::new(), None);
    let (items, mut i, mut open) = (node.items(), 0, false); // open: a letter would become part of the last command
    while i < items.len() {
        let n = &items[i];
        // Neighbours of one style share a command.
        let word = |n: &Node| match n { Ch(c, s @ ("b" | "it")) if c.is_ascii_alphabetic() || *s == "b" && c.is_ascii_digit() => Some((*c, *s)), _ => None };
        let run: String = word(n).map_or(String::new(), |(_, s)| items[i..].iter().map_while(|n| word(n).filter(|w| w.1 == s).map(|w| w.0)).collect());
        i += run.len().max(1);
        let mut s = if run.len() > 1 { format!("\\math{}{{{run}}}", if matches!(n, Ch(_, "b")) { "bf" } else { "it" }) } else { write(n) };
        if n.as_ch().is_some_and(|c| "+−-±∓".contains(c)) && previous.is_none_or(|p| p.as_ch().is_some_and(|c|
            is_relation(c) || is_binary(c) || OPENERS.contains(c) || ",;".contains(c))) { s = s.trim().into() } // a sign, not an operation
        if !matches!(n, Space(_)) { previous = Some(n) }
        if s.is_empty() { continue; }
        if open && s.starts_with(is_alpha) { out.push(' ') }
        // Two superscripts in a row need something between them.
        if matches!(n.as_ch(), Some('°' | '\'')) && (out.ends_with('}') || !s.starts_with('\'') && out.ends_with('\'')) { out.push_str("{}") }
        open = ends_with_command(&s);
        out.push_str(&s);
    }
    out
}
fn opt_row(n: &Opt) -> String { n.as_ref().map_or(String::new(), |n| row(n)) }
fn group(n: &Node) -> String { format!("{{{}}}", row(n)) }
/// Lines of a table.  Behind \\ a bracket would be a distance and a star another command; behind \begin{aligned}, a place.
fn lines_of(lines: impl Iterator<Item = String>, first: bool) -> String {
    lines.enumerate().map(|(i, l)| if (i > 0 || first) && l.starts_with(['[', '*']) { format!("{{}}{l}") } else { l }).collect::<Vec<_>>().join(" \\\\ ")
}
fn cells(r: &[Node]) -> String { r.iter().map(|c| row(c).trim().to_string()).collect::<Vec<_>>().join(" & ") }
fn table(rows: &[Vec<Node>], name: &str, arg: &str) -> String {
    let body = lines_of(rows.iter().map(|r| cells(r)), matches!(name, "aligned" | "gathered"));
    format!("\\begin{{{name}}}{arg}{body}\\end{{{name}}}")
}
fn matrix(rows: &[Vec<Node>], align: &str, grid: &Option<Box<Grid>>, name: &str) -> String {
    if let Some(g) = grid {
        if g.kind == "aligned" { return table(rows, "aligned", ""); }
        if g.kind == "small" { return table(rows, "smallmatrix", ""); }
        let bars = |i: usize| "|".repeat(g.v.get(i).copied().unwrap_or(0) as usize);
        let spec: String = g.cols.iter().enumerate().map(|(i, c)| format!("{}{c}", bars(i))).collect::<String>() + &bars(g.cols.len());
        let line = |i: usize| "\\hline ".repeat(g.h.get(i).copied().unwrap_or(0) as usize);
        let body = lines_of(rows.iter().enumerate().map(|(i, r)| line(i) + &cells(r)), false);
        let last = line(rows.len());
        return format!("\\begin{{array}}{{{spec}}}{body}{}\\end{{array}}", if last.is_empty() { last } else { format!(" \\\\ {}", last.trim()) });
    }
    if matches!(align, "l" | "r") && name == "matrix" {
        return table(rows, "array", &format!("{{{}}}", align.repeat(rows.iter().map(Vec::len).max().unwrap_or(1))));
    }
    table(rows, name, "")
}

/// Lines under an operator are set closer than others.
fn low_group(n: &Node) -> String {
    match n.simple() {
        Stack { rows, align: "c" } => format!("{{\\substack{{{}}}}}", lines_of(rows.iter().map(|r| row(r).trim().to_string()), false)),
        _ => group(n),
    }
}
fn scripts(sub: &Opt, sup: &Opt) -> String {
    let mut out = sub.as_ref().map_or(String::new(), |n| format!("_{}", low_group(n)));
    if let Some(sup) = sup {
        let items = sup.items();
        let k = items.iter().take_while(|n| is_primes(n)).count();
        let count: usize = items[..k].iter().filter_map(Node::as_ch).filter_map(|c| index(PRIMES, c)).map(|i| i + 1).sum();
        if count > 0 && k == items.len() { return "'".repeat(count) + &out; }
        out.push_str(&format!("^{{{}{}{}}}", "\\prime".repeat(count), if count > 0 { " " } else { "" }, row(&Row(items[k..].to_vec()))));
    }
    out
}

fn accent(base: &Node, kind: &str, under: bool) -> String {
    let (single, body) = (one(base), group(base));
    if kind == "dbar" {
        let word = if under { "\\underline" } else { "\\overline" };
        return format!("{word}{{{word}{body}}}");
    }
    let table: &[(&str, &str)] = if under { &UACC } else { &ACC };
    let names: Vec<&str> = table.iter().filter(|a| a.1 == kind).map(|a| a.0).collect();
    if let Some(first) = names.first() {
        if kind == "bar" && !under { return format!("\\{}{body}", if single { "bar" } else { "overline" }); }
        let wide = names.iter().find(|n| !single && (n.starts_with("wide") || n.starts_with("over")));
        return format!("\\{}{body}", wide.unwrap_or(first));
    }
    let mark = match kind {
        "dot" => "\\cdot".into(), "ddot" => "\\cdot\\cdot".into(), "dddot" => "\\cdots".into(), "ddddot" => "\\cdots\\cdot".into(),
        "tilde" => "\\sim".into(), "arc" => "\\frown".into(), "smile" => "\\smile".into(), "lharpoon" => "\\leftharpoonup".into(),
        "harpoon" => "\\rightharpoonup".into(), "joint" => "-".into(), "hat" => "\\wedge".into(),
        k => { let m = look(&MARKS, k).unwrap_or("˙"); m.chars().next().and_then(name).unwrap_or(m.into()) }
    };
    format!("\\{}{{{mark}}}{body}", if under { "underset" } else { "overset" })
}

/// Words of an equation as LaTeX text: whatever a document has there, it is never read as commands.
fn plain(s: &str) -> String {
    let mut t = String::with_capacity(s.len());
    for c in s.chars() {
        match c { '\\' | '^' => {} '~' => t.push(' '), '%' | '&' | '#' | '$' | '_' | '{' | '}' => { t.push('\\'); t.push(c) } _ => t.push(c) }
    }
    t
}

fn write(n: &Node) -> String {
    match n {
        Row(_) => group(n),
        Mid(c) => bracket(*c).map_or_else(|| write(&ch(*c)), |d| format!("\\middle{d} ")),
        Ch(c, style) => {
            // Signs that other programs use for ones that LaTeX has.
            let c = &match *c { '⟂' => '⊥', '▫' | '◻' | '◽' => '□', '▪' | '◼' | '◾' => '■', '⋄' => '◊', '⪯' => '≼', '⪰' => '≽', '▴' => '▲', '▾' => '▼', '▵' => '△', '▿' => '▽', '⊧' => '⊨', '♡' => '♥', '♢' => '♦', '⁎' => '∗', '⁄' => '/', c => c };
            if let Some((a, l)) = alpha_of(*c).filter(|_| name(*c).is_none()) { return format!("\\math{a}{{{l}}}"); }
            let mut s = name(*c).unwrap_or(c.to_string());
            if s == "\\backslash" { s = "\\backslash".into() }
            else if is_relation(*c) && !s.starts_with('\\') && *c != ':' || "+−-".contains(*c) { s = format!(" {s} ") }
            else if *c == ',' { s = ", ".into() }
            if c.is_ascii_digit() && matches!(*style, "b" | "bi") { return format!("\\mathbf{{{c}}}"); }
            if !style.is_empty() && is_alpha(*c) {
                let w = match *style { "b" => "mathbf", "bi" => "boldsymbol", "it" => "mathit", _ => "mathrm" };
                return format!("\\{w}{{{s}}}");
            }
            s
        }
        Text { s, kind: "num", .. } if is_digits(s) => s.replace(',', "{,}"),
        Text { s, kind: "num", .. } => row(&Row(s.chars().map(|c| if c.is_numeric() || ".,".contains(c) { text(c, "num") } else { ch(c) }).collect())),
        Text { s, kind: "func", .. } => {
            let name = match s.as_str() { "lim sup" => "limsup", "lim inf" => "liminf", s => s };
            if listed(FUNCTIONS, name) && !listed(NOT_TEX, name) { format!("\\{name}") } else { format!("\\operatorname{{{}}}", plain(s.trim()).replace(' ', "\\,")) }
        }
        Text { s, bold, .. } => {
            let (mut t, open) = (String::new(), format!("\\{}{{", if *bold { "textbf" } else { "text" }));
            for c in s.chars() {
                // Fonts for text lack symbols and Greek letters; they are written as math between two texts.
                if let Some(n) = command_for(c).filter(|_| !c.is_ascii() && (is_greek(c) || !c.is_alphabetic())) { t += &format!("}}\\{n}{open}"); continue; }
                if let Some(sign) = name(c).filter(|_| "\\^".contains(c)) { t += &format!("}}{sign}{open}"); continue; }
                t += &plain(&c.to_string());
            }
            let s = format!("{open}{t}}}");
            Some(s.replace(&format!("{open}}}"), "")).filter(|s| !s.is_empty()).unwrap_or(s)
        }
        Space(w) if *w < 0 => "\\!".repeat(((-*w + 1) / 3).clamp(1, 240) as usize),
        Space(w) => {
            let (quads, mut rest) = ((*w / 18).min(100) as usize, *w % 18);
            let mut s = "\\qquad ".repeat(quads / 2) + &"\\quad ".repeat(quads % 2);
            for (n, c) in [(5, "\\;"), (4, "\\:"), (3, "\\,")] { while rest >= n { s += c; rest -= n } }
            if s.is_empty() && *w > 0 { "\\,".into() } else { s }
        }
        Script { base, sub, sup, pre } => {
            let none = empty();
            let base = base.as_ref().map_or(&none, |b| b.simple());
            let mut s = write(base);
            if *pre { return format!("{{}}{}{s}", scripts(sub, sup)); }
            if !carries(base) && s != "{}" { s = format!("{{{s}}}") }
            s.trim().to_string() + &scripts(sub, sup)
        }
        Frac { num, den, kind: "slash" } => format!("{}/{}", group(num), group(den)),
        Frac { num, den, kind } => format!("\\{}{}{}", match *kind { "small" => "tfrac", "big" => "dfrac", "binom" => "binom", _ => "frac" }, group(num), group(den)),
        Root { body, index } => format!("\\sqrt{}{}", index.as_ref().map_or(String::new(), |i| { let s = row(i); if s.contains(']') { format!("[{{{s}}}]") } else { format!("[{}]", s.trim()) } }), group(body)),
        Fence { left, right, body } => {
            let inner = body.simple();
            if let (Some('('), Some(')'), [Text { s, kind: "text", .. }, rest @ ..]) = (left, right, body.items()) {
                if s == "mod " { return format!("\\pmod{{{}}}", row(&Row(rest.to_vec()))); }
            }
            if let (Matrix { rows, align, grid }, Some(l), Some(r)) = (inner, left, right) {
                if let (Some(g), Some((name, _))) = (grid, MATRIX.iter().find(|m| m.1.chars().eq([*l, *r]))) {
                    if g.kind.is_empty() && !g.lined() && g.cols.iter().all(|c| *c == 'c') { return matrix(rows, align, &None, name); }
                }
                if let Some((name, _)) = MATRIX.iter().find(|m| grid.is_none() && *align == "c" && m.1.chars().eq([*l, *r])) { return matrix(rows, align, grid, name); }
            }
            if (*left, *right) == (Some('{'), None) {
                match inner {
                    Matrix { rows, grid: None, .. } => return table(rows, "cases", ""),
                    Stack { rows, .. } => return table(&rows.iter().map(|r| vec![r.clone()]).collect::<Vec<_>>(), "cases", ""),
                    _ => {}
                }
            }
            // What TeX cannot stretch stands inside the brackets as itself.
            let d = |c: &Option<char>| c.map_or(Some(".".to_string()), bracket);
            let loose = |c: &Option<char>| c.filter(|c| bracket(*c).is_none()).map(ch);
            if loose(left).or(loose(right)).is_some() {
                let items = loose(left).into_iter().chain(body.items().iter().cloned()).chain(loose(right)).collect();
                return write(&Fence { left: left.filter(|c| bracket(*c).is_some()), right: right.filter(|c| bracket(*c).is_some()), body: bx(Row(items)) });
            }
            let (l, r) = (d(left).unwrap(), d(right).unwrap());
            let tail = if r.ends_with(|c: char| c.is_ascii_alphabetic()) { " " } else { "" };
            format!("\\left{l} {}\\right{r}{tail}", row(body))
        }
        BigOp { op, sub, sup, body, limits } => {
            let mut s = big_name(*op).unwrap_or_else(|| format!("\\mathop{{{}}}", name(*op).unwrap_or(op.to_string())));
            if INTEGRALS.contains(*op) == *limits && (sub.is_some() || sup.is_some()) { s += if *limits { "\\limits" } else { "\\nolimits" } }
            s + &scripts(sub, sup) + " " + &opt_row(body)
        }
        UnderOver { base, under, over } => {
            let base = base.simple();
            if let Some(a) = base.as_ch().and_then(|c| look(&[('⟶', "xrightarrow"), ('⟵', "xleftarrow"), ('⟷', "xleftrightarrow"), ('⇌', "xrightleftharpoons")], c)) {
                return format!("\\{a}{}{{{}}}", under.as_ref().map_or(String::new(), |u| format!("[{}]", group(u))), opt_row(over));
            }
            if let Text { s, kind: "func", .. } = base { 
                let name = write(base);
                if is_limited(s) { return name + &scripts(under, over); }
                return name.replacen("\\operatorname{", "\\operatorname*{", 1) + &scripts(under, over);
            }
            let mut s = if matches!(base, Row(_)) { row(base) } else { write(base) };
            if let Some(u) = under { s = format!("\\underset{}{{{s}}}", low_group(u)) }
            if let Some(o) = over { s = format!("\\overset{}{{{s}}}", group(o)) }
            s
        }
        Accent { base, kind, under } => accent(base, kind, *under),
        Brace { body, note, top, square } => {
            let note = note.as_ref().filter(|n| !n.is_empty()).map_or(String::new(), |n| format!("{}{}", if *top { "^" } else { "_" }, group(n)));
            format!("\\{}{}{}{note}", if *top { "over" } else { "under" }, if *square { "bracket" } else { "brace" }, group(body))
        }
        Matrix { rows, align, grid } => matrix(rows, align, grid, "matrix"),
        Stack { rows, align } => {
            let one = |r: &Node| vec![r.clone()];
            match *align {
                "=" => table(&rows.iter().map(|r| { let (a, b) = split_relation(r); vec![a, b] }).collect::<Vec<_>>(), "aligned", ""),
                "l" => table(&rows.iter().map(|r| vec![empty(), r.clone()]).collect::<Vec<_>>(), "aligned", ""),
                "c" => table(&rows.iter().map(one).collect::<Vec<_>>(), "gathered", ""),
                _ => table(&rows.iter().map(one).collect::<Vec<_>>(), "array", "{r}"),
            }
        }
        Strike { body, kind } => format!("\\{}{}", match *kind { "up" => "cancel", "down" => "bcancel", "x" => "xcancel", _ => "sout" }, group(body)),
        Boxed(body) => format!("\\boxed{}", group(body)),
        Color { body, colour } => match colour_name(colour) {
            Some(n) => format!("\\textcolor{{{n}}}{}", group(body)),
            None => format!("\\textcolor[HTML]{{{colour}}}{}", group(body)),
        },
        Size { body, factor } => {
            let name = nearest_size(*factor).and_then(|f| SIZES.iter().find(|s| s.1 == f)).map_or("normalsize", |s| s.0);
            let body = row(body);
            format!("{{\\{name}{}{body}}}", if body.starts_with(['\\', '(', '{', '[']) { "" } else { " " })
        }
        LongDiv { body, quotient } => {
            let s = format!("\\overline{{\\left){}\\right.}}", row(body));
            quotient.as_ref().map_or(s.clone(), |q| format!("\\overset{}{{{s}}}", group(q)))
        }
    }
}

/// Equation tree -> LaTeX math, without surrounding $.
pub fn to_latex(tree: &Node) -> String {
    let (s, mut out) = (row(&sizes(tree, 1.0, false)), String::new());
    for c in s.chars() { if c != ' ' || !out.ends_with(' ') { out.push(c) } }
    out.trim().into()
}
