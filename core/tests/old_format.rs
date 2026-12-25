use formulaink::{latex::to_latex, mtef::parse_mtef};

/// MathType 3 equation with one line of characters in the function typeface, each marked as a start.
fn equation(word: &str) -> Vec<u8> {
    let mut d = vec![3, 1, 1, 3, 0, 10, 1];
    for c in word.bytes() { d.extend([0x12, 130, c, 0]) }
    d.extend([0, 0]);
    d
}

#[test]
fn letters_of_function_names_are_joined() {
    for (word, latex) in [("lim", r"\lim"), ("sin", r"\sin"), ("ab", r"\operatorname{a}\operatorname{b}")] {
        assert_eq!(to_latex(&parse_mtef(&equation(word)).unwrap()), latex);
    }
}
