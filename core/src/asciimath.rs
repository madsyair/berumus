//! Equation tree -> AsciiMath.
use crate::ast::{Node::*, *};
use crate::chars::*;

const NAMES: &str = "α alpha β beta γ gamma Γ Gamma δ delta Δ Delta ε epsilon ϵ epsilon ζ zeta η eta θ theta Θ Theta ϑ vartheta ι iota κ kappa \
λ lambda Λ Lambda μ mu ν nu ξ xi Ξ Xi π pi Π Pi ρ rho σ sigma Σ Sigma τ tau υ upsilon ϕ phi φ varphi Φ Phi χ chi ψ psi Ψ Psi \
ω omega Ω Omega − - ⋅ * · * ∗ ** × xx ÷ -: ± +- ∓ -+ ∘ @ ⊕ o+ ⊗ ox ⊙ o. ∧ ^^ ∨ vv ∩ nn ∪ uu ≠ != ≤ <= ≥ >= ≺ -< ≻ >- ∈ in ∉ !in \
⊂ sub ⊃ sup ⊆ sube ⊇ supe ≡ -= ≅ ~= ≈ ~~ ∼ ~ ∝ prop ¬ not ⇒ => ⟹ => ⇔ iff ⟺ iff ∀ AA ∃ EE ⊥ _|_ ⊤ TT ⊢ |-- ⊨ |== \
→ -> ⟶ -> ← larr ↔ harr ↑ uarr ↓ darr ↦ |-> ⇐ lArr ∂ del ∇ grad ∅ O/ ∞ oo ℵ aleph … ... ⋯ cdots ⋮ vdots ⋱ ddots ∴ :. ∵ :' \
∠ /_ △ /_\\ ◊ diamond □ square ⋆ *** ∑ sum ∏ prod ∫ int ∮ oint ⋀ ^^^ ⋁ vvv ⋂ nnn ⋃ uuu ⟨ (: ⟩ :) ⌊ |__ ⌋ __| ⌈ |~ ⌉ ~| ‖ || ′ '";
fn name(c: char) -> String {
    if c == '"' { return "\"''\"".into(); } // alone it would begin a text
    if "^_\\`".contains(c) { return quoted(&c.to_string()); }
    let mut w = NAMES.split_ascii_whitespace();
    while let (Some(k), Some(v)) = (w.next(), w.next()) { if k.chars().next() == Some(c) { return v.into(); } }
    c.into()
}

fn quoted(s: &str) -> String { format!("\"{}\"", s.replace('"', "'")) }
fn filled(s: String) -> String { if s.is_empty() { "\"\"".into() } else { s } }
fn group(n: &Node) -> String { format!("({})", filled(write(n))) }
fn is_number(s: &str) -> bool { s.starts_with(|c: char| c.is_ascii_digit()) && s.ends_with(|c: char| c.is_ascii_digit()) && s.parse::<f64>().is_ok() }
/// An argument: single letters and numbers need no brackets.
fn arg(n: &Node) -> String {
    let s = write(n);
    if is_number(&s) || s.len() == 1 && s.as_bytes()[0].is_ascii_alphabetic() { s } else { format!("({})", filled(s)) }
}
fn scripts(sub: &Opt, sup: &Opt) -> String {
    let primes = sup.as_ref().filter(|n| !n.is_empty() && n.items().iter().all(|k| k.as_ch() == Some('′'))).map_or(0, |n| n.items().len());
    let mut o = "'".repeat(primes);
    if let Some(n) = sub { o += &format!("_{}", arg(n)) }
    if let (Some(n), 0) = (sup, primes) { o += &format!("^{}", arg(n)) }
    o
}
fn grid<'a>(rows: impl Iterator<Item = &'a [Node]>) -> String {
    rows.map(|r| format!("[{}]", r.iter().map(|c| filled(write(c))).collect::<Vec<_>>().join(", "))).collect::<Vec<_>>().join(", ")
}
fn cells(n: &Node) -> Option<String> {
    match n { Matrix { rows, .. } => Some(grid(rows.iter().map(|r| &r[..]))), Stack { rows, .. } => Some(grid(rows.iter().map(std::slice::from_ref))), _ => None }
}

fn one(n: &Node) -> String {
    match n {
        Row(_) => write(n),
        Ch(c, style) => {
            if let Some((a, l)) = alpha_of(*c) { return format!("{}({l})", match a { "bb" => "bbb", "cal" => "cc", _ => "fr" }); }
            if style.starts_with('b') { format!("bb({})", name(*c)) } else if *style == "up" && is_alpha(*c) { quoted(&c.to_string()) } else { name(*c) }
        }
        Text { s, kind: "num", .. } if is_digits(s) => s.clone(),
        Text { s, kind: "func", .. } if listed(FUNCTIONS, s) => s.clone(),
        Text { s, .. } => quoted(s),
        Space(w) => if *w >= 36 { "qquad" } else if *w >= 18 { "quad" } else { "" }.into(),
        Script { base, sub, sup, pre } => {
            let none = empty();
            let base = base.as_deref().unwrap_or(&none);
            if *pre { return format!("\"\"{}{}", scripts(sub, sup), write(base)); }
            let b = write(base);
            let plain = is_number(&b) || !b.is_empty() && b.bytes().all(|c| c.is_ascii_alphabetic()) || matches!(base.simple(), Fence { .. } | Ch(..) | Accent { .. } | Text { .. });
            (if plain { b } else { format!("({b})") }) + &scripts(sub, sup)
        }
        Frac { num, den, kind: "binom" } => format!("(({}), ({}))", write(num), write(den)),
        Frac { num, den, .. } => group(num) + "/" + &group(den),
        Root { body, index: Some(i) } => format!("root{}{}", group(i), group(body)),
        Root { body, .. } => format!("sqrt{}", group(body)),
        Fence { left, right, body } => {
            let inner = cells(body.simple()).unwrap_or_else(|| write(body));
            left.map_or("{:".into(), name) + &inner + &right.map_or(":}".into(), name)
        }
        Mid(c) => name(*c),
        BigOp { op, sub, sup, body, .. } => name(*op) + &scripts(sub, sup) + &body.as_ref().map_or(String::new(), |b| format!(" {}", write(b))),
        UnderOver { base, under, over } => {
            if let Text { s, .. } = base.simple() { if listed(FUNCTIONS, s) { return s.clone() + &scripts(under, over); } }
            let mut s = group(base);
            if let Some(o) = over { s = format!("overset{}{s}", group(o)) }
            if let Some(u) = under { s = if over.is_some() { format!("underset{}({s})", group(u)) } else { format!("underset{}{s}", group(u)) } }
            s
        }
        Accent { base, kind, under } => {
            let w = if *under { "ul" } else if matches!(*kind, "hat" | "tilde" | "bar" | "vec" | "dot" | "ddot") { kind } else { "bar" };
            format!("{w}{}", group(base))
        }
        Brace { body, note, top, .. } => {
            let note = note.as_ref().filter(|n| !n.is_empty()).map_or(String::new(), |n| format!("{}{}", if *top { "^" } else { "_" }, arg(n)));
            format!("{}{}{note}", if *top { "overbrace" } else { "underbrace" }, group(body))
        }
        Matrix { .. } | Stack { .. } => format!("{{:{}:}}", cells(n).unwrap()),
        Strike { body, .. } => format!("cancel{}", group(body)),
        Boxed(body) | Size { body, .. } => write(body),
        Color { body, colour } => format!("color({}){}", colour_name(colour).map_or(format!("#{colour}"), String::from), group(body)),
        LongDiv { body, quotient } => quotient.as_ref().map_or(String::new(), |q| format!("overset{}", group(q))) + &group(body),
    }
}

fn write(n: &Node) -> String {
    let mut out = String::new();
    for k in n.items() {
        let s = one(k);
        if s.is_empty() { continue; }
        let digit = |c: char| c.is_ascii_digit();
        let joined = out.ends_with(':') && s.starts_with([')', '}']) || out.ends_with(['(', '{']) && s.starts_with(':'); // (: and :) are other brackets
        let tight = out.is_empty() || out.ends_with(['(', '[', '{', ',']) || s.starts_with([')', ']', '}', ',', '\'']) || out.ends_with(digit) && s.starts_with(|c| digit(c) || c == '.');
        if !tight || joined { out.push(' ') }
        out += &s;
    }
    out
}
pub fn to_asciimath(tree: &Node) -> String { write(&lower(tree)).trim().into() }
