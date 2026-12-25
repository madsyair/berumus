//! C functions, the same in the WebAssembly module and in the native library.
//!
//! Memory: the caller gets a block from eq_alloc, fills it, and gives it back with eq_free.
//! Answers of eq_call are blocks too: four bytes with the length (little endian), then UTF-8 text;
//! give them back with eq_free(answer, 4 + length).
use crate::api;

fn block(len: usize) -> std::alloc::Layout { std::alloc::Layout::from_size_align(len.max(1), 8).unwrap() }

/// # Safety
/// The block must be given back with eq_free and the same length.
#[no_mangle]
pub unsafe extern "C" fn eq_alloc(len: usize) -> *mut u8 { if len > isize::MAX as usize - 8 { return std::ptr::null_mut(); } std::alloc::alloc(block(len)) }
/// # Safety
/// p and len must be those of a block from eq_alloc or eq_call.
#[no_mangle]
pub unsafe extern "C" fn eq_free(p: *mut u8, len: usize) { if !p.is_null() { std::alloc::dealloc(p, block(len)) } }

unsafe fn bytes(p: *const u8, len: usize) -> Vec<u8> { if p.is_null() { vec![] } else { std::slice::from_raw_parts(p, len).to_vec() } }

/// Run f where deep formulas cannot overflow the caller's stack and a panic cannot reach it.
fn guarded<T: Send + 'static>(f: impl FnOnce() -> T + Send + 'static) -> Option<T> {
    #[cfg(target_arch = "wasm32")]
    { Some(f()) }
    #[cfg(not(target_arch = "wasm32"))]
    { std::thread::Builder::new().stack_size(if cfg!(target_pointer_width = "32") { 64 } else { 256 } << 20).spawn(f).ok()?.join().ok() }
}

/// # Safety
/// request must point to len bytes.
#[no_mangle]
pub unsafe extern "C" fn eq_call(request: *const u8, len: usize) -> *mut u8 {
    let request = bytes(request, len);
    let answer = guarded(move || api::call(&String::from_utf8_lossy(&request)))
        .unwrap_or_else(|| r#"{"error":{"key":"err.damaged","message":"the equation cannot be handled","arg":null,"position":null}}"#.into());
    let p = eq_alloc(4 + answer.len());
    if !p.is_null() {
        std::ptr::copy_nonoverlapping((answer.len() as u32).to_le_bytes().as_ptr(), p, 4);
        std::ptr::copy_nonoverlapping(answer.as_ptr(), p.add(4), answer.len());
    }
    p
}

/// Register a math font file under a name.  -> 1, or 0 when it is not a font with a MATH table
/// # Safety
/// Both pointers must point to as many bytes as said.
#[no_mangle]
pub unsafe extern "C" fn eq_load_font(name: *const u8, name_len: usize, data: *const u8, len: usize) -> i32 {
    let (name, data) = (bytes(name, name_len), bytes(data, len));
    guarded(move || api::load_font(&String::from_utf8_lossy(&name), data)).unwrap_or(false) as i32
}
