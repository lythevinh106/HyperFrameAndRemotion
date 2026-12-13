#!/usr/bin/env python3
"""GPU fail-fast BEN2 subject cutout (images) & 12fps video luma-matte CLI with occlusion guard."""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path
from typing import Any, Callable

VENV_MATTE_DIR = Path(__file__).resolve().parents[1] / ".venv-matte"
if VENV_MATTE_DIR.is_dir() and str(VENV_MATTE_DIR) not in sys.path:
    sys.path.insert(0, str(VENV_MATTE_DIR))

import cv2  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".avif"}
DEFAULT_ROI_FRAC = (0.14, 0.18, 0.86, 0.78)
DEFAULT_TEXT_ZONE_FRAC = (0.10, 0.16, 0.90, 0.38)
DEFAULT_MAX_TEXT_ZONE_COVERAGE = 0.28
DEFAULT_MATTE_FPS = 12.0
IMAGENET_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32).reshape(1, 3, 1, 1)
IMAGENET_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32).reshape(1, 3, 1, 1)


def is_image_file(path: Path) -> bool:
    """Return True when path has a supported static image extension."""
    return path.suffix.lower() in IMAGE_EXTENSIONS


def discover_ben2_model(explicit: str | Path | None = None) -> Path:
    """Locate cached BEN2 ONNX model downloaded by Kinetograph or explicit override."""
    if explicit is not None:
        p = Path(explicit).expanduser().resolve()
        if p.is_file():
            return p
        raise FileNotFoundError(f"BEN2 ONNX model not found: {p}")

    local_app = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
    models_root = Path(local_app) / "kinetograph" / "models"
    if models_root.is_dir():
        for pattern in ("ben2-base-*/model_fp16.onnx", "ben2-base-*/*.onnx"):
            hits = sorted(models_root.glob(pattern))
            if hits:
                return hits[0]
    raise FileNotFoundError(
        f"BEN2 model not found under {models_root}. Run `npx kinetograph matte <video> --model ben2-base` once to fetch it."
    )


def detect_subject_appear_sec(video_path: Path, roi_frac: tuple[float, float, float, float] = DEFAULT_ROI_FRAC) -> float:
    """Estimate first significant frame-to-frame appearance inside center ROI (seconds)."""
    cap = cv2.VideoCapture(str(video_path))
    fps = cap.get(cv2.CAP_PROP_FPS) or 24.0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    prev: np.ndarray | None = None
    best_t = 0.0
    best_diff = -1.0
    for idx in range(min(total, int(fps * 2.5))):
        ok, frame = cap.read()
        if not ok:
            break
        h, w = frame.shape[:2]
        x1, y1 = int(w * roi_frac[0]), int(h * roi_frac[1])
        x2, y2 = int(w * roi_frac[2]), int(h * roi_frac[3])
        gray = cv2.cvtColor(frame[y1:y2, x1:x2], cv2.COLOR_BGR2GRAY).astype(np.float32)
        if prev is not None and (idx / fps) >= 0.35:
            diff = float(np.mean(np.abs(gray - prev)))
            if diff > best_diff:
                best_diff = diff
                best_t = idx / fps
        prev = gray
    cap.release()
    return round(best_t, 3)


def read_media_keyframe(input_path: Path, roi_frac: tuple[float, float, float, float] = DEFAULT_ROI_FRAC) -> tuple[np.ndarray, float]:
    """Read RGB keyframe and estimated appear_sec (0.0 for static images, ~mid/1.6s for video)."""
    if is_image_file(input_path):
        rgb = np.array(Image.open(input_path).convert("RGB"))
        return rgb, 0.0

    cap = cv2.VideoCapture(str(input_path))
    fps = cap.get(cv2.CAP_PROP_FPS) or 24.0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    dur = total / max(1.0, fps)
    target_t = min(1.6, max(0.0, dur * 0.5))
    cap.set(cv2.CAP_PROP_POS_FRAMES, max(0, int(round(target_t * fps))))
    ok, bgr = cap.read()
    cap.release()
    if not ok:
        raise RuntimeError(f"Could not decode keyframe from {input_path}")
    appear_sec = detect_subject_appear_sec(input_path, roi_frac=roi_frac)
    return cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB), appear_sec


def read_video_sample_frames(input_path: Path, fracs: tuple[float, ...] = (0.28, 0.50, 0.78)) -> list[np.ndarray]:
    """Decode RGB sample frames across Phase 1 & Phase 2 video timeline for robust text-zone occlusion pre-check."""
    cap = cv2.VideoCapture(str(input_path))
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open video: {input_path}")
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    frames: list[np.ndarray] = []
    try:
        for frac in fracs:
            idx = max(0, min(max(0, total - 1), int(round(total * frac)))) if total > 0 else 0
            cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
            ok, bgr = cap.read()
            if ok:
                frames.append(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
    finally:
        cap.release()
    if not frames:
        raise RuntimeError(f"Could not decode sample frames from {input_path}")
    return frames


def refine_alpha_mask(alpha: np.ndarray, low: float = 0.30, high: float = 0.86) -> np.ndarray:
    """Trim faint halo alpha while keeping crisp interior subject opacity."""
    return np.clip((alpha.astype(np.float32) - low) / max(1e-4, high - low), 0.0, 1.0)


def measure_text_zone_coverage(
    alpha: np.ndarray,
    zone_frac: tuple[float, float, float, float] = DEFAULT_TEXT_ZONE_FRAC,
) -> float:
    """Measure fraction of the upper headline zone (y=16%..38%) covered by foreground alpha."""
    h, w = alpha.shape[:2]
    x1 = max(0, min(w - 1, int(round(w * zone_frac[0]))))
    y1 = max(0, min(h - 1, int(round(h * zone_frac[1]))))
    x2 = max(x1 + 1, min(w, int(round(w * zone_frac[2]))))
    y2 = max(y1 + 1, min(h, int(round(h * zone_frac[3]))))
    return round(float(np.mean(alpha[y1:y2, x1:x2] > 0.2)), 3)


def create_ort_runner(
    model_path: Path,
    allow_cpu: bool = False,
    ort_module: Any = None,
) -> tuple[Callable[[np.ndarray], np.ndarray], str]:
    """Create BEN2 ONNX inference callable; fails fast if GPU DirectML is unavailable unless allow_cpu=True."""
    if ort_module is None:
        import onnxruntime as ort_module  # noqa: E402

    avail = ort_module.get_available_providers()
    so = ort_module.SessionOptions()
    if "DmlExecutionProvider" in avail:
        so.enable_mem_pattern = False
        so.execution_mode = ort_module.ExecutionMode.ORT_SEQUENTIAL
        providers = ["DmlExecutionProvider"]
    elif allow_cpu:
        so.intra_op_num_threads = min(8, os.cpu_count() or 4)
        providers = ["CPUExecutionProvider"]
    else:
        raise RuntimeError(
            "GPU DirectML (DmlExecutionProvider) unavailable; refusing silent CPU fallback. "
            "Pass --allow-cpu only for explicit CPU debugging."
        )

    sess = ort_module.InferenceSession(str(model_path), sess_options=so, providers=providers)
    active_list = sess.get_providers()
    active = active_list[0] if active_list else ""
    if not allow_cpu and active != "DmlExecutionProvider":
        raise RuntimeError(f"GPU DirectML failed to activate (active provider: {active}); refusing silent CPU fallback.")

    def _run(rgb: np.ndarray) -> np.ndarray:
        h, w = rgb.shape[:2]
        resized = cv2.resize(rgb, (1024, 1024), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
        chw = np.transpose(resized, (2, 0, 1))[None, ...]
        inp = (chw - IMAGENET_MEAN) / IMAGENET_STD
        raw = sess.run(None, {"pixel_values": inp})[0][0, 0]
        if float(raw.min()) < -0.1 or float(raw.max()) > 1.1:
            raw = 1.0 / (1.0 + np.exp(-np.clip(raw, -30.0, 30.0)))
        return cv2.resize(np.clip(raw, 0.0, 1.0), (w, h), interpolation=cv2.INTER_LINEAR)

    return _run, active


def remove_isolated_corner_star(
    alpha: np.ndarray,
    corner_frac: float = 0.18,
    max_area_frac: float = 0.015,
) -> np.ndarray:
    """Zero small isolated components inside bottom-right corner (Nano Banana watermark star)."""
    h, w = alpha.shape
    fg = (alpha > 0.15).astype(np.uint8)
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(fg, connectivity=8)
    cx0 = int(w * (1.0 - corner_frac))
    cy0 = int(h * (1.0 - corner_frac))
    max_area = int(h * w * max_area_frac)
    cleaned = alpha.copy()
    for lbl in range(1, num_labels):
        x, y, _bw, _bh, area = (int(stats[lbl, i]) for i in range(5))
        if x >= cx0 and y >= cy0 and area <= max_area:
            cleaned[labels == lbl] = 0.0
    return cleaned


def chroma_key_rgba(
    rgb: np.ndarray,
    key_color: str = "green",
    clear_corner_star: bool = True,
) -> np.ndarray:
    """Key solid green (#00FF00) or magenta (#FF00FF) standalone asset into RGBA with edge despill."""
    kind = key_color.strip().lower()
    if kind not in ("green", "magenta"):
        raise ValueError(f"Unsupported key_color '{key_color}'; expected 'green' or 'magenta'.")

    rf = rgb[:, :, 0].astype(np.float32)
    gf = rgb[:, :, 1].astype(np.float32)
    bf = rgb[:, :, 2].astype(np.float32)

    excess = (gf - np.maximum(rf, bf)) if kind == "green" else (np.minimum(rf, bf) - gf)
    alpha = 1.0 - np.clip((excess - 24.0) / 56.0, 0.0, 1.0)
    if clear_corner_star:
        alpha = remove_isolated_corner_star(alpha)

    fringe = alpha < 0.95
    if kind == "green":
        gf_clean = np.where(fringe, np.minimum(gf, np.maximum(rf, bf) * 1.05 + 12.0 * alpha), gf)
        rf_clean, bf_clean = rf, bf
    else:
        cap = gf * 1.05 + 12.0 * alpha
        rf_clean = np.where(fringe, np.minimum(rf, cap), rf)
        bf_clean = np.where(fringe, np.minimum(bf, cap), bf)
        gf_clean = gf

    out_rgb = np.stack([rf_clean, gf_clean, bf_clean], axis=-1)
    return np.dstack([np.clip(out_rgb, 0, 255).astype(np.uint8), np.clip(alpha * 255.0, 0, 255).astype(np.uint8)])


def _apply_roi_feather(mask: np.ndarray, pad: int = 14) -> np.ndarray:
    ch, cw = mask.shape
    p = min(pad, ch // 3, cw // 3)
    if p <= 0:
        return mask
    border = np.ones((ch, cw), dtype=np.float32)
    ramp = np.linspace(0.0, 1.0, p, dtype=np.float32)
    border[:p, :] *= ramp[:, None]
    border[-p:, :] *= ramp[::-1, None]
    border[:, :p] *= ramp[None, :]
    border[:, -p:] *= ramp[::-1][None, :]
    return mask * border


def _read_cache_hit(src: Path, artifact_path: Path, meta_json: Path, force: bool) -> dict[str, Any] | None:
    if force or not meta_json.is_file():
        return None
    if meta_json.stat().st_mtime < src.stat().st_mtime:
        return None
    meta = json.loads(meta_json.read_text(encoding="utf-8"))
    mode = str(meta.get("mode") or ("video_luma_matte" if artifact_path.suffix.lower() == ".mp4" else "image_cutout"))

    if mode == "skip_text_occluded":
        return {
            "mode": "skip_text_occluded",
            "cutout_path": None,
            "matte_video_path": None,
            "text_zone_coverage": float(meta.get("text_zone_coverage", 1.0)),
            "appear_sec": float(meta.get("appear_sec", 0.0)),
            "cached": True,
            "provider": str(meta.get("provider", "cache")),
            "elapsed_sec": 0.0,
        }

    if not artifact_path.is_file() or artifact_path.stat().st_mtime < src.stat().st_mtime:
        return None

    return {
        "mode": mode,
        "cutout_path": str(artifact_path) if mode in ("image_cutout", "gemini-chroma-key") else None,
        "matte_video_path": str(artifact_path) if mode == "video_luma_matte" else None,
        "text_zone_coverage": meta.get("text_zone_coverage"),
        "appear_sec": float(meta.get("appear_sec", 0.0)),
        "cached": True,
        "provider": str(meta.get("provider", "cache")),
        "elapsed_sec": 0.0,
    }


def _resolve_outputs(src: Path, output_path: Path | None, is_video_matte: bool = False) -> tuple[Path, Path]:
    if output_path is not None:
        artifact = Path(output_path).expanduser().resolve()
        return artifact, artifact.with_suffix(".json")
    if is_video_matte:
        artifact = src.with_name(f"{src.stem}.luma_matte.mp4")
        return artifact, artifact.with_suffix(".json")
    artifact = src.with_name(f"{src.stem}.cutout.png")
    return artifact, artifact.with_suffix(".json")


def generate_video_luma_matte(
    src: Path,
    out_mp4: Path,
    infer: Callable[[np.ndarray], np.ndarray],
    matte_fps: float = DEFAULT_MATTE_FPS,
    ffmpeg_bin: str | None = None,
) -> dict[str, Any]:
    """Extract per-frame GPU BEN2 grayscale luma-matte H.264 MP4 sampled at <= matte_fps."""
    resolved_ffmpeg = ffmpeg_bin or shutil.which("ffmpeg")
    if not resolved_ffmpeg:
        raise FileNotFoundError("ffmpeg executable not found on PATH for video luma-matte encoding.")

    cap = cv2.VideoCapture(str(src))
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open video for luma-matte generation: {src}")

    src_fps = float(cap.get(cv2.CAP_PROP_FPS) or 24.0)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    out_fps = min(src_fps, max(1.0, float(matte_fps)))
    step = src_fps / out_fps

    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    proc = subprocess.Popen(
        [
            resolved_ffmpeg,
            "-y",
            "-loglevel",
            "error",
            "-f",
            "rawvideo",
            "-vcodec",
            "rawvideo",
            "-pix_fmt",
            "bgr24",
            "-s",
            f"{width}x{height}",
            "-r",
            f"{out_fps:.6f}",
            "-i",
            "-",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-crf",
            "16",
            "-preset",
            "fast",
            "-an",
            str(out_mp4),
        ],
        stdin=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    out_frames = 0
    src_idx = 0
    next_pick = 0.0
    covs: list[float] = []
    try:
        while True:
            ok, bgr = cap.read()
            if not ok:
                break
            if src_idx + 1e-6 >= next_pick:
                rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
                alpha = refine_alpha_mask(infer(rgb))
                covs.append(float(np.mean(alpha > 0.5)))
                luma = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)
                matte_bgr = np.repeat(luma[:, :, None], 3, axis=2)
                assert proc.stdin is not None
                proc.stdin.write(matte_bgr.tobytes())
                out_frames += 1
                next_pick += step
            src_idx += 1

        assert proc.stdin is not None
        proc.stdin.close()
        stderr_bytes = proc.stderr.read() if proc.stderr else b""
        rc = proc.wait()
        if rc != 0 or out_frames == 0:
            detail = stderr_bytes.decode("utf-8", errors="replace").strip()
            raise RuntimeError(f"ffmpeg luma-matte encode failed (rc={rc}, frames={out_frames}): {detail}")
    finally:
        cap.release()

    return {
        "frames": out_frames,
        "matte_fps": round(out_fps, 3),
        "avg_fg_coverage": round(sum(covs) / max(1, len(covs)), 3),
    }


def matte_subject(
    input_path: Path,
    output_path: Path | None = None,
    model_path: Path | None = None,
    force: bool = False,
    allow_cpu: bool = False,
    roi_frac: tuple[float, float, float, float] = DEFAULT_ROI_FRAC,
    matte_fps: float = DEFAULT_MATTE_FPS,
    max_text_zone_coverage: float = DEFAULT_MAX_TEXT_ZONE_COVERAGE,
    force_text_behind: bool = False,
    read_fn: Callable[[Path], tuple[np.ndarray, float]] | None = None,
    runner_factory: Callable[[], tuple[Callable[[np.ndarray], np.ndarray], str]] | None = None,
    video_matte_fn: Callable[[Path, Path, Callable[[np.ndarray], np.ndarray], float], dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Generate pixel-locked GPU cutout PNG (static images) or 12fps luma-matte MP4 (videos) with text-zone guard."""
    src = Path(input_path).expanduser().resolve()
    if not src.is_file():
        raise FileNotFoundError(f"Input media not found: {src}")

    explicit_png = output_path is not None and Path(output_path).suffix.lower() == ".png"
    is_video_matte = (not is_image_file(src)) and (not explicit_png)
    artifact_path, meta_json = _resolve_outputs(src, output_path, is_video_matte=is_video_matte)
    cached = _read_cache_hit(src, artifact_path, meta_json, force=force)
    if cached is not None:
        return cached

    t0 = time.perf_counter()
    rgb, appear_sec = read_fn(src) if read_fn else read_media_keyframe(src, roi_frac=roi_frac)
    if runner_factory is not None:
        infer, provider = runner_factory()
    else:
        resolved_model = discover_ben2_model(model_path)
        infer, provider = create_ort_runner(resolved_model, allow_cpu=allow_cpu)

    h, w = rgb.shape[:2]
    alpha_full = infer(rgb)
    cov_full = float(np.mean(alpha_full > 0.5))

    used_roi = False
    if (not is_video_matte) and cov_full > 0.65:
        used_roi = True
        x1, y1 = int(round(w * roi_frac[0])), int(round(h * roi_frac[1]))
        x2, y2 = int(round(w * roi_frac[2])), int(round(h * roi_frac[3]))
        crop_alpha = _apply_roi_feather(infer(rgb[y1:y2, x1:x2]))
        alpha = np.zeros((h, w), dtype=np.float32)
        alpha[y1:y2, x1:x2] = crop_alpha
    else:
        alpha = alpha_full

    alpha = refine_alpha_mask(alpha)
    text_zone_cov = measure_text_zone_coverage(alpha)
    if is_video_matte and read_fn is None:
        for sample_rgb in read_video_sample_frames(src):
            sample_alpha = refine_alpha_mask(infer(sample_rgb))
            text_zone_cov = max(text_zone_cov, measure_text_zone_coverage(sample_alpha))
            if text_zone_cov >= max_text_zone_coverage:
                break

    if (not force_text_behind) and text_zone_cov >= max_text_zone_coverage:
        elapsed = round(time.perf_counter() - t0, 3)
        meta_json.parent.mkdir(parents=True, exist_ok=True)
        meta_json.write_text(
            json.dumps(
                {
                    "mode": "skip_text_occluded",
                    "source": str(src),
                    "appear_sec": appear_sec,
                    "provider": provider,
                    "text_zone_coverage": text_zone_cov,
                    "max_text_zone_coverage": max_text_zone_coverage,
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )
        return {
            "mode": "skip_text_occluded",
            "cutout_path": None,
            "matte_video_path": None,
            "text_zone_coverage": text_zone_cov,
            "appear_sec": appear_sec,
            "cached": False,
            "provider": provider,
            "elapsed_sec": elapsed,
        }

    if is_video_matte:
        matte_impl = video_matte_fn or generate_video_luma_matte
        v_stats = matte_impl(src, artifact_path, infer, matte_fps)
        elapsed = round(time.perf_counter() - t0, 3)
        meta_json.parent.mkdir(parents=True, exist_ok=True)
        meta_json.write_text(
            json.dumps(
                {
                    "mode": "video_luma_matte",
                    "source": str(src),
                    "appear_sec": 0.0,
                    "provider": provider,
                    "text_zone_coverage": text_zone_cov,
                    **v_stats,
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )
        return {
            "mode": "video_luma_matte",
            "cutout_path": None,
            "matte_video_path": str(artifact_path),
            "text_zone_coverage": text_zone_cov,
            "appear_sec": 0.0,
            "cached": False,
            "provider": provider,
            "elapsed_sec": elapsed,
            **v_stats,
        }

    artifact_path.parent.mkdir(parents=True, exist_ok=True)
    rgba = np.dstack([rgb.astype(np.uint8), np.clip(alpha * 255.0, 0, 255).astype(np.uint8)])
    Image.fromarray(rgba, mode="RGBA").save(artifact_path)

    elapsed = round(time.perf_counter() - t0, 3)
    meta_json.write_text(
        json.dumps(
            {
                "mode": "image_cutout",
                "source": str(src),
                "appear_sec": appear_sec,
                "provider": provider,
                "used_roi": used_roi,
                "cov_full": round(cov_full, 3),
                "cov_final": round(float(np.mean(alpha > 0.5)), 3),
                "text_zone_coverage": text_zone_cov,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    return {
        "mode": "image_cutout",
        "cutout_path": str(artifact_path),
        "matte_video_path": None,
        "text_zone_coverage": text_zone_cov,
        "appear_sec": appear_sec,
        "cached": False,
        "provider": provider,
        "used_roi": used_roi,
        "elapsed_sec": elapsed,
    }


def chroma_key_cutout(
    input_path: Path,
    output_path: Path | None = None,
    key_color: str = "green",
    appear_sec: float = 0.0,
    force: bool = False,
    clear_corner_star: bool = True,
) -> dict[str, Any]:
    """Key solid green/magenta standalone asset into cached RGBA cutout PNG."""
    src = Path(input_path).expanduser().resolve()
    if not src.is_file():
        raise FileNotFoundError(f"Input image not found: {src}")

    out_png, meta_json = _resolve_outputs(src, output_path, is_video_matte=False)
    cached = _read_cache_hit(src, out_png, meta_json, force=force)
    if cached is not None:
        return cached

    t0 = time.perf_counter()
    rgb = np.array(Image.open(src).convert("RGB"))
    rgba = chroma_key_rgba(rgb, key_color=key_color, clear_corner_star=clear_corner_star)
    out_png.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, mode="RGBA").save(out_png)

    elapsed = round(time.perf_counter() - t0, 3)
    fg_cov = round(float(np.mean(rgba[:, :, 3] > 128)), 3)
    meta_json.write_text(
        json.dumps(
            {
                "mode": "gemini-chroma-key",
                "source": str(src),
                "appear_sec": float(appear_sec),
                "provider": "gemini-chroma-key",
                "key_color": key_color,
                "fg_coverage": fg_cov,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    return {
        "mode": "gemini-chroma-key",
        "cutout_path": str(out_png),
        "matte_video_path": None,
        "appear_sec": float(appear_sec),
        "cached": False,
        "provider": "gemini-chroma-key",
        "key_color": key_color,
        "elapsed_sec": elapsed,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="GPU fail-fast BEN2 subject cutout (images) & 12fps video luma-matte CLI with occlusion guard."
    )
    parser.add_argument("--input", required=True, help="Source image or video path")
    parser.add_argument("--output", default=None, help="Optional output PNG or MP4 path")
    parser.add_argument("--model-path", default=None, help="Optional explicit BEN2 ONNX path")
    parser.add_argument("--matte-fps", type=float, default=DEFAULT_MATTE_FPS, help="Video luma-matte sampling FPS (default: 12)")
    parser.add_argument("--max-text-zone-coverage", type=float, default=DEFAULT_MAX_TEXT_ZONE_COVERAGE, help="Skip behind-text matte when upper zone occlusion >= threshold (default: 0.35)")
    parser.add_argument("--force-text-behind", action="store_true", help="Ignore upper text-zone occlusion guard")
    parser.add_argument("--chroma-key", action="store_true", help="Key standalone solid #00FF00/#FF00FF asset")
    parser.add_argument("--key-color", choices=("green", "magenta"), default="green", help="Chroma background color")
    parser.add_argument("--appear-sec", type=float, default=0.0, help="Subject appearance offset in seconds (chroma-key)")
    parser.add_argument("--keep-corner-star", action="store_true", help="Do not strip isolated bottom-right watermark star")
    parser.add_argument("--force", action="store_true", help="Recompute matte even if fresh cache exists")
    parser.add_argument("--allow-cpu", action="store_true", help="Explicitly allow CPU fallback when GPU DirectML fails")
    args = parser.parse_args(argv)

    if args.chroma_key:
        result = chroma_key_cutout(
            input_path=Path(args.input),
            output_path=Path(args.output) if args.output else None,
            key_color=args.key_color,
            appear_sec=args.appear_sec,
            force=args.force,
            clear_corner_star=not args.keep_corner_star,
        )
    else:
        result = matte_subject(
            input_path=Path(args.input),
            output_path=Path(args.output) if args.output else None,
            model_path=Path(args.model_path) if args.model_path else None,
            force=args.force,
            allow_cpu=args.allow_cpu,
            matte_fps=args.matte_fps,
            max_text_zone_coverage=args.max_text_zone_coverage,
            force_text_behind=args.force_text_behind,
        )
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
