"""Use python -m unittest discover -s tests -v. No Kaggle images or weights needed."""

import io
import json
import os
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

import numpy as np
import torch
import torchxrayvision as xrv
from PIL import Image

from backend import model
from backend.report import make_report


def test_scan():
    sample = np.random.default_rng(1234).integers(0, 256, (320, 320), dtype=np.uint8)
    data = io.BytesIO()
    Image.fromarray(sample).save(data, "PNG")
    return data.getvalue()


def test_engine():
    """In-memory random parameters to test the real network path. Only called in tests."""
    torch.set_num_threads(2)
    torch.manual_seed(7)
    net = xrv.models.DenseNet(weights=None)
    net.classifier = torch.nn.Linear(1024, 12)
    net.classifier.weight.data.mul_(0.00001)
    data = io.BytesIO()
    with zipfile.ZipFile(data, "w") as z:
        out = io.BytesIO()
        torch.save(
            dict(model_state_dict=net.state_dict(), classes=list(model.CLASSES)), out
        )
        z.writestr("lungxai_model.pth", out.getvalue())
        z.writestr(
            "model_config.json",
            json.dumps(
                {
                    "classes": model.CLASSES,
                    "thresholds": dict(zip(model.CLASSES, [0.3, 0.7] * 6)),
                }
            ),
        )
    with (
        patch.object(model, "get_package", return_value=data.getvalue()),
        patch.dict(os.environ, LUNGXAI_CPU="1"),
    ):
        return model.Engine()


class Validation(unittest.TestCase):
    def test_hash(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / model.EXPORT
            with patch.dict(os.environ, LUNGXAI_ZIP=str(p)):
                with self.assertRaisesRegex(model.PackageError, "compressed"):
                    model.get_package()
                p.write_bytes(b"unexpected file")
                with self.assertRaisesRegex(model.PackageError, "checksum"):
                    model.get_package()

    def test_cutoffs(self):
        f = io.BytesIO()
        with zipfile.ZipFile(f, "w") as z:
            txt = "Disease,Optimal_Threshold\n" + "".join(
                f"{n},{0.123456 + i * 0.01}\n"
                for i, n in enumerate(reversed(model.CLASSES))
            )
            z.writestr("nested/lungxai_thresholds.csv", txt)
            self.assertEqual(model.read_thresholds(z, {}, model.CLASSES)[-1], 0.123456)
            self.assertAlmostEqual(
                model.read_thresholds(z, {}, model.CLASSES)[0], 0.233456
            )
        with self.assertRaises(model.PackageError):
            model.ordered_labels(
                {"classes": model.CLASSES}, {"classes": model.CLASSES[::-1]}
            )

    def test_decode(self):
        im = model.decode(test_scan())
        self.assertEqual(im.mode, "L")
        self.assertEqual(im.size, (224, 224))
        np.testing.assert_array_equal(
            model.normalize(np.array([0, 255])), [-1024, 1024]
        )
        with self.assertRaises(model.ScanError):
            model.decode(b"fake png")
        for mode, size in [("L", 128), ("L", 12), ("RGBA", 128), ("I;16", 128)]:
            f = io.BytesIO()
            Image.new(mode, (size, size)).save(f, "PNG")
            with self.assertRaises(model.ScanError):
                model.decode(f.getvalue())
        self.assertIsNone(model.colorize(np.zeros((224, 224))))

    def test_required_files(self):
        for name in ["index.html", "studio.js", "studio.css", "lungs.png", "dm.woff2"]:
            self.assertTrue((model.ROOT / "frontend" / "public" / name).is_file())

    def test_inference(self):
        engine = test_engine()
        gray = model.decode(test_scan())
        progress = []
        pred = engine.analyze(gray, progress.append)
        self.assertEqual(progress, list(range(13)))
        again = engine.analyze(gray)
        self.assertEqual(pred, again)
        rows = pred["findings"]
        self.assertEqual([r["name"] for r in rows], list(model.CLASSES))
        self.assertTrue(any(r["map"] for r in rows))
        self.assertEqual([r["flagged"] for r in rows], [True, False] * 6)
        with torch.no_grad():
            plain = engine.net(
                torch.from_numpy(model.normalize(gray))[None, None]
            ).sigmoid()[0]
        np.testing.assert_allclose([r["score"] for r in rows], plain.numpy(), atol=1e-6)
        self.assertFalse(engine.net.features.denseblock4._forward_hooks)
        self.assertTrue(make_report(pred, "Effusion").startswith(b"%PDF"))
        rows[1]["map"] = None
        self.assertTrue(make_report(pred, "Effusion").startswith(b"%PDF"))


if __name__ == "__main__":
    unittest.main()


class Stability(unittest.TestCase):
    def test_crossing(self):
        self.assertTrue(model.stability(0.49, 0.5, [0.5, 0.3])["crossed"])
        self.assertTrue(model.stability(0.5, 0.5, [0.49, 0.51])["crossed"])
        self.assertFalse(model.stability(0.5, 0.5, [0.5, 0.53])["crossed"])
        self.assertFalse(model.stability(0.3, 0.5, [0.1, 0.4])["crossed"])

    def test_notes(self):
        from backend.report import NOTES

        self.assertEqual(set(NOTES), set(model.CLASSES))
