//! Sizes and pictures of the LaTeX look.
use berumus::{api, json::J};

const FONT: &[u8] = include_bytes!("../../word/fonts/latinmodern-math.otf");

fn quoted(s: &str) -> String {
    let mut out = String::new();
    J::s(s).write(&mut out);
    out
}

fn picture(latex: &str, more: &str) -> String {
    assert!(api::load_font("drawings", FONT.to_vec()));
    let tree = api::call(&format!("{{\"op\":\"fromLatex\",\"latex\":{}}}", quoted(latex)));
    let tree = tree.strip_prefix("{\"ok\":").and_then(|t| t.strip_suffix('}')).expect("an equation");
    api::call(&format!("{{\"op\":\"picture\",\"tree\":{tree},\"font\":\"drawings\",\"size\":10,\"display\":true{more}}}"))
}

fn number(answer: &str, name: &str) -> f64 {
    let from = answer.split(&format!("\"{name}\":")).nth(1).unwrap_or_else(|| panic!("{answer}"));
    from[..from.find([',', '}']).unwrap()].parse().unwrap()
}

fn height(latex: &str) -> f64 { number(&picture(latex, ""), "height") }

#[test]
fn a_table_keeps_its_size() {
    let table = r"\begin{matrix}a\\b\\c\end{matrix}";
    let alone = height(table);
    for latex in [format!(r"x^{{{table}}}"), format!(r"\frac{{1}}{{\frac{{1}}{{{table}}}}}")] {
        assert!(height(&latex) > alone, "{latex}: {} and alone {alone}", height(&latex));
    }
}

#[test]
fn scripts_stand_at_the_last_digit() {
    let (one, two) = (height(r"\frac{1}{0^{2}}"), height(r"\frac{1}{10^{2}}"));
    assert!((one - two).abs() < 0.01, "{one} {two}");
}

#[test]
fn shared_outlines_are_written_once() {
    let latex = vec!["x"; 50].join("+");
    let (whole, shared) = (picture(&latex, ",\"svg\":true"), picture(&latex, ",\"svg\":true,\"shared\":true"));
    assert_eq!((whole.matches("<path").count(), whole.matches("<use").count()), (99, 0));
    assert_eq!((shared.matches("<path").count(), shared.matches("<use").count()), (2, 99));
    for name in ["width", "height", "ascent", "descent"] { assert_eq!(number(&whole, name), number(&shared, name)); }
}
