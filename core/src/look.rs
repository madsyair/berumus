//! Style and size of letters, as changes to the equation tree, so that they show in every output.
use crate::ast::{Node::*, *};
use crate::chars::*;
use crate::latex::restyle;
use crate::mtef::is_primes;

fn is_face(style: &str) -> bool { matches!(style, "bb" | "cal" | "frak") }

/// Give all letters a style: "" normal, b, bi, it, up, bb, cal, frak.
pub fn set_style(n: &Node, style: &'static str) -> Node {
    let bold = style.starts_with('b') && style != "bb";
    match n {
        Text { kind: "num", .. } if bold => restyle(n, "b"),
        Text { s, kind: "text", .. } => Text { s: s.clone(), kind: "text", bold },
        Ch(c, s) if c.is_ascii_digit() => if bold { Ch(*c, "b") } else if s.starts_with('b') { text(*c, "num") } else { n.clone() },
        Ch(c, _) if is_alpha(*c) => {
            let p = alpha_of(*c).map_or(*c, |a| a.1); // back to a letter without style
            if !is_face(style) { Ch(p, style) } else if p.is_ascii_alphabetic() { ch(alphabet(style, p)) } else { n.clone() }
        }
        Row(items) => Row(items.iter().flat_map(|k| {
            let new = set_style(k, style);
            if matches!(k, Row(_)) { vec![new] } else { new.into_items() }
        }).collect()),
        n => n.map(&mut |k| set_style(k, style)),
    }
}

/// Whether every letter already has the style.
pub fn has_style(n: &Node, style: &str) -> bool {
    fn visit(n: &Node, style: &str, some: &mut bool, all: &mut bool) {
        if let Ch(c, s) = n { if is_alpha(*c) {
            *some = true;
            *all &= if is_face(style) { alpha_of(*c).is_some_and(|a| a.0 == style) } else { *s == style };
        } }
        n.map(&mut |k| { visit(k, style, some, all); empty() });
    }
    let (mut some, mut all) = (false, true);
    visit(n, style, &mut some, &mut all);
    some && all
}

/// The settings for all equations.  letters: style of letters without one; sup, sub: size of scripts (0: as usual).
pub fn dress(n: &Node, letters: &'static str, sup: f64, sub: f64) -> Node {
    let scale = |n: Opt, factor: f64| n.map(|n| {
        if factor <= 0.0 || n.is_empty() || matches!(n.simple(), Size { .. }) || is_primes(&n) { n } else { bx(Row(vec![Size { body: bx(n.into_row()), factor }])) }
    });
    match n {
        Ch(c, "") if !letters.is_empty() && is_alpha(*c) && alpha_of(*c).is_none() => Ch(*c, letters),
        Text { kind: "num", .. } if letters.starts_with('b') => restyle(n, "b"),
        _ => match n.map(&mut |k| dress(k, letters, sup, sub)) {
            Script { base, sub: a, sup: b, pre } => Script { base, sub: scale(a, sub), sup: scale(b, sup), pre },
            n => n,
        },
    }
}
