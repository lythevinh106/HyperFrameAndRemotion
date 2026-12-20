# Parallax Kinetograph Modules

Thư mục mã nguồn Kinetograph/Remotion tách rời (`0%` đụng `src/index.tsx`, `src/motion-styles.tsx` và các file PoC cũ), tuân thủ [CONTRACT.md](../../../filmcraft/MCP%20And%20Skill/ParallaxSkill/CONTRACT.md):

- `types.ts` — Interface chuẩn `ParallaxSceneProps` (5 slot ngữ nghĩa `bg / mid_back / subject / fg / text_assets`, `occlusion_front`, `mode: linear | intro | loop`).
- `motions/` — 4 `Motions` lõi (`dolly-breath`, `slow-pull-back`, `volumetric-cloud-rise`, `organic-float-3d`) + 5 `atmosphere` (`sun-rays`, `gold-dust`, `mist-veils`, `rain-drift`, `film-grain`) + `registry.ts`.
- `text-effects/` — 3 `font` (`depth-serif`, `chapter-pill`, `fade-rise-quote`) + 3 `ai_slice` (`stamp-snap-words`, `vapor-condense-words`, `contour-ribbon-loop`) + `registry.tsx`.
- `parallax-styles.tsx` — Entry duy nhất (`ParallaxLinear`, `ParallaxIntro`, `ParallaxLoop`).
