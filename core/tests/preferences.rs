use formulaink::{ast::*, latex::from_latex, mtef::write_mtef};

fn contains(d: &[u8], part: &[u8]) -> bool { d.windows(part.len()).any(|w| w == part) }

/// The sizes and spacings of a file written by MathType 6 with its factory settings.  A wrong value here
/// shows only in MathType itself, as with fraction bars nine times too thick in core 0.2.0.
#[test]
fn preferences_are_those_of_mathtype() {
    let hex = "120008212f458f442f4150f4100f475f4150f21f1e4150f4150f4100f445f425f48f425f4100f4100f435f4100f48f45f42a5f48f48f4100f4100f40f48f417f48f4100f412a5f445f45f45f45f45f410f";
    let own: Vec<u8> = (0..hex.len()).step_by(2).map(|i| u8::from_str_radix(&hex[i..i + 2], 16).unwrap()).collect();
    assert!(contains(&write_mtef(&from_latex(r"\frac{5}{3}").unwrap(), true, 12.0).unwrap(), &own));
}

#[test]
fn a_box_to_fill_in_is_an_empty_slot() {
    let node: Node = from_latex(r"\frac{□}{□}").unwrap();
    assert!(contains(&write_mtef(&node, true, 12.0).unwrap(), &[3, 0, 11, 0, 0, 1, 0, 0, 1, 0, 0, 0]));
}
