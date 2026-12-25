//! OpenType math fonts: outlines, metrics and the MATH table, read straight from the font file.
use std::collections::HashMap;
use std::sync::Mutex;
use ttf_parser::gsub::{AlternateSet, SingleSubstitution, SubstitutionSubtable};
use ttf_parser::{math, name_id, Face, GlyphId, OutlineBuilder, Tag};

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Cmd { M(f64, f64), L(f64, f64), Q(f64, f64, f64, f64), C(f64, f64, f64, f64, f64, f64), Z }

/// Advance, the ink's edges, and the outline, in font units.
#[derive(Debug, Default)]
pub struct Glyph { pub w: f64, pub x0: f64, pub y0: f64, pub x1: f64, pub y1: f64, pub path: Vec<Cmd> }

#[derive(Clone, Copy)]
pub struct Part { pub glyph: u16, pub start: f64, pub end: f64, pub full: f64, pub extender: bool }

pub struct Font {
    face: Face<'static>, table: math::Table<'static>, pub upem: f64,
    /// Computer Modern keeps TeX's own parameters; STIX Two gets tighter fractions.
    pub modern: bool, stix: bool,
    script: HashMap<u16, Vec<u16>>, glyphs: Mutex<HashMap<u16, &'static Glyph>>,
}

struct Pen(Vec<Cmd>);
impl OutlineBuilder for Pen {
    fn move_to(&mut self, x: f32, y: f32) { self.0.push(Cmd::M(x as f64, y as f64)) }
    fn line_to(&mut self, x: f32, y: f32) { self.0.push(Cmd::L(x as f64, y as f64)) }
    fn quad_to(&mut self, a: f32, b: f32, x: f32, y: f32) { self.0.push(Cmd::Q(a as f64, b as f64, x as f64, y as f64)) }
    fn curve_to(&mut self, a: f32, b: f32, c: f32, d: f32, x: f32, y: f32) { self.0.push(Cmd::C(a as f64, b as f64, c as f64, d as f64, x as f64, y as f64)) }
    fn close(&mut self) { self.0.push(Cmd::Z) }
}

/// Smallest and largest value of a Bézier curve in one direction.
fn extremes(p: &[f64], out: &mut [f64; 2]) {
    let mut see = |v: f64| { out[0] = out[0].min(v); out[1] = out[1].max(v) };
    see(p[0]);
    see(p[p.len() - 1]);
    let at = |t: f64| { let mut q = p.to_vec(); while q.len() > 1 { q = q.windows(2).map(|w| w[0] + (w[1] - w[0]) * t).collect() } q[0] };
    let mut roots = vec![];
    if let [a, b, c] = *p { roots.push((a - b) / (a - 2.0 * b + c)) }
    if let [a, b, c, d] = *p {
        let (qa, qb, qc) = (d - a + 3.0 * (b - c), 2.0 * (a - 2.0 * b + c), b - a);
        if qa.abs() < 1e-9 { roots.push(-qc / qb) } else {
            let s = (qb * qb - 4.0 * qa * qc).sqrt();
            roots.extend([(-qb + s) / (2.0 * qa), (-qb - s) / (2.0 * qa)]);
        }
    }
    for t in roots { if t > 0.0 && t < 1.0 { see(at(t)) } }
}

impl Font {
    /// The data stays in memory for good; None when it is not a font with a MATH table.
    pub fn new(data: Vec<u8>) -> Option<Font> {
        let index = (0..ttf_parser::fonts_in_collection(&data).unwrap_or(1)).find(|i| Face::parse(&data, *i).is_ok_and(|f| f.tables().math.is_some()))?;
        let face = Face::parse(Box::leak(data.into_boxed_slice()), index).ok()?;
        let table = face.tables().math?;
        table.constants?;
        table.variants?;
        let family = face.names().into_iter().filter(|n| n.name_id == name_id::FULL_NAME || n.name_id == name_id::FAMILY).filter_map(|n| n.to_string()).collect::<String>().replace([' ', '-'], "");
        let mut script = HashMap::new();
        if let Some(gsub) = face.tables().gsub {
            let mut lookups: Vec<u16> = gsub.features.into_iter().filter(|f| f.tag == Tag::from_bytes(b"ssty")).flat_map(|f| f.lookup_indices).collect();
            lookups.sort();
            lookups.dedup();
            for sub in lookups.into_iter().filter_map(|i| gsub.lookups.get(i)).flat_map(|l| l.subtables.into_iter::<SubstitutionSubtable>()) {
                for g in 0..face.number_of_glyphs() {
                    let Some(i) = sub.coverage().get(GlyphId(g)) else { continue };
                    let forms: Vec<u16> = match sub {
                        SubstitutionSubtable::Alternate(a) => a.alternate_sets.get(i).map_or(vec![], |s: AlternateSet| s.alternates.into_iter().take(2).map(|g| g.0).collect()),
                        SubstitutionSubtable::Single(SingleSubstitution::Format1 { delta, .. }) => vec![g.wrapping_add(delta as u16)],
                        SubstitutionSubtable::Single(SingleSubstitution::Format2 { substitutes, .. }) => substitutes.get(i).map_or(vec![], |g| vec![g.0]),
                        _ => vec![],
                    };
                    if !forms.is_empty() { script.insert(g, forms); }
                }
            }
        }
        Some(Font { upem: face.units_per_em() as f64, table, modern: family.contains("LatinModernMath"), stix: family.contains("STIXTwoMath"), script, glyphs: Mutex::default(), face })
    }

    /// One of the font's constants, named as in the OpenType specification.
    pub fn constant(&self, name: &str) -> f64 {
        // TeX's own parameters for Computer Modern, where the font's table has no counterpart.
        if self.modern {
            match name {
                "SuperscriptShiftUpDisplay" => return 413.0, "SubscriptShiftDownAlone" => return 150.0, "StackTopDisplayStyleShiftUp" => return 677.0,
                "SuperscriptBaselineDropMax" => return 386.0, "SubscriptBaselineDropMin" => return 50.0, _ => {}
            }
        }
        if self.stix { match name { "FractionNumeratorShiftUp" => return 450.0, "FractionDenominatorShiftDown" => return 400.0, _ => {} } }
        let c = self.table.constants.unwrap();
        (match name {
            "ScriptPercentScaleDown" => return c.script_percent_scale_down() as f64,
            "ScriptScriptPercentScaleDown" => return c.script_script_percent_scale_down() as f64,
            "RadicalDegreeBottomRaisePercent" => return c.radical_degree_bottom_raise_percent() as f64,
            "DisplayOperatorMinHeight" => return c.display_operator_min_height() as f64,
            "AxisHeight" => c.axis_height(),
            "AccentBaseHeight" => c.accent_base_height(),
            "SubscriptShiftDown" | "SubscriptShiftDownAlone" => c.subscript_shift_down(),
            "SubscriptTopMax" => c.subscript_top_max(),
            "SubscriptBaselineDropMin" => c.subscript_baseline_drop_min(),
            "SuperscriptShiftUp" | "SuperscriptShiftUpDisplay" => c.superscript_shift_up(),
            "SuperscriptShiftUpCramped" => c.superscript_shift_up_cramped(),
            "SuperscriptBottomMin" => c.superscript_bottom_min(),
            "SuperscriptBaselineDropMax" => c.superscript_baseline_drop_max(),
            "SubSuperscriptGapMin" => c.sub_superscript_gap_min(),
            "SuperscriptBottomMaxWithSubscript" => c.superscript_bottom_max_with_subscript(),
            "SpaceAfterScript" => c.space_after_script(),
            "UpperLimitGapMin" => c.upper_limit_gap_min(),
            "UpperLimitBaselineRiseMin" => c.upper_limit_baseline_rise_min(),
            "LowerLimitGapMin" => c.lower_limit_gap_min(),
            "LowerLimitBaselineDropMin" => c.lower_limit_baseline_drop_min(),
            "StackTopShiftUp" => c.stack_top_shift_up(),
            "StackTopDisplayStyleShiftUp" => c.stack_top_display_style_shift_up(),
            "StackBottomShiftDown" => c.stack_bottom_shift_down(),
            "StackBottomDisplayStyleShiftDown" => c.stack_bottom_display_style_shift_down(),
            "StackGapMin" => c.stack_gap_min(),
            "StackDisplayStyleGapMin" => c.stack_display_style_gap_min(),
            "FractionNumeratorShiftUp" => c.fraction_numerator_shift_up(),
            "FractionNumeratorDisplayStyleShiftUp" => c.fraction_numerator_display_style_shift_up(),
            "FractionDenominatorShiftDown" => c.fraction_denominator_shift_down(),
            "FractionDenominatorDisplayStyleShiftDown" => c.fraction_denominator_display_style_shift_down(),
            "FractionNumeratorGapMin" => c.fraction_numerator_gap_min(),
            "FractionNumDisplayStyleGapMin" => c.fraction_num_display_style_gap_min(),
            "FractionRuleThickness" => c.fraction_rule_thickness(),
            "FractionDenominatorGapMin" => c.fraction_denominator_gap_min(),
            "FractionDenomDisplayStyleGapMin" => c.fraction_denom_display_style_gap_min(),
            "OverbarVerticalGap" => c.overbar_vertical_gap(),
            "OverbarRuleThickness" => c.overbar_rule_thickness(),
            "OverbarExtraAscender" => c.overbar_extra_ascender(),
            "UnderbarVerticalGap" => c.underbar_vertical_gap(),
            "UnderbarRuleThickness" => c.underbar_rule_thickness(),
            "UnderbarExtraDescender" => c.underbar_extra_descender(),
            "RadicalVerticalGap" => c.radical_vertical_gap(),
            "RadicalDisplayStyleVerticalGap" => c.radical_display_style_vertical_gap(),
            "RadicalRuleThickness" => c.radical_rule_thickness(),
            "RadicalExtraAscender" => c.radical_extra_ascender(),
            "RadicalKernBeforeDegree" => c.radical_kern_before_degree(),
            "RadicalKernAfterDegree" => c.radical_kern_after_degree(),
            _ => { debug_assert!(false, "{name}"); return 0.0 }
        }).value as f64
    }

    pub fn glyph_of(&self, c: char) -> Option<u16> { self.face.glyph_index(c).map(|g| g.0).filter(|g| *g != 0) }
    /// The glyph's forms for scripts and for scripts of scripts.
    pub fn script_forms(&self, g: u16) -> &[u16] { self.script.get(&g).map_or(&[], |v| v) }

    pub fn glyph(&self, id: u16) -> &'static Glyph {
        let mut cache = self.glyphs.lock().unwrap_or_else(|e| e.into_inner());
        cache.entry(id).or_insert_with(|| {
            let mut pen = Pen(vec![]);
            self.face.outline_glyph(GlyphId(id), &mut pen);
            let (mut xs, mut ys) = ([f64::MAX, f64::MIN], [f64::MAX, f64::MIN]);
            let (mut x, mut y) = (0.0, 0.0);
            for c in &pen.0 {
                match *c {
                    Cmd::M(a, b) => { x = a; y = b; continue }
                    Cmd::L(a, b) => { extremes(&[x, a], &mut xs); extremes(&[y, b], &mut ys); x = a; y = b }
                    Cmd::Q(a, b, c, d) => { extremes(&[x, a, c], &mut xs); extremes(&[y, b, d], &mut ys); x = c; y = d }
                    Cmd::C(a, b, c, d, e, f) => { extremes(&[x, a, c, e], &mut xs); extremes(&[y, b, d, f], &mut ys); x = e; y = f }
                    Cmd::Z => {}
                }
            }
            if xs[0] > xs[1] { xs = [0.0; 2]; ys = [0.0; 2] }
            let r = f64::round_ties_even;
            Box::leak(Box::new(Glyph { w: self.face.glyph_hor_advance(GlyphId(id)).unwrap_or(0) as f64, x0: r(xs[0]), y0: r(ys[0]), x1: r(xs[1]), y1: r(ys[1]), path: pen.0 }))
        })
    }

    pub fn italic(&self, g: u16) -> f64 {
        self.table.glyph_info.and_then(|i| i.italic_corrections).and_then(|i| i.get(GlyphId(g))).map_or(0.0, |v| v.value as f64)
    }
    /// Where the middle of an accent goes.
    pub fn attach(&self, g: u16) -> Option<f64> {
        self.table.glyph_info.and_then(|i| i.top_accent_attachments).and_then(|i| i.get(GlyphId(g))).map(|v| v.value as f64)
    }

    fn construction(&self, g: u16, vertical: bool) -> Option<math::GlyphConstruction<'static>> {
        let v = self.table.variants?;
        if vertical { v.vertical_constructions } else { v.horizontal_constructions }.get(GlyphId(g))
    }
    /// Larger forms with their sizes, in growing order.
    pub fn variants(&self, g: u16, vertical: bool) -> Vec<(u16, f64)> {
        self.construction(g, vertical).map_or(vec![], |c| c.variants.into_iter().map(|v| (v.variant_glyph.0, v.advance_measurement as f64)).collect())
    }
    pub fn parts(&self, g: u16, vertical: bool) -> Vec<Part> {
        self.construction(g, vertical).and_then(|c| c.assembly).map_or(vec![], |a| a.parts.into_iter().map(|p| Part {
            glyph: p.glyph_id.0, start: p.start_connector_length as f64, end: p.end_connector_length as f64, full: p.full_advance as f64, extender: p.part_flags.extender(),
        }).collect())
    }
    pub fn overlap(&self) -> f64 { self.table.variants.map_or(0.0, |v| v.min_connector_overlap as f64) }
}
