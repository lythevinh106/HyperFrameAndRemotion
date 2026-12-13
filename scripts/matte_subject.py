#!/usr/bin/env python3
"""GPU-accelerated (DirectML -> CPU fallback) BEN2 subject cutout CLI with sidecar caching."""

from __future__ import annotations

import argparse
import json
import os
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


def refine_alpha_mask(alpha: np.ndarray, low: float = 0.30, high: float = 0.86) -> np.ndarray:
    """Trim faint halo alpha while keeping crisp interior subject opacity."""
    return np.clip((alpha.astype(np.float32) - low) / max(1e-4, high - low), 0.0, 1.0)


def create_ort_runner(model_path: Path, force_cpu: bool = False) -> tuple[Callable[[np.ndarray], np.ndarray], str]:
    """Create BEN2 ONNX inference callable preferring DirectML GPU with CPU fallback."""
    import onnxruntime as ort  # noqa: E402

    avail = ort.get_available_providers()
    so = ort.SessionOptions()
    if not force_cpu and "DmlExecutionProvider" in avail:
        so.enable_mem_pattern = False
        so.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
        providers = ["DmlExecutionProvider", "CPUExecutionProvider"]
    else:
        so.intra_op_num_threads = min(8, os.cpu_count() or 4)
        providers = ["CPUExecutionProvider"]

    sess = ort.InferenceSession(str(model_path), sess_options=so, providers=providers)
    active = sess.get_providers()[0]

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


def matte_subject(
    input_path: Path,
    output_path: Path | None = None,
    model_path: Path | None = None,
    force: bool = False,
    force_cpu: bool = False,
    roi_frac: tuple[float, float, float, float] = DEFAULT_ROI_FRAC,
    read_fn: Callable[[Path], tuple[np.ndarray, float]] | None = None,
    runner_factory: Callable[[], tuple[Callable[[np.ndarray], np.ndarray], str]] | None = None,
) -> dict[str, Any]:
    """Generate and cache RGBA subject cutout PNG + sidecar JSON metadata."""
    src = Path(input_path).expanduser().resolve()
    if not src.is_file():
        raise FileNotFoundError(f"Input media not found: {src}")

    out_png = Path(output_path).expanduser().resolve() if output_path else src.with_name(f"{src.stem}.cutout.png")
    meta_json = out_png.with_suffix(".json")

    if not force and out_png.is_file() and meta_json.is_file() and out_png.stat().st_mtime >= src.stat().st_mtime:
        meta = json.loads(meta_json.read_text(encoding="utf-8"))
        return {
            "cutout_path": str(out_png),
            "appear_sec": float(meta.get("appear_sec", 0.0)),
            "cached": True,
            "provider": str(meta.get("provider", "cache")),
            "elapsed_sec": 0.0,
        }

    t0 = time.perf_counter()
    rgb, appear_sec = read_fn(src) if read_fn else read_media_keyframe(src, roi_frac=roi_frac)
    if runner_factory is not None:
        infer, provider = runner_factory()
    else:
        resolved_model = discover_ben2_model(model_path)
        infer, provider = create_ort_runner(resolved_model, force_cpu=force_cpu)

    h, w = rgb.shape[:2]
    alpha_full = infer(rgb)
    cov_full = float(np.mean(alpha_full > 0.5))

    used_roi = False
    if cov_full > 0.65:
        used_roi = True
        x1, y1 = int(round(w * roi_frac[0])), int(round(h * roi_frac[1]))
        x2, y2 = int(round(w * roi_frac[2])), int(round(h * roi_frac[3]))
        crop_alpha = _apply_roi_feather(infer(rgb[y1:y2, x1:x2]))
        alpha = np.zeros((h, w), dtype=np.float32)
        alpha[y1:y2, x1:x2] = crop_alpha
    else:
        alpha = alpha_full

    alpha = refine_alpha_mask(alpha)
    out_png.parent.mkdir(parents=True, exist_ok=True)
    rgba = np.dstack([rgb.astype(np.uint8), np.clip(alpha * 255.0, 0, 255).astype(np.uint8)])
    Image.fromarray(rgba, mode="RGBA").save(out_png)

    elapsed = round(time.perf_counter() - t0, 3)
    meta_payload = {
        "source": str(src),
        "appear_sec": appear_sec,
        "provider": provider,
        "used_roi": used_roi,
        "cov_full": round(cov_full, 3),
        "cov_final": round(float(np.mean(alpha > 0.5)), 3),
    }
    meta_json.write_text(json.dumps(meta_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    return {
        "cutout_path": str(out_png),
        "appear_sec": appear_sec,
        "cached": False,
        "provider": provider,
        "used_roi": used_roi,
        "elapsed_sec": elapsed,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Extract cached RGBA subject cutout via BEN2 ONNX (GPU DirectML/CPU).")
    parser.add_argument("--input", required=True, help="Source image or video path")
    parser.add_argument("--output", default=None, help="Optional output PNG path (default: <input>.cutout.png)")
    parser.add_argument("--model-path", default=None, help="Optional explicit BEN2 ONNX path")
    parser.add_argument("--force", action="store_true", help="Recompute cutout even if fresh cache exists")
    parser.add_argument("--cpu", action="store_true", help="Force CPUExecutionProvider")
    args = parser.parse_args(argv)

    result = matte_subject(
        input_path=Path(args.input),
        output_path=Path(args.output) if args.output else None,
        model_path=Path(args.model_path) if args.model_path else None,
        force=args.force,
        force_cpu=args.cpu,
    )
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
