"""Unit tests for matte_subject.py (offline, mocked ONNX runner)."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np
from PIL import Image

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

import matte_subject as ms  # noqa: E402


class MatteSubjectTests(unittest.TestCase):
    def test_is_image_file_and_refine_alpha(self) -> None:
        self.assertTrue(ms.is_image_file(Path("hero.png")))
        self.assertTrue(ms.is_image_file(Path("PHOTO.JPG")))
        self.assertFalse(ms.is_image_file(Path("clip.mp4")))

        raw = np.array([[0.0, 0.25, 0.58, 0.90, 1.0]], dtype=np.float32)
        trimmed = ms.refine_alpha_mask(raw, low=0.30, high=0.86)
        self.assertAlmostEqual(float(trimmed[0, 1]), 0.0)
        self.assertGreater(float(trimmed[0, 2]), 0.45)
        self.assertAlmostEqual(float(trimmed[0, 3]), 1.0)

    def test_matte_subject_caches_and_honors_force(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            img_path = root / "shot.png"
            Image.new("RGB", (64, 64), (120, 80, 40)).save(img_path)

            calls = 0

            def fake_runner() -> tuple:
                def _infer(rgb: np.ndarray) -> np.ndarray:
                    nonlocal calls
                    calls += 1
                    h, w = rgb.shape[:2]
                    mask = np.zeros((h, w), dtype=np.float32)
                    mask[24:56, 16:48] = 1.0  # lower-center subject keeps upper headline zone clear
                    return mask

                return _infer, "DmlExecutionProvider"

            res1 = ms.matte_subject(img_path, runner_factory=fake_runner)
            self.assertFalse(res1["cached"])
            self.assertEqual(res1["provider"], "DmlExecutionProvider")
            self.assertEqual(res1["appear_sec"], 0.0)
            self.assertEqual(calls, 1)
            self.assertTrue(Path(res1["cutout_path"]).is_file())

            # Second call hits fresh sidecar cache without calling ONNX
            res2 = ms.matte_subject(img_path, runner_factory=fake_runner)
            self.assertTrue(res2["cached"])
            self.assertEqual(calls, 1)

            # Force bypasses cache
            res3 = ms.matte_subject(img_path, force=True, runner_factory=fake_runner)
            self.assertFalse(res3["cached"])
            self.assertEqual(calls, 2)

    def test_matte_subject_roi_fallback_on_high_full_coverage(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            vid_stub = root / "collage.mp4"
            vid_stub.write_bytes(b"stub")

            shapes: list[tuple[int, int]] = []

            def fake_read(_p: Path) -> tuple[np.ndarray, float]:
                return np.full((100, 100, 3), 200, dtype=np.uint8), 0.75

            def fake_runner() -> tuple:
                def _infer(rgb: np.ndarray) -> np.ndarray:
                    h, w = rgb.shape[:2]
                    shapes.append((h, w))
                    if h == 100 and w == 100:
                        return np.ones((h, w), dtype=np.float32)  # cov=1.0 > 0.65 triggers ROI
                    inner = np.ones((h, w), dtype=np.float32)
                    return inner

                return _infer, "DmlExecutionProvider"

            out_png = root / "custom.png"
            res = ms.matte_subject(
                vid_stub,
                output_path=out_png,
                force_text_behind=True,
                read_fn=fake_read,
                runner_factory=fake_runner,
            )
            self.assertTrue(res["used_roi"])
            self.assertEqual(res["appear_sec"], 0.75)
            self.assertEqual(len(shapes), 2)
            # Outer top-left corner outside ROI must stay transparent (alpha == 0)
            rgba = np.array(Image.open(out_png).convert("RGBA"))
            self.assertEqual(int(rgba[2, 2, 3]), 0)
            self.assertEqual(int(rgba[50, 50, 3]), 255)
            meta = json.loads(out_png.with_suffix(".json").read_text(encoding="utf-8"))
            self.assertEqual(meta["appear_sec"], 0.75)

    def test_gpu_fail_fast_refuses_cpu_fallback_unless_allowed(self) -> None:
        class _FakeOrt:
            class ExecutionMode:
                ORT_SEQUENTIAL = 0

            class SessionOptions:
                enable_mem_pattern = True
                execution_mode = 0
                intra_op_num_threads = 1

            @staticmethod
            def get_available_providers() -> list[str]:
                return ["CPUExecutionProvider"]

            class InferenceSession:
                def __init__(self, _path: str, sess_options=None, providers=None) -> None:
                    self._providers = providers or ["CPUExecutionProvider"]

                def get_providers(self) -> list[str]:
                    return list(self._providers)

        with self.assertRaises(RuntimeError) as ctx:
            ms.create_ort_runner(Path("model.onnx"), allow_cpu=False, ort_module=_FakeOrt)
        self.assertIn("refusing silent CPU fallback", str(ctx.exception))

        _infer, provider = ms.create_ort_runner(Path("model.onnx"), allow_cpu=True, ort_module=_FakeOrt)
        self.assertEqual(provider, "CPUExecutionProvider")

    def test_chroma_key_green_magenta_star_cleanup_and_cache(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            # Synthetic 100x100 green screen + center dark suit block + tiny bottom-right star
            green_img = np.zeros((100, 100, 3), dtype=np.uint8)
            green_img[:, :] = [0, 255, 0]
            green_img[30:65, 35:65] = [40, 40, 40]
            green_img[90:94, 90:94] = [180, 180, 180]  # isolated corner watermark star

            p_green = root / "banana_green.png"
            Image.fromarray(green_img, mode="RGB").save(p_green)

            res1 = ms.chroma_key_cutout(p_green, key_color="green", appear_sec=1.0)
            self.assertFalse(res1["cached"])
            self.assertEqual(res1["provider"], "gemini-chroma-key")
            self.assertEqual(res1["appear_sec"], 1.0)

            rgba = np.array(Image.open(res1["cutout_path"]).convert("RGBA"))
            self.assertEqual(int(rgba[10, 10, 3]), 0)
            self.assertEqual(int(rgba[48, 48, 3]), 255)
            self.assertEqual(int(rgba[92, 92, 3]), 0)  # corner star cleared

            # Real subject reaching corner must NOT be erased
            magenta_img = np.zeros((100, 100, 3), dtype=np.uint8)
            magenta_img[:, :] = [255, 0, 255]
            magenta_img[40:98, 40:98] = [60, 50, 40]  # large body extending into bottom-right
            rgba_mag = ms.chroma_key_rgba(magenta_img, key_color="magenta")
            self.assertEqual(int(rgba_mag[10, 10, 3]), 0)
            self.assertEqual(int(rgba_mag[92, 92, 3]), 255)

            # Second run hits cache
            res2 = ms.chroma_key_cutout(p_green, key_color="green", appear_sec=1.0)
            self.assertTrue(res2["cached"])

    def test_video_luma_matte_and_text_zone_occlusion_guard(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            vid_clear = root / "organ.mp4"
            vid_occluded = root / "collage.mp4"
            vid_clear.write_bytes(b"v1")
            vid_occluded.write_bytes(b"v2")

            def _read_stub(_p: Path) -> tuple[np.ndarray, float]:
                return np.full((100, 100, 3), 128, dtype=np.uint8), 0.8

            # 1. Clear upper headline zone -> produces video luma-matte and caches hit
            matte_calls = 0

            def _fake_video_matte(_src: Path, out_mp4: Path, _infer, matte_fps: float) -> dict:
                nonlocal matte_calls
                matte_calls += 1
                out_mp4.write_bytes(b"mp4-luma")
                return {"frames": 84, "matte_fps": matte_fps, "avg_fg_coverage": 0.34}

            def _lower_runner() -> tuple:
                def _infer(rgb: np.ndarray) -> np.ndarray:
                    h, w = rgb.shape[:2]
                    mask = np.zeros((h, w), dtype=np.float32)
                    mask[45:95, 20:80] = 1.0  # subject below headline zone (y=16%..38%)
                    return mask

                return _infer, "DmlExecutionProvider"

            r_clear = ms.matte_subject(
                vid_clear,
                read_fn=_read_stub,
                runner_factory=_lower_runner,
                video_matte_fn=_fake_video_matte,
            )
            self.assertEqual(r_clear["mode"], "video_luma_matte")
            self.assertEqual(r_clear["matte_fps"], 12.0)
            self.assertLess(r_clear["text_zone_coverage"], 0.28)
            self.assertIsNotNone(r_clear["matte_video_path"])
            self.assertIsNone(r_clear["cutout_path"])
            self.assertEqual(matte_calls, 1)

            r_clear_cached = ms.matte_subject(
                vid_clear,
                read_fn=_read_stub,
                runner_factory=_lower_runner,
                video_matte_fn=_fake_video_matte,
            )
            self.assertTrue(r_clear_cached["cached"])
            self.assertEqual(matte_calls, 1)

            # 2. Occluded upper zone (>= 28% with soft-alpha > 0.2) skips full video matting and returns skip_text_occluded (and caches)
            def _upper_runner() -> tuple:
                def _infer(rgb: np.ndarray) -> np.ndarray:
                    h, w = rgb.shape[:2]
                    mask = np.zeros((h, w), dtype=np.float32)
                    mask[14:75, 10:90] = 0.45  # soft-alpha paper veil covering headline zone y=16%..38%
                    return mask

                return _infer, "DmlExecutionProvider"

            r_occ = ms.matte_subject(
                vid_occluded,
                read_fn=_read_stub,
                runner_factory=_upper_runner,
                video_matte_fn=_fake_video_matte,
            )
            self.assertEqual(r_occ["mode"], "skip_text_occluded")
            self.assertGreaterEqual(r_occ["text_zone_coverage"], 0.28)
            self.assertIsNone(r_occ["matte_video_path"])
            self.assertIsNone(r_occ["cutout_path"])
            self.assertEqual(matte_calls, 1)  # full video matte never invoked!

            r_occ_cached = ms.matte_subject(
                vid_occluded,
                read_fn=_read_stub,
                runner_factory=_upper_runner,
                video_matte_fn=_fake_video_matte,
            )
            self.assertTrue(r_occ_cached["cached"])
            self.assertEqual(r_occ_cached["mode"], "skip_text_occluded")


if __name__ == "__main__":
    unittest.main()
