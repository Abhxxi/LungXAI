# Optional. Paste this file into ONE cell in your existing Kaggle notebook.
# It reads a single public NIH study and creates a local notebook download link.
# No GPU, model, training or re-indexing needed. Keep the original PNG private.
from pathlib import Path
from shutil import copyfile

from IPython.display import FileLink, display

root = Path("/kaggle/input/datasets/nih-chest-xrays/data")
name = "00011702_039.png"
sample = next(root.glob("images_*/images/" + name), None)
if sample is None:
    raise FileNotFoundError(
        "Attach NIH Chest X-rays (nih-chest-xrays/data) or update root."
    )
target = Path("/kaggle/working") / name
if not target.exists():
    copyfile(sample, target)
elif target.read_bytes() != sample.read_bytes():
    raise FileExistsError("A different file already has that name in /kaggle/working.")
print("Original NIH sample ready. Use the link below or the Output panel.")
if Path.cwd() == target.parent:
    display(FileLink(name))
else:
    print(target)
