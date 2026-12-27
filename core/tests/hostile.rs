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
