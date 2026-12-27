//! Character knowledge shared by the readers and writers.
use std::collections::HashMap;
use std::sync::OnceLock;

pub use crate::tables::{BINARY, RELATIONS};
use crate::tables::{NEGATED, PRIVATE, SPACES, SYM};

pub const LETTERS: &str = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
pub const GREEK_LC: &str = "αβγδεζηθικλμνξοπρςστυφχψωϑϕϖϱϵ";
pub const GREEK_UC: &str = "ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩϒ";
pub const OPENERS: &str = "([{⟨⌊⌈⟦";
pub const CLOSERS: &str = ")]}⟩⌋⌉⟧";
pub const INTEGRALS: &str = "∫∬∭∮∯∰∱∲∳";
pub const BIGOPS: &str = "∑∏∐⋃⋂⨁⨂⨀⋁⋀∫∬∭∮∯∰∲∳";

pub fn at(s: &str, i: usize) -> Option<char> { s.chars().nth(i) }
pub fn index(s: &str, c: char) -> Option<usize> { s.chars().position(|x| x == c) }
/// Value of a key in a list of pairs.
pub fn look<K: PartialEq + Copy, V: Copy>(t: &[(K, V)], k: K) -> Option<V> { t.iter().find(|(x, _)| *x == k).map(|(_, v)| *v) }
pub fn is_greek(c: char) -> bool { GREEK_LC.contains(c) || GREEK_UC.contains(c) }
pub fn is_relation(c: char) -> bool { RELATIONS.contains(c) }
pub fn is_binary(c: char) -> bool { BINARY.contains(c) }
/// The character without its stroke: ≢ -> ≡
pub fn unnegate(c: char) -> Option<char> { index(NEGATED, c).filter(|i| i % 2 == 1).and_then(|i| at(NEGATED, i - 1)) }
/// Letters; unlike char::is_alphabetic without circled ones and marks.
pub fn is_alpha(c: char) -> bool {
    c.is_alphabetic() && !matches!(c as u32, 0x345 | 0x2160..=0x2188 | 0x24B6..=0x24E9 | 0x1F130..=0x1F189)
}
pub fn all_alpha(s: &str) -> bool { !s.is_empty() && s.chars().all(is_alpha) }
pub fn space_width(code: u32) -> Option<i32> { look(&SPACES, code) }

/// c with a stroke through it as one character.
pub fn negate(c: char) -> Option<char> {
    let mut i = NEGATED.chars();
    while let (Some(a), Some(b)) = (i.next(), i.next()) { if a == c { return Some(b); } }
    None
}

// Adobe Symbol encoding (the font behind MathType's Symbol and Greek styles).
const SYMBOL: [(u8, &str); 17] = [(0x22, "∀"), (0x24, "∃"), (0x27, "∋"), (0x2A, "∗+"), (0x2D, "−"), (0x3C, "<=>"),
    (0x40, "≅ΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ"), (0x5C, "∴"), (0x5E, "⊥"), (0x61, "αβχδεϕγηιφκλμνοπθρστυϖωξψζ"), (0x7C, "|"), (0x7E, "∼"),
    (0xA1, "ϒ′≤⁄∞ƒ♣♦♥♠↔←↑→↓°±″≥×∝∂•÷≠≡≈…"), (0xBF, "↵ℵℑℜ℘⊗⊕∅∩∪⊃⊇⊄⊂⊆∈∉∠∇"), (0xD5, "∏√⋅¬∧∨⇔⇐⇑⇒⇓◊〈"), (0xE5, "∑"), (0xF1, "〉∫")];
pub fn symbol_position(c: char) -> Option<u8> {
    SYMBOL.iter().find_map(|(start, s)| index(s, c).map(|i| start + i as u8))
}
pub fn symbol_at(pos: u32) -> Option<char> {
    SYMBOL.iter().rev().find(|(start, _)| *start as u32 <= pos).and_then(|(start, s)| at(s, (pos - *start as u32) as usize))
}
/// Positions in the MT Extra font.
pub const MTEXTRA: [(char, u8); 10] = [('∐', 67), ('∩', 73), ('…', 75), ('⋯', 76), ('⋮', 77), ('⋱', 79), ('∪', 85), ('ℏ', 104), ('ℓ', 108), ('∓', 109)];

const ALPHABETS: [(&str, u32, u32, &str, &str); 3] = [("frak", 0x1D504, 0xF000, "CHIRZ", "ℭℌℑℜℨ"),
    ("bb", 0x1D538, 0xF080, "CHNPQRZ", "ℂℍℕℙℚℝℤ"), ("cal", 0x1D49C, 0xF100, "BEFHILMRego", "ℬℰℱℋℐℒℳℛℯℊℴ")];

/// Mathematical variant of a plain letter ("frak", "bb", "cal").
pub fn alphabet(name: &str, letter: char) -> char {
    if let ("bb", Some(d)) = (name, letter.to_digit(10)) { return char::from_u32(0x1D7D8 + d).unwrap(); }
    let Some((_, base, _, from, to)) = ALPHABETS.iter().find(|a| a.0 == name) else { return letter };
    if let Some(i) = index(from, letter) { return at(to, i).unwrap(); }
    LETTERS.find(letter).and_then(|i| char::from_u32(base + i as u32)).unwrap_or(letter)
}

struct Maps { alpha: HashMap<char, (&'static str, char, u32)>, private: HashMap<u32, char>, command: HashMap<&'static str, char>, name: HashMap<char, &'static str> }
fn maps() -> &'static Maps {
    static M: OnceLock<Maps> = OnceLock::new();
    M.get_or_init(|| {
        let (mut alpha, mut private) = (HashMap::new(), PRIVATE.into_iter().collect::<HashMap<_, _>>());
        for (name, _, pua, _, _) in ALPHABETS {
            for (i, c) in LETTERS.chars().enumerate() {
                let u = alphabet(name, c);
                alpha.insert(u, (name, c, pua + i as u32));
                private.insert(pua + i as u32, u);
            }
        }
        for i in 0..10 { private.insert(0xF0C0 + i, char::from_u32(0x1D7D8 + i).unwrap()); }
        let (mut command, mut name) = (HashMap::new(), HashMap::new());
        let mut words = SYM.split_whitespace();
        while let (Some(c), Some(n)) = (words.next(), words.next()) {
            let c = c.chars().next().unwrap();
            command.insert(n, c);
            name.entry(c).or_insert(n);
        }
        Maps { alpha, private, command, name }
    })
}
/// 'ℝ' -> ("bb", 'R')
pub fn alpha_of(c: char) -> Option<(&'static str, char)> {
    if let n @ 0x1D7D8..=0x1D7E1 = c as u32 { return Some(("bb", char::from_digit(n - 0x1D7D8, 10)?)); }
    maps().alpha.get(&c).map(|a| (a.0, a.1))
}
/// 'ℝ' -> MathType private code
pub fn alpha_private(c: char) -> Option<u32> { maps().alpha.get(&c).map(|a| a.2) }
pub fn private(code: u32) -> Option<char> { maps().private.get(&code).copied() }
/// LaTeX command (without \) -> character
pub fn command(name: &str) -> Option<char> { maps().command.get(name).copied() }
/// Character -> first LaTeX command for it (without \)
pub fn command_for(c: char) -> Option<&'static str> { maps().name.get(&c).copied() }
/// Every command for a character, in the order of the table.
pub fn commands() -> Vec<&'static str> { SYM.split_whitespace().skip(1).step_by(2).collect() }

pub const COLOURS: [(&str, &str); 19] = [("black", "000000"), ("red", "FF0000"), ("green", "008000"), ("blue", "0000FF"),
    ("cyan", "00FFFF"), ("magenta", "FF00FF"), ("yellow", "FFFF00"), ("white", "FFFFFF"), ("gray", "808080"), ("orange", "FF8000"),
    ("purple", "800080"), ("brown", "804000"), ("violet", "8000FF"), ("teal", "008080"), ("olive", "808000"), ("darkgray", "404040"),
    ("lightgray", "BFBFBF"), ("pink", "FFBFBF"), ("lime", "BFFF00")];
pub fn colour_name(hex: &str) -> Option<&'static str> { COLOURS.iter().find(|(_, h)| *h == hex).map(|(n, _)| *n) }

pub const FUNCTIONS: &str = " sin cos tan cot sec csc arcsin arccos arctan arccot sinh cosh tanh coth sech csch exp ln log lg lim \
max min sup inf det dim ker deg gcd lcm arg hom mod Pr tg ctg sgn limsup liminf arsinh arcosh artanh ";
/// Whether a number is one in every format; other signs in it need the form that text has there.
pub fn is_digits(s: &str) -> bool { s.chars().all(|c| c.is_numeric() || c == '.' || c == ',') }
/// Whether a word stands in a list like FUNCTIONS.
pub fn listed(list: &str, word: &str) -> bool { !word.is_empty() && list.split_ascii_whitespace().any(|w| w == word) }

/// kind -> MTEF embellishment above and below (0: none)
pub const ACCENTS: [(&str, (u8, u8)); 14] = [("dot", (2, 25)), ("ddot", (3, 26)), ("dddot", (4, 27)), ("ddddot", (24, 28)),
    ("tilde", (8, 30)), ("hat", (9, 0)), ("bar", (17, 29)), ("vec", (11, 33)), ("lvec", (12, 34)), ("lrvec", (13, 35)),
    ("harpoon", (14, 36)), ("lharpoon", (15, 37)), ("arc", (19, 31)), ("smile", (20, 32))];
/// A plain character that shows an accent.
pub const MARKS: [(&str, &str); 20] = [("dot", "˙"), ("ddot", "¨"), ("dddot", "⃛"), ("ddddot", "...."), ("tilde", "~"), ("hat", "^"),
    ("vec", "→"), ("lvec", "←"), ("lrvec", "↔"), ("harpoon", "⇀"), ("lharpoon", "↼"), ("arc", "⌢"), ("smile", "⌣"), ("check", "ˇ"),
    ("breve", "˘"), ("acute", "´"), ("grave", "`"), ("ring", "˚"), ("joint", "¯"), ("bar", "¯")];

/// Mathematical alphanumeric character -> plain character and style.
pub fn plain(c: char) -> Option<(char, &'static str)> {
    let n = c as u32;
    if c == 'ℎ' { return Some(('h', "")); }
    if !(0x1D400..=0x1D7FF).contains(&n) { return None; }
    if n < 0x1D6A4 {
        let i = n - 0x1D400;
        let letter = at(LETTERS, i as usize % 52)?;
        return Some(match ["b", "", "bi", "cal", "cal", "frak", "bb", "frak", "up", "b", "", "bi", "up"][i as usize / 52] {
            a @ ("cal" | "frak" | "bb") => (alphabet(a, letter), ""),
            s => (letter, s),
        });
    }
    if n >= 0x1D7CE {
        if (0x1D7D8..=0x1D7E1).contains(&n) { return None; }
        return Some((char::from_digit((n - 0x1D7CE) % 10, 10)?, if n < 0x1D7D8 { "b" } else { "" }));
    }
    if n < 0x1D6A8 { return None; }
    let i = (n - 0x1D6A8) as usize;
    Some((at("ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΘΣΤΥΦΧΨΩ∇αβγδεζηθικλμνξοπρςστυφχψω∂ϵϑϰϕϱϖ", i % 58)?, ["b", "", "bi", "b", "bi"][(i / 58).min(4)]))
}
