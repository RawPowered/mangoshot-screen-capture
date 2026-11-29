# MangoShot 0.8.0 Architecture Recovery (development preview)

Overlay baseline: 0.7.60, source 98ebffbe356d18f86b4d4b09cdb8a1fad04ce1ce. Back up the extension and projects, extract over the existing directory, reload. Native companion is unchanged.

- Clean master defaults on. Source-time capture camera mode is preserved without forced keyframe conversion. Cursor regions use retained validated telemetry, with explicit partial-data warnings. Existing projects should be backed up before reopening.
- Export offers explicit resolution, frame rate, video/audio bitrate and audio inclusion. Final rendering is the default; unchanged-source copies are an explicit opt-out.
- Compatibility is the default encoder. Timestamped MP4 is experimental; select it explicitly. It uses WebCodecs AVC/AAC, shared composition, explicit timestamps, local PCM mixing and sampled decoded-frame checks. No automatic raw fallback. It excludes secondary tracks and transitions, has a ten-minute sequence limit and memory/codec constraints. WebM remains compatibility. No promise of Windows codec availability or speed.
- Contextual tool groups, animation presets and visual easing preview. Shape reveal is stored in canonical keys. Existing keyframes are replaced only after confirmation.

Qualification: 25 focused source/model checks passed in the repository orchestration runtime; 15 selected JS files compiled there. Independent FFmpeg fixture: the muxer blob 081a4cd45ea57d0e7e0a771f036fc67d126b9067 remuxed 60 AVC frames and stereo AAC; decoded video and PCM matched the fixture exactly. This is not a full browser test. Local browser test pages are blocked by environment policy; actual capture, A/V drift, encoded effects, UI layout and end-to-end playback require Windows validation. No stable-release certification.
