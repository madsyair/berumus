//! The interface to the add-ins: a JSON request in, a JSON answer out.
//!
//! `{"op":"toLatex","tree":...}` -> `{"ok":...}` or `{"error":{"key","message","arg","position"}}`.
//! Wherever a tree is wanted, `"latex":"..."` may be given instead.  Bytes travel as base64.
use crate::ast::*;
use crate::font::Font;
use crate::json::{base64, unbase64, J};
use crate::render::Picture;
use crate::{asciimath, chars, latex, look, mathml, mtef, omml, starmath};
use std::sync::Mutex;

static FONTS: Mutex<Vec<(String, &'static Font)>> = Mutex::new(vec![]);

/// Register an OpenType math font (.otf, .ttf, .ttc) under a name of the caller's choice.
pub fn load_font(name: &str, data: Vec<u8>) -> bool {
    let Some(font) = Font::new(data) else { return false };
    let mut fonts = FONTS.lock().unwrap_or_else(|e| e.into_inner());
    fonts.retain(|f| f.0 != name);
    fonts.push((name.into(), Box::leak(Box::new(font))));
    true
}
pub fn has_font(name: &str) -> bool { find_font(name).is_some() }
fn find_font(name: &str) -> Option<&'static Font> {
    let fonts = FONTS.lock().unwrap_or_else(|e| e.into_inner());
    fonts.iter().find(|f| f.0 == name || name.is_empty()).map(|f| f.1)
}

/// Answer one request.
pub fn call(request: &str) -> String {
    let answer = match J::parse(request) {
        None => err("err.damaged", "the request is not valid"),
        Some(j) => run(&j),
    };
    let mut out = String::new();
    match answer {
        Ok(j) => J::obj(vec![("ok", j)]),
        Err(e) => J::obj(vec![("error", J::obj(vec![("key", J::s(e.key)), ("message", J::s(e.message)),
            ("arg", e.arg.map_or(J::Null, J::Str)), ("position", e.position.map_or(J::Null, |p| J::Num(p as f64)))]))]),
    }.write(&mut out);
    out
}

fn run(j: &J) -> Res<J> {
    let st = |k: &str| j.get(k).and_then(J::as_str).unwrap_or("");
    let num = |k: &str| j.get(k).and_then(J::as_f64).unwrap_or(0.0);
    let flag = |k: &str| j.get(k).is_some_and(J::truthy);
    let tree = || match (j.get("tree"), j.get("latex").and_then(J::as_str)) {
        (Some(t), _) => from_json(t).and_then(complete),
        (_, Some(l)) => latex::from_latex(l).and_then(complete),
        _ => err("err.damaged", "the request has no equation"),
    };
    let data = || unbase64(st("data")).map_or_else(|| err("err.damaged", "the equation data is damaged"), Ok);
    let style = |k: &str| word(st(k)).map_or_else(|| err("err.damaged", "unknown style"), Ok);
    let answer = |t: Node| complete(t).map(|t| to_json(&t));
    let bytes = |b: Vec<u8>| Ok(J::Str(base64(&b)));
    let texts = |v: Vec<&'static str>| J::Arr(v.into_iter().map(J::s).collect());
    let looks = || omml::Look { size: num("size"), colour: st("colour").into(), font: st("font").into() };
    match st("op") {
        "version" => Ok(J::s(env!("CARGO_PKG_VERSION"))),
        "commands" => Ok(texts(latex::command_names())),
        "fromLatex" => answer(latex::from_latex(st("latex"))?),
        "toLatex" => Ok(J::Str(latex::to_latex(&tree()?))),
        // Equation in a MathType object (.bin), a MathType picture (.wmf), or bare MTEF.
        "readFile" => answer(mtef::read_file(&data()?)?),
        "fromMtef" => answer(mtef::parse_mtef(&data()?)?),
        "toMtef" => bytes(mtef::write_mtef(&tree()?, flag("inline"), num("size"))?),
        "toOle" => bytes(mtef::write_ole(&tree()?, flag("inline"), num("size"))?),
        "fromMathml" => answer(mathml::from_mathml(st("xml"))?),
        "toMathml" => Ok(J::Str(mathml::to_mathml(&tree()?, flag("display")))),
        "fromOmml" => answer(omml::from_omml(st("xml"), num("around"))?),
        "toOmml" => Ok(J::Str(omml::to_omml(&tree()?, &looks()))),
        "restyleOmml" => Ok(J::Str(omml::restyle_omml(st("xml"), &looks())?)),
        "toStarmath" => { let (s, w) = starmath::to_starmath(&tree()?); Ok(J::obj(vec![("text", J::Str(s)), ("warnings", texts(w))])) }
        "toAsciimath" => Ok(J::Str(asciimath::to_asciimath(&tree()?))),
        "setStyle" => answer(look::set_style(&tree()?, style("style")?)),
        "hasStyle" => Ok(J::Bool(look::has_style(&tree()?, st("style")))),
        "dress" => answer(look::dress(&tree()?, style("letters")?, num("sup"), num("sub"))),
        "picture" => {
            let tree = tree()?;
            let Some(font) = find_font(st("font")) else { return err_arg("err.font", "the font %s is not loaded", st("font")) };
            let colour = Some(st("colour")).filter(|c| c.len() == 6 && *c != "000000");
            let p = Picture::new(&tree, font, num("size"), flag("display"), colour, flag("halfPoint"));
            let mut out = vec![("width", J::Num(p.width)), ("height", J::Num(p.height)), ("ascent", J::Num(p.ascent)), ("descent", J::Num(p.descent)),
                ("missing", J::Str(p.missing.iter().collect()))];
            if flag("svg") { out.push(("svg", J::Str(p.svg(&latex::to_latex(&tree), flag("shared"))))) }
            if flag("wmf") { out.push(("wmf", J::Str(base64(&p.wmf(Some(&tree).filter(|_| flag("equation")))?)))) }
            if flag("polygons") {
                let r = |v: f64| J::Num((v * 1000.0).round() / 1000.0);
                out.push(("polygons", J::Arr(p.polygons().into_iter().map(|(c, contours)| J::obj(vec![
                    ("colour", J::Str(c.iter().map(|b| format!("{b:02X}")).collect())),
                    ("contours", J::Arr(contours.into_iter().map(|c| J::Arr(c.into_iter().flat_map(|(x, y)| [r(x), r(y)]).collect())).collect())),
                ])).collect())));
            }
            Ok(J::obj(out))
        }
        "splitRelation" => { let (a, b) = latex::split_relation(&tree()?); Ok(J::Arr(vec![to_json(&a), to_json(&b)])) }
        "alphabet" => Ok(J::Str(st("text").chars().map(|c| chars::alphabet(st("style"), c)).collect())),
        op => err_arg("err.damaged", "unknown request %s", op),
    }
}
