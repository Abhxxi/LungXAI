"""Compare one original NIH sample against the values printed in the V2 notebook."""

import argparse
from pathlib import Path

from backend.model import Engine, decode

EXPECTED = {
    "Atelectasis": 0.4774,
    "Effusion": 0.3767,
    "Infiltration": 0.2550,
    "Consolidation": 0.1776,
    "Nodule": 0.1488,
    "Mass": 0.1298,
    "Pneumothorax": 0.1290,
    "Edema": 0.1142,
    "Emphysema": 0.1079,
    "Pleural_Thickening": 0.0887,
    "Pneumonia": 0.0885,
    "Fibrosis": 0.0761,
}

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path, nargs="?", default=Path("00011702_039.png"))
    args = parser.parse_args()
    if args.path.name != "00011702_039.png" or not args.path.is_file():
        parser.error("Choose the original 00011702_039.png from NIH. See README.md.")
    result = Engine().analyze(decode(args.path.read_bytes()))
    errors = []
    flags = []
    print(f"{'Finding':22}  {'Kaggle':>8}  {'Local':>8}  {'Difference':>12}")
    for item in result["findings"]:
        name = item["name"]
        original = EXPECTED[name]
        error = abs(original - item["score"])
        print(f"{name:22}  {original:8.4f}  {item['score']:8.4f}  {error:12.6f}")
        errors.append(error)
        if item["flagged"]:
            flags.append(name)
    print("Flagged", flags)
    if max(errors) > 0.001 or flags != ["Atelectasis"]:
        raise SystemExit(
            "Mismatch. Confirm the original image, normalization and model configuration before presenting live results."
        )
    print("Replay matched within 0.001. This verifies one example only.")
