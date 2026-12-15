//! Presentation policy adapted from PhotoCraft's launch override concept.
//! Source: storytold/photocraft @ 3dbfc40bddf378e28521794d92367a9d8b6eaf08,
//! apps/photocraft/src/presentation.rs; MIT. See THIRD_PARTY_NOTICES.txt.
use eframe::wgpu::PresentMode;
#[derive(Debug)]
pub struct Settings{pub mode:PresentMode,pub latency:u32,pub no_vsync:bool}
pub fn settings()->Settings{
 let no_vsync=std::env::args().any(|a|a=="--low-latency");
 let mode=if no_vsync{PresentMode::AutoNoVsync}else{PresentMode::AutoVsync};
 let latency=std::env::var("MANGO_FORGE_FRAME_LATENCY").ok().and_then(|v|v.parse::<u32>().ok()).filter(|n|(1..=3).contains(n)).unwrap_or(1);
 Settings{mode,latency,no_vsync}
}
