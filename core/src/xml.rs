//! Small lenient XML reader; prefixes need no declaration.

#[derive(Clone, Debug)]
pub enum Kid { El(El), Text(String) }
#[derive(Clone, Debug, Default)]
pub struct El { pub name: String, pub attrs: Vec<(String, String)>, pub kids: Vec<Kid> }

const MAX_DEPTH: usize = 600;

pub fn encode(s: &str) -> String {
    let mut o = String::with_capacity(s.len());
    for c in s.chars() {
        match c {
            '&' => o.push_str("&amp;"),
            '<' => o.push_str("&lt;"),
            '>' => o.push_str("&gt;"),
            '"' => o.push_str("&quot;"),
            // What XML does not allow at all.
            c if (c as u32) < 32 && !matches!(c, '\t' | '\n' | '\r') || matches!(c, '\u{fffe}' | '\u{ffff}') => {}
            c => o.push(c),
        }
    }
    o
}

const NAMED: [(&str, char); 26] = [("amp", '&'), ("lt", '<'), ("gt", '>'), ("quot", '"'), ("apos", '\''), ("nbsp", '\u{a0}'),
    ("infin", '∞'), ("part", '∂'), ("plusmn", '±'), ("middot", '·'), ("rarr", '→'), ("larr", '←'), ("harr", '↔'), ("minus", '−'), ("radic", '√'),
    ("InvisibleTimes", '\u{2062}'), ("ApplyFunction", '\u{2061}'), ("InvisibleComma", '\u{2063}'), ("it", '\u{2062}'), ("af", '\u{2061}'),
    ("hellip", '…'), ("prime", '′'), ("isin", '∈'), ("lang", '⟨'), ("rang", '⟩'), ("sdot", '⋅')];

fn decode(s: &str) -> String {
    let (mut out, mut rest) = (String::with_capacity(s.len()), s);
    while let Some(i) = rest.find('&') {
        out.push_str(&rest[..i]);
        rest = &rest[i..];
        let end = rest.find(';').filter(|e| *e < 40);
        let found = end.and_then(|e| {
            let n = &rest[1..e];
            if let Some(h) = n.strip_prefix("#x").or(n.strip_prefix("#X")) { char::from_u32(u32::from_str_radix(h, 16).ok()?) }
            else if let Some(d) = n.strip_prefix('#') { char::from_u32(d.parse().ok()?) }
            else { crate::chars::look(&NAMED, n).or_else(|| crate::chars::command(n)) }
        });
        match (found, end) {
            (Some(c), Some(e)) => { out.push(c); rest = &rest[e + 1..]; }
            _ => { out.push('&'); rest = &rest[1..]; }
        }
    }
    out + rest
}

/// The root element, or None when the text is not well formed.
pub fn parse(src: &str) -> Option<El> {
    let mut stack = vec![El::default()];
    let mut rest = src;
    while let Some(i) = rest.find('<') {
        let top = stack.last_mut()?;
        if i > 0 && !top.name.is_empty() { top.kids.push(Kid::Text(decode(&rest[..i]))); }
        rest = &rest[i..];
        if let Some(r) = rest.strip_prefix("<!--") { rest = &r[r.find("-->")? + 3..]; continue; }
        if let Some(r) = rest.strip_prefix("<![CDATA[") {
            let e = r.find("]]>")?;
            top.kids.push(Kid::Text(r[..e].into()));
            rest = &r[e + 3..];
            continue;
        }
        if rest.starts_with("<?") { rest = &rest[rest.find("?>")? + 2..]; continue; }
        if rest.starts_with("<!") { rest = &rest[rest.find('>')? + 1..]; continue; }
        // The end of the tag is the first > outside quotes.
        let mut quote = 0u8;
        let end = rest.bytes().position(|b| {
            if quote != 0 { if b == quote { quote = 0 } false } else if b == b'"' || b == b'\'' { quote = b; false } else { b == b'>' }
        })?;
        let (tag, after) = (&rest[1..end], &rest[end + 1..]);
        rest = after;
        if let Some(name) = tag.strip_prefix('/') {
            let e = stack.pop()?;
            if e.name != name.trim_end() { return None; }
            stack.last_mut()?.kids.push(Kid::El(e));
            continue;
        }
        let (tag, closed) = tag.strip_suffix('/').map_or((tag, false), |t| (t, true));
        let cut = tag.find(|c: char| c.is_ascii_whitespace()).unwrap_or(tag.len());
        if cut == 0 { return None; }
        let mut e = El { name: tag[..cut].into(), ..El::default() };
        let mut a = tag[cut..].trim_start();
        while let Some(eq) = a.find('=') {
            let value = a[eq + 1..].trim_start();
            let q = value.chars().next().filter(|q| *q == '"' || *q == '\'')?;
            let close = value[1..].find(q)?;
            e.attrs.push((a[..eq].trim().into(), decode(&value[1..1 + close])));
            a = value[close + 2..].trim_start();
        }
        if closed { stack.last_mut()?.kids.push(Kid::El(e)); } else { stack.push(e); }
        if stack.len() > MAX_DEPTH { return None; }
    }
    if stack.len() != 1 { return None; }
    stack.pop()?.kids.into_iter().find_map(|k| if let Kid::El(e) = k { Some(e) } else { None })
}

impl El {
    pub fn attr(&self, name: &str) -> Option<&str> { self.attrs.iter().find(|(n, _)| n == name).map(|(_, v)| v.as_str()) }
    pub fn elems(&self) -> impl Iterator<Item = &El> { self.kids.iter().filter_map(|k| if let Kid::El(e) = k { Some(e) } else { None }) }
    pub fn child(&self, name: &str) -> Option<&El> { self.elems().find(|e| e.name == name) }
    pub fn text(&self) -> String {
        self.kids.iter().map(|k| match k { Kid::El(e) => e.text(), Kid::Text(s) => s.clone() }).collect()
    }
    pub fn find<'a>(&'a self, name: &str, out: &mut Vec<&'a El>) {
        for e in self.elems() { if e.name == name { out.push(e) } else { e.find(name, out) } }
    }
    pub fn write(&self, out: &mut String) {
        out.push('<');
        out.push_str(&self.name);
        for (n, v) in &self.attrs { out.push_str(&format!(" {n}=\"{}\"", encode(v))); }
        if self.kids.is_empty() { out.push_str("/>"); return; }
        out.push('>');
        for k in &self.kids { match k { Kid::El(e) => e.write(out), Kid::Text(s) => out.push_str(&encode(s)) } }
        out.push_str(&format!("</{}>", self.name));
    }
}
