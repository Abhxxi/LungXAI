// Frozen V2 notebook printout. This table is for review and the saved example only.
// Inference uses full-precision thresholds loaded by the server.
const records = [
  // Label, sample score, cutoff, test AUROC, precision, recall, F1, average precision, positive count
  ["Atelectasis", 0.4774, 0.3709, 0.6658, 0.2109, 0.4803, 0.2931, 0.2326, 3279],
  ["Effusion", 0.3767, 0.4803, 0.7229, 0.3107, 0.5964, 0.4086, 0.3531, 4658],
  ["Infiltration", 0.255, 0.328, 0.6535, 0.2955, 0.7814, 0.4288, 0.3559, 6112],
  ["Mass", 0.1298, 0.3541, 0.6506, 0.1284, 0.365, 0.19, 0.1121, 1748],
  ["Nodule", 0.1488, 0.2917, 0.6224, 0.1073, 0.3068, 0.159, 0.1016, 1623],
  ["Pneumonia", 0.0885, 0.2066, 0.6165, 0.0327, 0.2108, 0.0567, 0.0309, 555],
  ["Pneumothorax", 0.129, 0.3413, 0.7403, 0.2521, 0.4023, 0.3099, 0.2447, 2665],
  [
    "Consolidation",
    0.1776,
    0.3506,
    0.6913,
    0.1274,
    0.4358,
    0.1971,
    0.1219,
    1815,
  ],
  ["Edema", 0.1142, 0.4164, 0.7527, 0.1051, 0.2595, 0.1496, 0.0893, 925],
  ["Emphysema", 0.1079, 0.2938, 0.6784, 0.083, 0.1839, 0.1144, 0.0724, 1093],
  ["Fibrosis", 0.0761, 0.2557, 0.6971, 0.0399, 0.0989, 0.0569, 0.0333, 435],
  [
    "Pleural_Thickening",
    0.0887,
    0.2234,
    0.6549,
    0.0757,
    0.4156,
    0.1281,
    0.0741,
    1143,
  ],
];
export const evaluation = records.map(
  ([name, score, threshold, auc, precision, recall, f1, ap, count]) => ({
    name,
    score,
    threshold,
    auc,
    precision,
    recall,
    f1,
    ap,
    count,
    flagged: score >= threshold,
  }),
);
export const orderResults = (rows) =>
  [...rows].sort(
    (a, b) => Number(b.flagged) - Number(a.flagged) || b.score - a.score,
  );
export const label = (name) => name.replaceAll("_", " ");
export const percent = (value) => (value * 100).toFixed(2) + "%";
export function validate(file) {
  if (!file || !file.size) return "Choose an image with content.";
  if (file.size > 10 * 1024 * 1024) return "Choose a file up to 10 MB.";
  if (!["image/png", "image/jpeg"].includes(file.type))
    return "Choose a PNG or JPEG image.";
  return null;
}

// Each progress event corresponds to completed Grad-CAM work. Network chunks
// can contain several events, or part of an event, so split only at newlines.
export async function readAnalysis(stream, progress) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const lines = pending.split("\n");
      pending = lines.pop();
      for (const line of lines) {
        const event = JSON.parse(line);
        if (event.error) throw Error(event.error);
        if (event.result) return event.result;
        if (Number.isInteger(event.completed)) progress(event.completed);
      }
      if (done)
        throw Error("The connection ended early. Please retry the analysis.");
    }
  } finally {
    reader.releaseLock();
  }
}
