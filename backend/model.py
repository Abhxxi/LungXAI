"""Offline prediction and Grad-CAM. No weight downloads or guessed cutoffs."""

import base64
import csv
import hashlib
import io
import json
import os
import threading
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image, UnidentifiedImageError

ROOT = Path(__file__).resolve().parents[1]
EXPORT = "LungXAI_Final.zip"
SHA256 = "f895233c2739d209765f807db914aa23f992324f8ffffb6ee4e3964718e4f36f"
CLASSES = (
    "Atelectasis",
    "Effusion",
    "Infiltration",
    "Mass",
    "Nodule",
    "Pneumonia",
    "Pneumothorax",
    "Consolidation",
    "Edema",
    "Emphysema",
    "Fibrosis",
    "Pleural_Thickening",
)
LIMIT = 10 * 1024 * 1024


class PackageError(ValueError):
    pass


class ScanError(ValueError):
    pass


def candidates():
    override = os.environ.get("LUNGXAI_ZIP")
    if override:
        yield Path(override)
        return
    for directory in (
        ROOT,
        ROOT / "models",
        Path("D:/Kaggle"),
        Path.home() / "Downloads",
    ):
        yield directory / EXPORT
        yield from directory.glob("LungXAI_Final (*).zip")
    for directory in (
        Path("D:/Kaggle/LungXAI_Studio/LungXAI"),
        Path("D:/Kaggle/LungXAI_Studio/LungXAI/models"),
    ):
        yield directory / EXPORT
    yield from Path("D:/Kaggle").glob("*/LungXAI_Final.zip")


def get_package():
    found = False
    for path in candidates():
        if path.is_file():
            found = True
            if path.stat().st_size > 64 * 1024**2:
                continue
            blob = path.read_bytes()
            if hashlib.sha256(blob).hexdigest() == SHA256:
                return blob
    if found:
        raise PackageError(
            "The ZIP checksum differs from your Kaggle export. Use the original, unchanged LungXAI_Final.zip."
        )
    raise PackageError(
        "Put LungXAI_Final.zip next to launch.py and restart the app. Leave the model ZIP compressed."
    )


def member(z, name, optional=False):
    files = [s for s in z.namelist() if Path(s).name.lower() == name.lower()]
    if not files and optional:
        return None
    if len(files) != 1:
        raise PackageError("Expected one copy of " + name)
    return z.read(files[0])


def key(s):
    return "".join(c for c in str(s).lower() if c.isalnum())


def ordered_labels(config, exported):
    values = []
    for obj in (config, exported):
        for field in (
            "classes",
            "class_names",
            "labels",
            "diseases",
            "disease_classes",
            "pathologies",
        ):
            if isinstance(obj.get(field), (list, tuple)):
                values.append(tuple(str(x).replace(" ", "_") for x in obj[field]))
    if not values:  # Only the SHA-pinned archive can reach the loader.
        return CLASSES
    if any(len(v) != 12 or set(v) != set(CLASSES) or v != values[0] for v in values):
        raise PackageError("Unexpected or inconsistent class order.")
    return values[0]


def read_thresholds(z, cfg, labels):
    # Match by name even if the CSV is sorted by score.
    def select(mapping):
        normalized = {key(k): float(v) for k, v in mapping.items()}
        result = [normalized[key(n)] for n in labels]
        if not all(0 < x < 1 for x in result):
            raise PackageError("Invalid validation thresholds.")
        return result

    for name in (
        "thresholds",
        "optimal_thresholds",
        "disease_thresholds",
        "class_thresholds",
    ):
        data = cfg.get(name)
        if isinstance(data, dict) and all(
            key(n) in {key(k) for k in data} for n in labels
        ):
            return select(data)
        if (
            isinstance(data, list)
            and len(data) == 12
            and all(isinstance(x, (float, int)) for x in data)
        ):
            return select(dict(zip(labels, data)))
    rows = csv.DictReader(
        io.StringIO(member(z, "lungxai_thresholds.csv").decode("utf-8-sig"))
    )
    thresholds = {}
    for row in rows:
        row = {key(k): v for k, v in row.items()}
        title = next(
            (
                row[k]
                for k in ("finding", "disease", "class", "label", "pathology", "")
                if k in row
            ),
            None,
        )
        t = next((row[k] for k in row if "threshold" in k), None)
        if title and t:
            thresholds[title] = t
    try:
        return select(thresholds)
    except (KeyError, ValueError) as err:
        raise PackageError("Cannot map all 12 exported thresholds.") from err


def decode(data):
    if len(data) > LIMIT:
        raise ScanError("Choose a file up to 10 MB.")
    try:
        with Image.open(io.BytesIO(data)) as im:
            if im.format not in ("PNG", "JPEG") or getattr(im, "n_frames", 1) != 1:
                raise ScanError("Choose a single PNG or JPEG image.")
            if min(im.size) < 64 or im.width * im.height > 16_777_216:
                raise ScanError(
                    "Use an image at least 64 px per side and up to 16 megapixels."
                )
            if im.mode not in ("L", "RGB", "RGBA", "P", "LA") or (
                im.format == "PNG" and data[24] > 8
            ):
                raise ScanError("Export an 8-bit grayscale or RGB image first.")
            if im.getexif().get(274, 1) != 1:
                raise ScanError(
                    "Save the image upright without an EXIF rotation and try again."
                )
            if "A" in im.mode or "transparency" in im.info:
                if im.convert("RGBA").getchannel("A").getextrema()[0] != 255:
                    raise ScanError("Please remove transparency from this image.")
            im.load()
            gray = im.convert("L").resize((224, 224), Image.Resampling.BILINEAR)
            if np.std(np.asarray(gray)) < 1:
                raise ScanError("This image appears blank. Choose a different scan.")
            return gray
    except (
        OSError,
        SyntaxError,
        IndexError,
        Image.DecompressionBombError,
        UnidentifiedImageError,
    ) as exc:
        raise ScanError(
            "Could not read this scan. Choose a valid PNG or JPEG."
        ) from exc


def normalize(gray):
    return (np.asarray(gray, dtype=np.float32) / 255.0) * 2048.0 - 1024.0


def uri(img):
    buf = io.BytesIO()
    img.save(buf, "PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def colorize(cam):
    # No response stays transparent. Orange through yellow denotes stronger activation.
    if not np.isfinite(cam).all() or float(np.ptp(cam)) < 1e-12:
        return None
    v = (cam - cam.min()) / np.ptp(cam)
    rgba = np.stack(
        (
            255 * np.ones_like(v),
            45 + 205 * v**1.8,
            24 + 32 * v,
            255 * np.clip((v - 0.04) * 1.15, 0, 1) ** 0.8,
        ),
        axis=2,
    )
    return Image.fromarray(rgba.astype(np.uint8))


def unpack_weights(pack):
    for name in (
        "model_state_dict",
        "state_dict",
        "model",
        "model_state",
        "weights",
        "best_model",
    ):
        if isinstance(pack.get(name), dict):
            pack = pack[name]
            break
    for prefix in ("module.", "_orig_mod.", "model.", "backbone.", "net."):
        if pack and all(k.startswith(prefix) for k in pack):
            pack = {k[len(prefix) :]: v for k, v in pack.items()}
    # Operating-point buffers from CheXpert are irrelevant to the custom V2 head.
    return {k: v for k, v in pack.items() if k != "op_threshs"}


def stability(score, threshold, variants):
    """Descriptive input sensitivity only. No calibration or clinical grading."""
    low, high = min(score, *variants), max(score, *variants)
    return {"min": low, "max": high, "crossed": low < threshold <= high}


class Engine:
    def __init__(self):
        self.lock = threading.Lock()
        archive = get_package()
        import torch
        import torchxrayvision as xrv

        self.torch = torch
        self.device = (
            "cuda"
            if torch.cuda.is_available() and os.getenv("LUNGXAI_CPU") != "1"
            else "cpu"
        )
        if self.device == "cpu":
            torch.set_num_threads(min(4, os.cpu_count() or 1))
        with zipfile.ZipFile(io.BytesIO(archive)) as z:
            config = json.loads(member(z, "model_config.json"))
            model_bytes = member(z, "lungxai_model.pth")
            try:
                pack = torch.load(
                    io.BytesIO(model_bytes), map_location="cpu", weights_only=True
                )
            except Exception as err:
                # Only this one known SHA-256 digest (the student's own Kaggle export)
                # can reach here. Some versions store numpy scalar metadata.
                import pickle

                if not isinstance(err, pickle.UnpicklingError):
                    raise
                with torch.serialization.safe_globals(
                    [
                        np._core.multiarray.scalar,
                        np.dtype,
                        type(np.dtype("float64")),
                        type(np.dtype("float32")),
                        type(np.dtype("int64")),
                    ]
                ):
                    pack = torch.load(
                        io.BytesIO(model_bytes), map_location="cpu", weights_only=True
                    )
            self.labels = ordered_labels(config, pack)
            self.thresholds = read_thresholds(z, config, self.labels)
            self.example = member(z, "Effusion_overlay.png", optional=True)
        net = xrv.models.DenseNet(weights=None)
        net.classifier = torch.nn.Linear(net.classifier.in_features, 12)
        net.op_threshs = None
        net.apply_sigmoid = False
        weights = unpack_weights(pack)
        if "classifier.1.weight" in weights and "classifier.weight" not in weights:
            net.classifier = torch.nn.Sequential(torch.nn.Dropout(0), net.classifier)
        net.load_state_dict(weights, strict=True)
        self.net = net.eval().requires_grad_(False).to(self.device)
        with torch.no_grad():
            probe = torch.linspace(-1024, 1024, 224 * 224, device=self.device).reshape(
                1, 1, 224, 224
            )
            out = net(probe)
        if tuple(out.shape) != (1, 12) or not torch.isfinite(out).all():
            raise PackageError("The model failed its startup check.")

    def analyze(self, gray, progress=None):
        torch = self.torch
        x = torch.from_numpy(normalize(gray))[None, None].to(self.device)
        # Stop at the attribution layer. Only the suffix needs a gradient graph.
        seen = []

        def capture(module, inputs, output):
            seen.append(output.detach().requires_grad_(True))
            return seen[0]

        with self.lock, torch.enable_grad():
            h = self.net.features.denseblock4.register_forward_hook(capture)
            try:
                logits = self.net(x)
            finally:
                h.remove()
            scores = logits.detach().sigmoid()[0].cpu().tolist()
            if not np.isfinite(scores).all():
                raise ScanError("The model produced invalid scores.")
            # Compare the reference output with four deterministic display perturbations.
            # A separate batch keeps the original predictions and maps unchanged.
            with torch.inference_mode():
                delta = 5.0 * 2048 / 255
                variants = torch.cat([x - delta, x + delta, x * 0.95, x * 1.05]).clamp(
                    -1024, 1024
                )
                changed = self.net(variants).sigmoid().T.cpu().tolist()
            if not np.isfinite(changed).all():
                raise ScanError("Input sensitivity check failed.")
            if progress:
                progress(0)
            acts = seen[0]
            rows = []
            for i, (name, score, cut) in enumerate(
                zip(self.labels, scores, self.thresholds)
            ):
                (grad,) = torch.autograd.grad(logits[0, i], acts, retain_graph=i < 11)
                cam = (
                    (grad.mean((2, 3), keepdim=True) * acts.detach())
                    .sum(1, keepdim=True)
                    .relu()
                )
                cam = torch.nn.functional.interpolate(
                    cam, (224, 224), mode="bilinear", align_corners=False
                )
                overlay = colorize(cam[0, 0].cpu().numpy())
                rows.append(
                    {
                        "name": name,
                        "score": score,
                        "threshold": cut,
                        "flagged": score >= cut,
                        "map": uri(overlay) if overlay else None,
                        "stability": stability(score, cut, changed[i]),
                    }
                )
                if progress:
                    progress(i + 1)
        return {"findings": rows, "input": uri(gray)}
