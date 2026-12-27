//! Equations and files made to do harm.
use berumus::{api, cfb};

fn call(op: &str, field: &str, value: &str) -> String {
    let mut quoted = String::new();
    berumus::json::J::s(value).write(&mut quoted);
    api::call(&format!("{{\"op\":\"{op}\",\"{field}\":{quoted}}}"))
}

#[test]
fn words_of_a_document_are_no_commands() {
    let run = r"<m:r><m:rPr><m:nor/></m:rPr><m:t>\href{javascript:x}{a}\style{b}{c}</m:t></m:r>";
    let xml = format!("<m:oMath><m:func><m:fName>{run}</m:fName><m:e>{run}</m:e></m:func></m:oMath>");
    let answer = call("fromOmml", "xml", &xml);
    let tree = answer.strip_prefix("{\"ok\":").and_then(|t| t.strip_suffix('}')).expect("an equation");
    let latex = api::call(&format!("{{\"op\":\"toLatex\",\"tree\":{tree}}}"));
    assert!(latex.contains("operatorname") && !latex.contains(r"\\href") && !latex.contains(r"\\style"), "{latex}");
}

#[test]
fn a_chain_is_no_longer_than_the_file() {
    // Every entry of the table leads back to the first two sectors, and the table is named 109 times.
    let mut d = cfb::MAGIC.to_vec();
    d.resize(4096 * 120, 0);
    let mut put = |at: usize, v: u32| d[at..at + 4].copy_from_slice(&v.to_le_bytes());
    put(28, 12 << 16 | 0xFFFE);
    put(32, 6);
    put(48, 1);
    put(56, 4096);
    put(60, 0xFFFF_FFFE);
    put(68, 0xFFFF_FFFE);
    for i in 0..1024 { put(4096 + 4 * i, (i as u32 + 1) % 2) }
    let begun = std::time::Instant::now();
    assert!(cfb::read_stream(&d, "Equation Native").is_err());
    assert!(begun.elapsed().as_millis() < 100, "{:?}", begun.elapsed());
}

fn ok(op: &str, field: &str, value: &str) -> String {
    let answer = call(op, field, value);
    answer.strip_prefix("{\"ok\":").and_then(|t| t.strip_suffix('}')).unwrap_or_else(|| panic!("{answer}")).into()
}
fn write(op: &str, tree: &str) -> String { api::call(&format!("{{\"op\":\"{op}\",\"tree\":{tree}}}")) }
fn math(s: &str) -> String { format!("<math>{s}</math>") }

#[test]
fn signs_are_read_again_as_the_same_signs() {
    for c in "^~#$%&_{}".chars() {
        let tree = format!("{{\"t\":\"Row\",\"items\":[{{\"t\":\"Ch\",\"c\":\"{c}\",\"style\":\"\"}},{{\"t\":\"Ch\",\"c\":\"x\",\"style\":\"\"}}]}}");
        let latex = write("toLatex", &tree);
        assert!(!latex.contains("^^"), "{latex}");
        let again = api::call(&format!("{{\"op\":\"fromLatex\",\"latex\":{}", &latex["{\"ok\":".len()..]));
        assert_eq!(again, format!("{{\"ok\":{tree}}}"), "{latex}");
    }
    let brackets = ok("fromMathml", "xml", &math(r#"<mfenced open="^" close="a"><mi>x</mi></mfenced>"#));
    assert!(write("toLatex", &brackets).contains(r"\\left. "), "{}", write("toLatex", &brackets));
}

#[test]
fn numbers_with_other_signs_are_text() {
    for s in ["1^^2", "1{2", r"1\\a", "1 over x", "%1"] {
        let tree = format!("{{\"t\":\"Row\",\"items\":[{{\"t\":\"Text\",\"s\":\"{s}\",\"kind\":\"num\",\"bold\":false}}]}}");
        let latex = write("toLatex", &tree);
        assert!(!latex.contains("^^") && !latex.contains(r"\\a") && !latex.contains(":\"%"), "{latex}");
        for op in ["toStarmath", "toAsciimath"] { assert!(write(op, &tree).contains(r#"\""#), "{}", write(op, &tree)); }
    }
}

#[test]
fn work_grows_with_the_equation() {
    let begun = std::time::Instant::now();
    let wrap = |a: &str, b: &str, n: usize| format!("{}x{}", a.repeat(n), b.repeat(n));
    for a in [r"\bigl(", r"\left(", r"\Bigl[ a", r"\sqrt"] { call("fromLatex", "latex", &wrap(a, "", 60)); }
    let xml = wrap("<mrow><mo>(</mo><mfrac><mrow>", "</mrow><mn>2</mn></mfrac><mo>)</mo></mrow>", 30).replace('x', "<mi>x</mi>");
    for tree in [ok("fromLatex", "latex", &wrap("a_{bb", "}", 30)), ok("fromMathml", "xml", &math(&xml)),
                 ok("fromLatex", "latex", &wrap(r"\begin{aligned}a&=", r"\end{aligned}", 24)), ok("fromLatex", "latex", &r"\sum".repeat(3000))] {
        for op in ["toLatex", "toMathml", "toOmml", "toStarmath", "toAsciimath", "toMtef"] { assert!(write(op, &tree).len() < 5_000_000, "{op}"); }
    }
    assert!(begun.elapsed().as_secs() < 20, "{:?}", begun.elapsed());
}

#[test]
fn long_equations_have_a_limit() {
    assert!(call("fromLatex", "latex", &"x+".repeat(40_000)).contains("err.toolarge"));
    assert!(call("fromMathml", "xml", &math(&format!("<mtext>{}</mtext>", "ab ".repeat(20_000)))).contains("err.toolarge"));
    ok("fromLatex", "latex", &"x+".repeat(5_000));
    let mut mtef = b"\x05\x01\0\x05\0DSMT5\0\0".to_vec();
    mtef.resize(3 << 20, 0);
    assert!(berumus::mtef::parse_mtef(&mtef).is_err_and(|e| format!("{e:?}").contains("toolarge")));
}

#[test]
fn lines_and_columns_of_tables_have_a_limit() {
    let lines = r"\hline ".repeat(300);
    for latex in [format!(r"\begin{{array}}{{c}}{lines}a\end{{array}}"), format!(r"\begin{{array}}{{c}}a\\{lines}\end{{array}}"), format!(r"\begin{{array}}{{{}c}}a\end{{array}}", "|".repeat(300))] {
        assert!(ok("fromLatex", "latex", &latex).contains("255"), "{latex}");
    }
    // Each table is within the limit; together they are not, and the reader stops there.
    let table = format!(r"\begin{{matrix}}{}a\end{{matrix}}", r"a\\".repeat(90) + &"&".repeat(90));
    let answer = call("fromLatex", "latex", &table.repeat(4));
    assert!(answer.contains("err.toolarge") && !answer.contains("\"position\":null"), "{answer}");
    let tree = ok("fromLatex", "latex", r"\begin{array}{*{900}{c}*{900}{c}*{900}{c}}a\end{array}");
    assert!(tree.len() < 5_000, "{}", tree.len());
}

#[test]
fn text_stands_where_no_command_reads_it() {
    let table = "<mtable><mtr><mtd><mi>x</mi></mtd></mtr><mtr><mtd><mo>[</mo><mi>a</mi></mtd></mtr></mtable>";
    let latex = write("toLatex", &ok("fromMathml", "xml", &math(table)));
    assert!(latex.contains("{}["), "{latex}");
    for degrees in ["<mi>x</mi><msup><mo>°</mo><mn>2</mn></msup>", "<msup><mrow><mi>x</mi><mo>°</mo></mrow><mn>2</mn></msup>", "<msup><mi>x</mi><mn>2</mn></msup><mo>°</mo>"] {
        let tree = ok("fromMathml", "xml", &math(degrees));
        let answer = write("toLatex", &tree);
        let latex = answer.strip_prefix("{\"ok\":\"").unwrap().strip_suffix("\"}").unwrap().replace("\\\\", "\\");
        ok("fromLatex", "latex", &latex);
    }
    let words = ok("fromMathml", "xml", &math(r"<mtext>a\</mtext><mtext> over b</mtext>"));
    assert!(write("toStarmath", &words).contains(r#"a\\ \""#), "{}", write("toStarmath", &words));
    assert!(write("toAsciimath", &ok("fromMathml", "xml", &math("<mi>x</mi><mo>^</mo><mi>y</mi>"))).contains(r#"\"^\""#));
}

#[test]
fn uneven_tables_have_a_limit() {
    let cells = "<mtd/>".repeat(1000);
    let table = format!("<mtable><mtr>{cells}</mtr>{}</mtable>", "<mtr><mtd/></mtr>".repeat(1000));
    let small = format!("<mtable><mtr>{}</mtr>{}</mtable>", "<mtd/>".repeat(60), "<mtr><mtd/></mtr>".repeat(60));
    for xml in [math(&table), math(&small.repeat(20))] {
        let answer = call("fromMathml", "xml", &xml);
        let answer = match answer.strip_prefix("{\"ok\":") { Some(t) => write("toOmml", t.strip_suffix('}').unwrap()), None => answer };
        assert!(answer.contains("err.toolarge"), "{}", &answer[..200.min(answer.len())]);
    }
    assert!(call("fromLatex", "latex", r"\begin{array}{*{9999}{*{9999}{c}}}a\end{array}").len() < 100_000);
    ok("fromMathml", "xml", &math(&small));
}
