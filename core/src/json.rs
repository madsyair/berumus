//! Just enough JSON for the interface to the add-ins.

#[derive(Clone, Debug, PartialEq)]
pub enum J { Null, Bool(bool), Num(f64), Str(String), Arr(Vec<J>), Obj(Vec<(String, J)>) }

const MAX_DEPTH: usize = 1500;

impl J {
    pub fn s(s: &str) -> J { J::Str(s.to_string()) }
    pub fn obj(fields: Vec<(&str, J)>) -> J { J::Obj(fields.into_iter().map(|(k, v)| (k.to_string(), v)).collect()) }
    pub fn get(&self, key: &str) -> Option<&J> { if let J::Obj(o) = self { o.iter().find(|(k, _)| k == key).map(|(_, v)| v) } else { None } }
    pub fn as_str(&self) -> Option<&str> { if let J::Str(s) = self { Some(s) } else { None } }
    pub fn as_f64(&self) -> Option<f64> { if let J::Num(n) = self { Some(*n) } else { None } }
    pub fn truthy(&self) -> bool {
        match self { J::Null => false, J::Bool(b) => *b, J::Num(n) => *n != 0.0, J::Str(s) => !s.is_empty(), _ => true }
    }

    pub fn write(&self, out: &mut String) {
        match self {
            J::Null => out.push_str("null"),
            J::Bool(b) => out.push_str(if *b { "true" } else { "false" }),
            J::Num(n) if n.is_finite() => out.push_str(&n.to_string()),
            J::Num(_) => out.push_str("null"),
            J::Str(s) => quote(s, out),
            J::Arr(a) => {
                out.push('[');
                for (i, v) in a.iter().enumerate() { if i > 0 { out.push(',') } v.write(out); }
                out.push(']');
            }
            J::Obj(o) => {
                out.push('{');
                for (i, (k, v)) in o.iter().enumerate() {
                    if i > 0 { out.push(',') }
                    quote(k, out);
                    out.push(':');
                    v.write(out);
                }
                out.push('}');
            }
        }
    }

    pub fn parse(s: &str) -> Option<J> {
        let mut p = Parser { s: s.as_bytes(), text: s, i: 0 };
        let v = p.value(0)?;
        p.space();
        (p.i == p.s.len()).then_some(v)
    }
}

fn quote(s: &str, out: &mut String) {
    out.push('"');
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            c if (c as u32) < 32 || c == '\u{2028}' || c == '\u{2029}' => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
}

struct Parser<'a> { s: &'a [u8], text: &'a str, i: usize }

impl Parser<'_> {
    fn space(&mut self) { while matches!(self.s.get(self.i), Some(b' ' | b'\t' | b'\n' | b'\r')) { self.i += 1 } }
    fn eat(&mut self, c: u8) -> Option<()> { self.space(); (self.s.get(self.i) == Some(&c)).then(|| self.i += 1) }
    fn word(&mut self, w: &str, v: J) -> Option<J> { self.s[self.i..].starts_with(w.as_bytes()).then(|| { self.i += w.len(); v }) }

    fn value(&mut self, depth: usize) -> Option<J> {
        if depth > MAX_DEPTH { return None; }
        self.space();
        match *self.s.get(self.i)? {
            b'n' => self.word("null", J::Null),
            b't' => self.word("true", J::Bool(true)),
            b'f' => self.word("false", J::Bool(false)),
            b'"' => self.string().map(J::Str),
            b'[' => {
                self.i += 1;
                let mut a = vec![];
                if self.eat(b']').is_some() { return Some(J::Arr(a)); }
                loop {
                    a.push(self.value(depth + 1)?);
                    if self.eat(b']').is_some() { return Some(J::Arr(a)); }
                    self.eat(b',')?;
                }
            }
            b'{' => {
                self.i += 1;
                let mut o = vec![];
                if self.eat(b'}').is_some() { return Some(J::Obj(o)); }
                loop {
                    self.space();
                    let k = self.string()?;
                    self.eat(b':')?;
                    o.push((k, self.value(depth + 1)?));
                    if self.eat(b'}').is_some() { return Some(J::Obj(o)); }
                    self.eat(b',')?;
                }
            }
            _ => {
                let from = self.i;
                while matches!(self.s.get(self.i), Some(b'0'..=b'9' | b'-' | b'+' | b'.' | b'e' | b'E')) { self.i += 1 }
                self.text[from..self.i].parse().ok().map(J::Num)
            }
        }
    }

    fn hex(&mut self) -> Option<u32> {
        let v = u32::from_str_radix(self.text.get(self.i..self.i + 4)?, 16).ok()?;
        self.i += 4;
        Some(v)
    }

    fn string(&mut self) -> Option<String> {
        if self.s.get(self.i) != Some(&b'"') { return None; }
        self.i += 1;
        let mut out = String::new();
        loop {
            let from = self.i;
            while !matches!(self.s.get(self.i)?, b'"' | b'\\') { self.i += 1 }
            out.push_str(&self.text[from..self.i]);
            self.i += 1;
            if self.s[self.i - 1] == b'"' { return Some(out); }
            let c = *self.s.get(self.i)?;
            self.i += 1;
            out.push(match c {
                b'n' => '\n', b't' => '\t', b'r' => '\r', b'b' => '\u{8}', b'f' => '\u{c}',
                b'"' | b'\\' | b'/' => c as char,
                b'u' => {
                    let mut v = self.hex()?;
                    if (0xD800..0xDC00).contains(&v) && self.s[self.i..].starts_with(b"\\u") {
                        let save = self.i;
                        self.i += 2;
                        let low = self.hex()?;
                        if (0xDC00..0xE000).contains(&low) { v = 0x10000 + ((v - 0xD800) << 10) + (low - 0xDC00) } else { self.i = save }
                    }
                    char::from_u32(v).unwrap_or('\u{fffd}')
                }
                _ => return None,
            });
        }
    }
}

const B64: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
pub fn base64(data: &[u8]) -> String {
    let mut out = String::with_capacity(data.len().div_ceil(3) * 4);
    for c in data.chunks(3) {
        let n = (c[0] as u32) << 16 | (*c.get(1).unwrap_or(&0) as u32) << 8 | *c.get(2).unwrap_or(&0) as u32;
        for k in 0..4 {
            out.push(if k <= c.len() { B64[(n >> (18 - 6 * k) & 63) as usize] as char } else { '=' });
        }
    }
    out
}
pub fn unbase64(s: &str) -> Option<Vec<u8>> {
    let (mut out, mut n, mut bits) = (vec![], 0u32, 0);
    for b in s.bytes().filter(|b| !b.is_ascii_whitespace() && *b != b'=') {
        n = n << 6 | B64.iter().position(|x| *x == b)? as u32;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((n >> bits) as u8);
            n &= (1 << bits) - 1;
        }
    }
    Some(out)
}
