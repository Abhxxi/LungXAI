import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowUpDown,
  Database,
  SlidersHorizontal,
  ScanLine,
  FileDown,
  LockKeyhole,
  BookOpen,
  Cpu,
  BrainCircuit,
} from "lucide-react";
import { evaluation, percent, label } from "./data.mjs";

export function Evaluation({ back }) {
  const [sort, setSort] = useState({ field: "auc", desc: true });
  const cols = [
    ["name", "Finding"],
    ["auc", "ROC-AUC"],
    ["precision", "Precision"],
    ["recall", "Recall"],
    ["f1", "F1"],
    ["ap", "Avg. precision"],
    ["count", "Positives"],
  ];
  const sorted = [...evaluation].sort(
    (a, b) =>
      (sort.desc ? -1 : 1) *
      (sort.field === "name"
        ? a.name.localeCompare(b.name)
        : a[sort.field] - b[sort.field]),
  );
  return (
    <main className="page fade">
      <div className="intro">
        <h1>Model performance</h1>
        <button onClick={back} className="back">
          <ArrowLeft />
          Workspace
        </button>
      </div>
      <p className="sub">
        DenseNet121 V2 · CheXpert pretraining · NIH ChestX-ray14 · Five epochs
      </p>
      <div className="stats">
        {[
          ["0.6789", "Macro ROC-AUC"],
          ["14.74%", "Macro precision"],
          ["37.81%", "Macro recall"],
          ["20.77%", "Macro F1"],
        ].map(([n, v]) => (
          <section key={v}>
            <span>{v}</span>
            <b>{n}</b>
          </section>
        ))}
      </div>
      <section className="panel table">
        <div className="table-title">
          <h2>Test results by finding</h2>
          <span>
            <Database />
            25,596 images · 2,797 patients
          </span>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {cols.map(([k, name]) => (
                  <th
                    key={k}
                    aria-sort={
                      sort.field === k
                        ? sort.desc
                          ? "descending"
                          : "ascending"
                        : "none"
                    }
                  >
                    <button
                      onClick={() =>
                        setSort({
                          field: k,
                          desc: sort.field === k ? !sort.desc : k !== "name",
                        })
                      }
                    >
                      {name}
                      <ArrowUpDown size={13} />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((row) => (
                <tr key={row.name}>
                  {cols.map(([k]) => (
                    <td key={k}>
                      {k === "name" ? (
                        label(row[k])
                      ) : k === "auc" ? (
                        <div className="auc">
                          <i style={{ width: percent(row.auc) }} />
                          <b>{row.auc.toFixed(4)}</b>
                        </div>
                      ) : k === "count" ? (
                        row[k].toLocaleString("en-US")
                      ) : (
                        percent(row[k])
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel notes">
        <h2>Reading the evaluation</h2>
        <p>
          These figures come from the V2 Kaggle run. The patient groups were
          disjoint across 73,916 training images, 12,608 validation images and
          25,596 test images. Each finding has its own threshold chosen on
          validation. Macro averages give all 12 labels equal weight.
        </p>
        <p>
          Validation macro ROC-AUC was 0.7394. The test split had more AP views
          and more images per patient. Its macro average precision was 15.18%.
          Exact agreement across all 12 labels was 18.49%, even though mean
          per-label accuracy was 77.89%.
        </p>
        <p>
          NIH labels come from reports and can contain errors. V1 and V2 used
          the same test split. No outside clinical validation has been
          performed. Low precision and recall limit how these outputs can be
          used.
        </p>
      </section>
    </main>
  );
}

export function Guide({ back, status }) {
  const steps = [
    [
      ScanLine,
      "Choose an image",
      "Use a de-identified, upright frontal chest X-ray. Choose an 8-bit PNG or JPEG up to 10 MB. The app checks the file format and size. It cannot verify that a picture is a chest X-ray. Avoid photos of screens, scans with embedded identifiers and heatmap overlays.",
    ],
    [
      BrainCircuit,
      "Run the model",
      "Use Image controls to adjust the display only. Compare shows the original beside the overlay on the resized input. The backend converts the image to grayscale, resizes it to 224 × 224 and scales pixels to the range −1024 to 1024. Your V2 DenseNet121 produces 12 independent scores. More than one finding can be flagged.",
    ],
    [
      SlidersHorizontal,
      "Review the findings",
      "Each vertical marker is the validation threshold for that finding. A flag means the raw score reached the threshold. Scores are uncalibrated and cannot indicate severity, cancer stage or individual disease probability. A low score cannot rule out a condition. V2 also checks four separate input changes, shifting brightness by 5 gray levels in each direction and contrast by 5% in each direction. A changed flag indicates sensitivity to these settings. An unchanged flag can still be wrong.",
    ],
    [
      BookOpen,
      "Inspect the heatmap",
      "Select a finding to see its Grad-CAM overlay from the last dense block. Warmer colors indicate stronger positive contributions for that finding. Colors are scaled separately per map. They do not mark lesion boundaries. Some findings have no positive signal.",
    ],
    [
      FileDown,
      "Save a research report",
      "The two-page PDF includes a summary and score ranges. Export processes the same scan again and includes the selected finding’s heatmap when available. The PDF contains the image. Store it privately. The saved example is a replay of your prior notebook output and has no original image for reanalysis.",
    ],
    [
      LockKeyhole,
      "End a study",
      "Choose New scan to release the current image and scores from the workspace. The local server processes scans in memory. It has no database, user accounts or cloud image service. Close the terminal to stop the server.",
    ],
  ];
  return (
    <main className="page fade">
      <div className="intro">
        <h1>Workspace guide</h1>
        <button className="back" onClick={back}>
          <ArrowLeft />
          Workspace
        </button>
      </div>
      <div className="guide-status">
        <Cpu />
        <div>
          <h3>{status.ready ? "V2 package verified" : "Connect your model"}</h3>
          <p>
            {status.ready
              ? "The V2 package passed its checksum and output shape checks. The engine is running locally on " +
                status.device.toUpperCase() +
                "."
              : status.problem}
          </p>
        </div>
      </div>
      <div className="guides">
        {steps.map(([Icon, title, copy]) => (
          <section key={title} className="panel">
            <Icon />
            <h2>{title}</h2>
            <p>{copy}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
