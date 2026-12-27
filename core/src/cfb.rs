//! Minimal OLE2 / Compound File reader and writer.
//! Every chain walk is bounded, so a damaged file gives an error and never loops.
use crate::ast::{err, Res};

pub const MAGIC: [u8; 8] = [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1];
const MAXREG: u32 = 0xFFFF_FFFA;
const END: u32 = 0xFFFF_FFFE;
const FREE: u32 = 0xFFFF_FFFF;

fn damaged<T>() -> Res<T> { err("err.damaged", "the equation data is damaged") }
pub fn u16_at(d: &[u8], i: usize) -> Option<u16> { Some(u16::from_le_bytes(d.get(i..i + 2)?.try_into().ok()?)) }
pub fn u32_at(d: &[u8], i: usize) -> Option<u32> { Some(u32::from_le_bytes(d.get(i..i + 4)?.try_into().ok()?)) }
fn words(d: &[u8]) -> Vec<u32> { d.chunks_exact(4).map(|c| u32::from_le_bytes(c.try_into().unwrap())).collect() }

/// Sectors of a chain; `sector(n)` gives the bytes of one.  In a sound file a chain has no sector twice, so it is no
/// longer than `most`, the sectors there are; the table alone can promise far more than the file holds.
fn chain<'a>(start: u32, table: &[u32], sector: impl Fn(u32) -> Option<&'a [u8]>, pad: usize, most: usize) -> Option<Vec<u8>> {
    let (mut out, mut n, mut left) = (vec![], start, table.len().min(most));
    while n < MAXREG {
        if left == 0 { return None; }
        left -= 1;
        let s = sector(n)?;
        out.extend_from_slice(s);
        out.resize(out.len() + pad.saturating_sub(s.len()), 0);
        n = *table.get(n as usize)?;
    }
    Some(out)
}

/// One stream by name; Ok(None) when the file has no such stream.
pub fn read_stream(d: &[u8], name: &str) -> Res<Option<Vec<u8>>> { read(d, name).map_or_else(damaged, Ok) }

fn read(d: &[u8], name: &str) -> Option<Option<Vec<u8>>> {
    if d.len() < 512 || d[..8] != MAGIC { return None; }
    let shift = u16_at(d, 30)?;
    if !(shift == 9 || shift == 12) || u16_at(d, 32)? != 6 { return None; }
    let ss = 1usize << shift;
    let sector = |n: u32| { let o = (n as usize).checked_add(1)?.checked_mul(ss)?; d.get(o..d.len().min(o + ss)).filter(|s| !s.is_empty()) };
    let (dir, cutoff, minifat, nmini) = (u32_at(d, 48)?, u32_at(d, 56)?, u32_at(d, 60)?, u32_at(d, 64)?);
    let mut fat_sectors = words(&d[76..512]);
    let (mut difat, mut left) = (u32_at(d, 68)?, (u32_at(d, 72)? as usize).min(d.len() / ss + 1));
    while difat < MAXREG && left > 0 {
        let mut w = words(sector(difat)?);
        difat = w.pop()?;
        fat_sectors.extend(w);
        left -= 1;
    }
    let mut fat = vec![];
    let most = d.len() / ss + 1;
    for s in fat_sectors.into_iter().filter(|s| *s < MAXREG).take(most) {
        fat.extend(words(sector(s)?));
        fat.resize(fat.len().div_ceil(ss / 4) * (ss / 4), FREE);
    }
    let mini_table = if nmini > 0 { words(&chain(minifat, &fat, sector, ss, most)?) } else { vec![] };
    let entries = chain(dir, &fat, sector, ss, most)?;
    let entry = |e: &[u8]| -> Option<(String, u8, u32, u32)> {
        let n = (u16_at(e, 64)? as usize).clamp(2, 64) - 2;
        let units: Vec<u16> = e[..n].chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect();
        Some((String::from_utf16_lossy(&units), e[66], u32_at(e, 116)?, u32_at(e, 120)?))
    };
    let entries: Vec<_> = entries.chunks_exact(128).filter_map(entry).collect();
    let Some((_, _, start, size)) = entries.iter().find(|e| e.1 == 2 && e.0.eq_ignore_ascii_case(name)) else { return Some(None) };
    let mut data = if *size < cutoff {
        let root = entries.iter().find(|e| e.1 == 5)?;
        let mini = chain(root.2, &fat, sector, ss, most)?;
        chain(*start, &mini_table, |n| mini.get(n as usize * 64..mini.len().min(n as usize * 64 + 64)).filter(|s| !s.is_empty()), 0, mini.len().div_ceil(64))?
    } else { chain(*start, &fat, sector, ss, most)? };
    if data.len() < *size as usize { return None; }
    data.truncate(*size as usize);
    Some(Some(data))
}

fn put(o: &mut Vec<u8>, v: &[u32]) { for x in v { o.extend(x.to_le_bytes()) } }

fn entry(name: &str, kind: u8, links: [i32; 3], clsid: &[u8; 16], start: u32, size: usize) -> Vec<u8> {
    let mut o: Vec<u8> = name.encode_utf16().flat_map(u16::to_le_bytes).collect();
    let n = o.len();
    o.resize(64, 0);
    o.extend((if name.is_empty() { 0 } else { n as u16 + 2 }).to_le_bytes());
    o.extend([kind, 1]);
    for l in links { o.extend(l.to_le_bytes()) }
    o.extend(clsid);
    o.extend([0; 20]);
    put(&mut o, &[start, size as u32, 0]);
    o
}

/// Compound file (version 3) with the streams directly under the root.
pub fn build(mut streams: Vec<(&str, Vec<u8>)>, clsid: &[u8; 16]) -> Res<Vec<u8>> {
    // Directory siblings are ordered by name length, then upper-case name.
    streams.sort_by_key(|s| (s.0.encode_utf16().count(), s.0.to_uppercase()));
    let (mut mini, mut minifat) = (vec![], vec![]);
    let mut starts = vec![];
    for (_, data) in &streams {
        if data.len() >= 4096 { starts.push(None); continue; }
        let n = data.len().div_ceil(64);
        let first = minifat.len() as u32;
        starts.push(Some(if n > 0 { first } else { END }));
        for i in 1..=n as u32 { minifat.push(if i == n as u32 { END } else { first + i }) }
        mini.extend(data);
        mini.resize(mini.len().div_ceil(64) * 64, 0);
    }
    let (mut body, mut fat): (Vec<u8>, Vec<u32>) = (vec![], vec![]);
    let mut add = |data: &[u8]| -> u32 {
        if data.is_empty() { return END; }
        let (first, n) = (fat.len() as u32, data.len().div_ceil(512) as u32);
        for i in 1..=n { fat.push(if i == n { END } else { first + i }) }
        body.extend(data);
        body.resize(body.len().div_ceil(512) * 512, 0);
        first
    };
    let dir_len = (streams.len() + 1).div_ceil(4) * 512;
    let dir_start = add(&vec![0; dir_len]);
    minifat.resize(minifat.len().div_ceil(128) * 128, FREE);
    let mut raw = vec![];
    put(&mut raw, &minifat);
    let minifat_start = add(&raw);
    let mini_start = add(&mini);
    let starts: Vec<u32> = starts.iter().zip(&streams).map(|(s, (_, d))| s.unwrap_or_else(|| add(d))).collect();

    // Balanced tree over the sorted streams (entry i+1 is stream i).
    fn tree(lo: i32, hi: i32, links: &mut [[i32; 3]]) -> i32 {
        if lo > hi { return -1; }
        let mid = (lo + hi) / 2;
        links[mid as usize] = [tree(lo, mid - 1, links), tree(mid + 1, hi, links), -1];
        mid
    }
    let mut links = vec![[-1; 3]; streams.len() + 1];
    let child = tree(1, streams.len() as i32, &mut links);
    let mut dir = entry("Root Entry", 5, [-1, -1, child], clsid, mini_start, mini.len());
    for (i, (name, data)) in streams.iter().enumerate() { dir.extend(entry(name, 2, links[i + 1], &[0; 16], starts[i], data.len())) }
    while dir.len() < dir_len { dir.extend(entry("", 0, [-1; 3], &[0; 16], 0, 0)) }
    body[..dir_len].copy_from_slice(&dir);

    let mut nfat = 1;
    while nfat * 128 < fat.len() + nfat { nfat += 1 }
    if nfat > 109 { return err("err.toolarge", "the equation is too large"); }
    let fat_start = fat.len();
    fat.resize(fat_start + nfat, 0xFFFF_FFFD);
    fat.resize(nfat * 128, FREE);
    let mut o = MAGIC.to_vec();
    o.extend([0; 16]);
    for w in [0x3Eu16, 3, 0xFFFE, 9, 6] { o.extend(w.to_le_bytes()) }
    o.extend([0; 6]);
    put(&mut o, &[0, nfat as u32, dir_start, 0, 4096, minifat_start, minifat.len() as u32 / 128, END, 0]);
    put(&mut o, &(0..109).map(|i| if i < nfat { (fat_start + i) as u32 } else { FREE }).collect::<Vec<_>>());
    o.extend(body);
    put(&mut o, &fat);
    Ok(o)
}
