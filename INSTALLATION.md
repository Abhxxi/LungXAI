# LungXAI Studio 2

A local chest X-ray research workspace for LungXAI V2. This folder includes the FastAPI backend, React source, prebuilt UI and Windows launcher. The trained weights stay in your original Kaggle ZIP.

## Upgrade from the current D drive installation

1. Stop the running server with **Ctrl+C**. If the command window asks whether to end the batch job, press **Y**.
2. Extract the new ZIP separately. Open the folder containing **Start_LungXAI.cmd**. Leave the original app, its .venv and the compressed Kaggle model untouched.
3. Double-click **Start_LungXAI.cmd** in the new folder. It reuses Python from D:\Kaggle\LungXAI_Studio\LungXAI\.venv when present. No model training or new dependencies are required for that installation.
4. Use the address in the new terminal. The sun button switches to a light theme. The interface remembers only your theme in browser storage.

### What changed

- The summary lists the highest-scoring flagged label and any other flags. No label is proposed if all scores fall below their cutoffs. Cross-label scores cannot establish which disease is most likely.
- The severity field stays undetermined. The export contains no validated disease grading model.
- Input sensitivity compares five scores per label. The first is unchanged. Four more use independent offsets of plus or minus five gray levels or contrast factors of 0.95 and 1.05 around mid-gray. Pixel values are clipped to the model range. A threshold crossing records a change in the flag. This is a sensitivity check, not a confidence interval.
- Use **Image controls** above the scan to adjust brightness, contrast and inversion for viewing only. **Compare** places the unmodified original next to the overlay on the resized model input. The aspect ratios may differ. Enlarge the viewer for more space.
- Select a row to read its explanation and linked educational source. Opening a source uses your browser's internet connection. No scan content is included in the link.
- The two-page PDF retains the findings table and adds a model summary, input sensitivity ranges and selected finding context.
- To check that your old results still match, analyze the same unmodified PNG. Compare all twelve base scores and flags to the previous report. The saved example has no new sensitivity data because only its scores and one overlay were exported.

## Fresh setup on Windows

1. Extract **LungXAI_Studio_2.zip** to a new location. Keep your older project separate. In VS Code, open the extracted **LungXAI_Studio_2** folder containing **launch.py**.
2. Leave **LungXAI_Final.zip** compressed in **D:\Kaggle**. It can also go next to **launch.py**, inside **models**, or in Downloads.
3. Install 64-bit Python 3.12 if needed. Python 3.11 and 3.13 are also supported by the launcher. If using the python.org installer, select the option to add Python to PATH.
4. Double-click **Start_LungXAI.cmd** in File Explorer. You can also use **Ctrl+Shift+B** in VS Code or run this in its PowerShell terminal.

~~~powershell
.\Start_LungXAI.cmd
~~~

First launch needs internet to install CPU PyTorch and the other dependencies inside a private .venv. Allow several minutes and a few GB of free space. Later launches reuse that environment. You don't need npm, CUDA, a Kaggle login or a training session.

The terminal prints the local address, usually http://127.0.0.1:8000. Keep the terminal open. If the browser does not open, paste that address into Brave. A green **Local · CPU** badge means the ZIP passed verification and the network returned 12 finite outputs on a test input. Select **Model setup** for any loading issue. Press **Ctrl+C** to stop.

## Present the project

- **View saved example** replays your Kaggle scores for 00011702_039.png. Atelectasis scored 47.74% against its 37.09% cutoff. Effusion scored 37.67% against 48.03%. Only Atelectasis was flagged. The saved Effusion overlay demonstrates how a model can respond to an area even when its score falls below the cutoff. The anatomical illustration is decorative and never goes through the model.
- **Choose image** or drag in a de-identified, upright frontal chest X-ray. Use a single 8-bit PNG or JPEG up to 10 MB, at least 64 px per side and at most 16 megapixels. The app checks format and size. It cannot verify the anatomy or imaging modality. Avoid CT scans, DICOM, photos of films, screenshots, images with identifiers and overlays.
- **Analyze X-ray** displays actual Grad-CAM progress. Loading placeholders give way to the 12 findings. The viewer switches from your file to the grayscale 224 × 224 model input.
- Scroll the findings list and choose a row. Toggle **Grad-CAM**, adjust opacity, zoom, drag to pan or enlarge the viewer. Press **Esc** to leave the enlarged view. Flat maps have no overlay.
- **Download PDF** reruns the same input locally and includes the model input, selected heatmap at a fixed 72% blend when available, scores and thresholds. The saved example cannot create a fresh report because the original scan is separate from the export.
- **New scan** clears the current study. **Performance** has a sortable evaluation table. **Guide** explains the workflow and its limits.

## Optional live check against Kaggle

You only need one original image to check the implementation.

1. In the existing Kaggle notebook with NIH Chest X-rays attached, paste **extras/kaggle_sample.py** into one cell and run only that cell. CPU is enough.
2. Download **00011702_039.png** from the link or Output panel. Use the original image, keeping it private. The five overlay PNGs cannot substitute for a raw X-ray.
3. After first setup, run this command in the project's terminal. Adjust the path to the downloaded image.

~~~powershell
.\.venv\Scripts\python.exe verify_example.py "D:\Kaggle\00011702_039.png"
~~~

It compares all 12 scores with your rounded Kaggle output. The tolerance is 0.001 per label and the flags must match. A mismatch warrants checking the original image, preprocessing and model configuration before presenting live results. Passing demonstrates reproducibility for one image only.

## Limits and privacy

The model scores are uncalibrated. A flag means a score reached its validation threshold. Grad-CAM highlights areas influencing the score and cannot establish lesion boundaries. The model cannot determine disease severity, diagnose or stage cancer, or rule out disease. Use it only as an academic prototype. Do not use it for clinical decisions.

The V2 NIH test split contains 25,596 images. The reported macro ROC-AUC was 0.6789, macro F1 was 20.77%, macro precision was 14.74% and macro recall was 37.81%. Low precision and recall matter. Mean per-label accuracy of 77.89% can look high when most labels are absent. Exact agreement across all 12 labels was 18.49%. The app displays these saved results without reevaluating the dataset.

The server listens on loopback. Image bytes go to the local Python process. The app keeps no database and writes no uploaded scan to disk. PDFs contain image content and stay wherever the browser saves them. Keep scans, reports and weights private. Do not expose the service to a network.

## Implementation

| Component | Role |
| --- | --- |
| frontend/src | React UI, viewer, loading states, saved sample and evaluation |
| frontend/public | Bundled UI, local font, licenses and anatomical graphic |
| backend/model.py | ZIP checks, preprocessing, DenseNet121 and Grad-CAM |
| backend/app.py | FastAPI endpoints and streaming progress |
| backend/report.py | Two-page PDF in memory via ReportLab |
| launch.py | Installation, local server and browser startup |
| tests and frontend/tests | Inference, preprocessing, thresholds and loading tests |

The server verifies the complete archive using the SHA-256 from the export log before reading the weights with PyTorch's weights-only loader.

~~~text
f895233c2739d209765f807db914aa23f992324f8ffffb6ee4e3964718e4f36f
~~~

The loader reads lungxai_model.pth, model_config.json and thresholds in the configuration or lungxai_thresholds.csv. It maps cutoffs by finding name, verifies class order and strictly loads a TorchXRayVision DenseNet121 with a 12-output linear head. This is the V2 network fine-tuned from CheXpert.

The backend uses grayscale, bilinear resizing to 224 × 224 and (pixel / 255) × 2048 − 1024 normalization. Sigmoid maps each logit to a score. Flags compare unrounded values before display. Grad-CAM uses pre-sigmoid logit gradients at features.denseblock4. The rounded scores and metrics in frontend/src/data.mjs are isolated from live inference.

### API

| Request | Result |
| --- | --- |
| GET /api/status | Availability, device and setup messages |
| POST /api/analyze | Raw image request body, JSON findings and PNG data URLs |
| POST /api/report?finding=Effusion | Same image bytes, PDF for the chosen label |
| GET /api/example.png | Saved Effusion overlay when available |

POST requests require the X-LungXAI header set to local. The interface requests application/x-ndjson on the analysis route to receive actual completed counts from 0 to 12, followed by the final result. New predictions require the verified model.

### Development

Run backend tests after setup. If using the old environment, substitute D:\Kaggle\LungXAI_Studio\LungXAI\.venv for .\.venv in the tests and sample check commands. They create temporary random weights in memory only for the network and gradient checks. The running app has no test weights.

~~~powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
~~~

The prebuilt frontend is included. For UI edits use a recent Node.js version, then run the following from the project folder. Refresh the browser after rebuilding. The npm manifest lives inside frontend.

~~~powershell
cd frontend
npm ci
npm test
npm run build
~~~

Use npm run watch for repeated edits. Preserve the DM Sans, React and Lucide license notices in frontend/public.

### Troubleshooting

- **Model setup** — Use the original archive. Repacking changes its checksum. The evaluation ZIP or an epoch checkpoint will fail the check. To choose another file location run the following in PowerShell.

~~~powershell
$env:LUNGXAI_ZIP = "D:\Kaggle\LungXAI_Final.zip"
.\Start_LungXAI.cmd
~~~

- **Installation interrupted** — Reconnect and rerun the launcher. If a DLL is missing on Windows, check that Python is 64-bit and that the Microsoft Visual C++ x64 runtime is installed.
- **Project moved** — Rename the project's .venv folder to .venv-old. Launch again to make a fresh environment.
- **Browser cannot connect** — Use the printed address. The server chooses another port if 8000 is busy. Opening index.html directly bypasses the backend.
- **Local CPU** — The default Windows installation uses CPU inference. It requires no NVIDIA driver configuration or retraining.
