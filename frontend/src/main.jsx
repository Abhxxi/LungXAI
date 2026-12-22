import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Sun,
  Moon,
  Activity,
  ScanLine,
  ChartNoAxesColumn,
  BookOpen,
  LockKeyhole,
  Check,
  FileImage,
  ArrowRight,
  ArrowUpFromLine,
  ArrowLeft,
  Upload,
  X,
  ImagePlus,
  ChevronRight,
  ShieldCheck,
  FileDown,
  Layers3,
  Plus,
  Info,
  GalleryHorizontalEnd,
  CircleHelp,
  LoaderCircle,
} from "lucide-react";
import { Viewer } from "./Viewer.jsx";
import { Evaluation, Guide } from "./Review.jsx";
import {
  evaluation,
  label,
  orderResults,
  percent,
  validate,
  readAnalysis,
} from "./data.mjs";
import { Summary, Context } from "./Insights.jsx";
import "./style.css";
import "./studio.css";

const pages = [
  ["Workspace", ScanLine],
  ["Performance", ChartNoAxesColumn],
  ["Guide", BookOpen],
];
function Header({ page, go, status, busy }) {
  const [dark, toggle] = useState(
    () => localStorage.getItem("lx-theme") !== "light",
  );
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("lx-theme", dark ? "dark" : "light");
  }, [dark]);
  return (
    <header>
      <div className="wrap topbar">
        <button className="brand" onClick={() => go(0)}>
          <img src="/mark.svg" alt="" />
          LungX<span>AI</span>
        </button>
        <nav>
          {pages.map(([name, Icon], i) => (
            <button
              key={i}
              disabled={busy && i !== 0}
              aria-current={page === i ? "page" : undefined}
              onClick={() => go(i)}
            >
              <Icon />
              {name}
            </button>
          ))}
        </nav>
        <button
          title={dark ? "Light mode" : "Dark mode"}
          aria-label={dark ? "Light mode" : "Dark mode"}
          className="theme"
          onClick={() => toggle(!dark)}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
        <button
          className={"health " + (status.ready ? "active" : "")}
          onClick={() => go(2)}
          disabled={busy}
          title="Model and setup details"
        >
          <i />
          {status.ready
            ? "Local · " + status.device.toUpperCase()
            : status.problem
              ? "Model setup"
              : "Connecting"}
        </button>
      </div>
    </header>
  );
}

function Steps({ step }) {
  return (
    <ol className="steps">
      {["Upload", "Analyze", "Review"].map((s, i) => (
        <li
          key={s}
          className={i < step ? "done" : i === step ? "current" : ""}
          aria-current={i === step ? "step" : undefined}
        >
          <span>{i < step ? <Check /> : i + 1}</span>
          {s}
        </li>
      ))}
    </ol>
  );
}

function Picker({
  file,
  setFile,
  choose,
  browse,
  example,
  status,
  run,
  error,
}) {
  const [drag, setDrag] = useState(false);
  return (
    <section className="panel picker">
      <div className="picktop">
        <h2>{file ? "Review your scan" : "New study"}</h2>
        <p>
          {file
            ? "Check the image before running the model."
            : "Use a de-identified, frontal chest X-ray."}
        </p>
      </div>
      {file ? (
        <div className="attached">
          <div className="fileicon">
            <FileImage />
          </div>
          <div>
            <strong>{file.name}</strong>
            <small>
              {file.type.split("/")[1].toUpperCase()} ·{" "}
              {(file.size / 1048576).toFixed(2)} MB
            </small>
          </div>
          <button
            title="Remove file"
            aria-label="Remove file"
            onClick={() => setFile(null)}
          >
            <X />
          </button>
        </div>
      ) : (
        <button
          className={"drop" + (drag ? " over" : "")}
          onClick={browse}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            choose(e.dataTransfer.files);
          }}
        >
          <div className="art" aria-hidden="true">
            <i />
            <div>
              <FileImage size={32} strokeWidth={1.45} />
            </div>
            <b>
              <ArrowUpFromLine size={18} />
            </b>
          </div>
          <strong>
            {drag ? "Release to preview" : "Drop a chest X-ray here"}
          </strong>
          <span>
            PNG or JPG <b>·</b> Up to 10 MB
          </span>
        </button>
      )}
      {file && (
        <div className="checks">
          <span>
            <Check />
            12 finding scores
          </span>
          <span>
            <Check />
            Grad-CAM overlays
          </span>
          <span>
            <Check />
            PDF export
          </span>
        </div>
      )}
      {file && !status.ready && (
        <div className="problem" role="alert">
          {status.problem || "Connecting to the local model…"}
        </div>
      )}
      {error && (
        <div className="problem" role="alert">
          {error}
        </div>
      )}
      <button
        className="primary"
        disabled={file && !status.ready}
        onClick={file ? run : browse}
      >
        {file ? (
          <>
            <ScanLine />
            Analyze X-ray
            <ArrowRight />
          </>
        ) : (
          <>
            <Upload />
            Choose image
          </>
        )}
      </button>
      <button className="example" onClick={file ? browse : example}>
        {file ? (
          <>
            <ImagePlus />
            Replace image
          </>
        ) : (
          <>
            <GalleryHorizontalEnd />
            View saved example
            <ArrowRight />
          </>
        )}
      </button>
      <div className="privacy">
        <LockKeyhole />
        Images stay on this device
      </div>
    </section>
  );
}

function Progress({ phase, count }) {
  return (
    <section className="panel progress" aria-live="polite" aria-busy="true">
      <h2>Analyzing X-ray</h2>
      <p>Checking 12 scores, input sensitivity and activation maps.</p>
      <div className="skeleton" aria-hidden="true">
        {[74, 59, 80, 49, 65].map((n) => (
          <div key={n}>
            <i style={{ width: n + "%" }} />
            <i />
          </div>
        ))}
      </div>
      <button className="primary working" disabled>
        {count !== null && (
          <span className="fill" style={{ width: percent(count / 12) }} />
        )}
        <LoaderCircle />
        <span>{phase}</span>
      </button>
      <div className="example ghost" aria-hidden="true"></div>
      <div className="privacy">
        <LockKeyhole />
        Images stay on this device
      </div>
    </section>
  );
}

function Results({
  result,
  selected,
  select,
  example,
  reset,
  download,
  saving,
  error,
  hasExampleMap,
}) {
  const rows = orderResults(result.findings);
  useEffect(() => {
    const list = document.querySelector(".rows"),
      row = list?.querySelector(".selected");
    if (row && list) {
      const r = row.getBoundingClientRect(),
        l = list.getBoundingClientRect();
      if (r.top < l.top || r.bottom > l.bottom) list.scrollTop += r.top - l.top;
    }
  }, [selected]);
  const total = rows.filter((r) => r.flagged).length;
  return (
    <section className="panel results fade">
      <div className="rtop">
        <h2>{example ? "Saved example" : "Findings"}</h2>
        <span className="count">{total} of 12 flagged</span>
      </div>
      <p>
        {example
          ? "Kaggle replay · 00011702_039.png"
          : "Select a finding to inspect its Grad-CAM."}
      </p>
      {example && (
        <div className="exampleNote">
          {hasExampleMap
            ? "Only Effusion has a saved overlay. Its score was below the cutoff."
            : "Saved scores only. Load your V2 package to see the Effusion overlay."}
        </div>
      )}
      <div className="labels">
        <span>Finding</span>
        <span>Score</span>
        <span>Cutoff</span>
      </div>
      <div className="rows" role="group" aria-label="Model findings">
        {rows.map((r) => (
          <button
            key={r.name}
            disabled={saving}
            className={
              "row " +
              (r.flagged ? "flag " : "") +
              (r === selected ? "selected" : "")
            }
            aria-pressed={r === selected}
            onClick={() => select(r.name)}
          >
            <span className="finding">
              {r.flagged && <i aria-label="Flagged" title="Flagged" />}
              {label(r.name)}
              {example && hasExampleMap && r.name === "Effusion" && (
                <Layers3 size={13} />
              )}
            </span>
            <span>{percent(r.score)}</span>
            <span>{percent(r.threshold)}</span>
            <span className="track" aria-hidden="true">
              <i style={{ width: percent(r.score) }} />
              <b style={{ left: percent(r.threshold) }} />
            </span>
          </button>
        ))}
      </div>
      <div className="explain">
        <Info />
        <div>
          <strong>
            {label(selected.name)} ·{" "}
            {selected.flagged ? "Flagged" : "Below cutoff"}
          </strong>
          <p>
            {example
              ? "Values are rounded from your saved run."
              : "The marker shows the cutoff."}{" "}
            Scores do not measure probability or severity.
          </p>
        </div>
      </div>
      {error && (
        <div className="problem" role="alert">
          {error}
        </div>
      )}
      {example ? (
        <button className="primary" onClick={reset}>
          <ArrowLeft />
          Back to upload
        </button>
      ) : (
        <button
          className={"primary " + (saving ? "working" : "")}
          onClick={download}
          disabled={saving}
        >
          {saving ? (
            <>
              <LoaderCircle />
              Preparing PDF…
            </>
          ) : (
            <>
              <FileDown />
              Download PDF
            </>
          )}
        </button>
      )}
    </section>
  );
}

async function request(url, file) {
  let response;
  try {
    response = await fetch("/api/" + url, {
      method: "POST",
      headers: {
        "X-LungXAI": "local",
        "Content-Type": "application/octet-stream",
        Accept: url === "analyze" ? "application/x-ndjson" : "application/pdf",
      },
      body: file,
    });
  } catch {
    throw Error("Cannot reach the backend. Check the LungXAI terminal.");
  }
  if (!response.ok) {
    let json = await response.json().catch(() => ({}));
    throw Error(
      typeof json.detail === "string"
        ? json.detail
        : "Could not complete this request. Check the terminal.",
    );
  }
  return response;
}

function App() {
  const [page, go] = useState(0);
  const [status, setStatus] = useState({ ready: false, problem: "" });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [result, setResult] = useState(null);
  const [focus, select] = useState("");
  const [example, setExample] = useState(false);
  const [phase, setPhase] = useState("");
  const [count, setCount] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, warn] = useState("");
  const input = useRef();
  const serial = useRef(0);
  const active = result?.findings.find((r) => r.name === focus);
  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() =>
        setStatus({
          ready: false,
          problem:
            "Start the local server with Start_LungXAI.cmd, then refresh this page.",
        }),
      );
  }, []);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);
  function reset() {
    serial.current++;
    setFile(null);
    setPreview("");
    setResult(null);
    setExample(false);
    select("");
    warn("");
    window.scrollTo(0, 0);
  }
  async function choose(files) {
    const f = files[0];
    if (!f) return;
    const seq = ++serial.current;
    const problem =
      files.length > 1 ? "Choose one scan at a time." : validate(f);
    if (problem) {
      warn(problem);
      return;
    }
    const url = URL.createObjectURL(f);
    try {
      const im = new Image();
      im.src = url;
      await im.decode();
      if (seq !== serial.current) {
        URL.revokeObjectURL(url);
        return;
      }
      if (
        Math.min(im.width, im.height) < 64 ||
        im.width * im.height > 16777216
      ) {
        URL.revokeObjectURL(url);
        warn("Use at least 64 px per side and at most 16 megapixels.");
        return;
      }
      warn("");
      setFile(f);
      setPreview(url);
    } catch {
      URL.revokeObjectURL(url);
      if (seq === serial.current)
        warn("Could not read the image. Try another PNG or JPEG.");
    }
  }
  function replay() {
    reset();
    setExample(true);
    setResult({ findings: evaluation });
    select(status.hasExampleMap ? "Effusion" : "Atelectasis");
  }
  async function run() {
    if (!file || phase || !status.ready) return;
    warn("");
    setCount(null);
    setPhase("Checking scan variations…");
    try {
      const res = await request("analyze", file);
      const data = await readAnalysis(res.body, (n) => {
        setCount(n);
        setPhase("Grad-CAM · " + n + " of 12");
      });
      setPhase("Loading results…");
      const best = orderResults(data.findings)[0];
      await Promise.all(
        [data.input, best.map].filter(Boolean).map((src) => {
          const im = new Image();
          im.src = src;
          return im.decode();
        }),
      );
      setResult(data);
      select(best.name);
      if (innerWidth <= 760) window.scrollTo(0, 0);
    } catch (e) {
      warn(e.message);
    } finally {
      setPhase("");
    }
  }
  async function download() {
    setSaving(true);
    warn("");
    try {
      const res = await request(
        "report?finding=" + encodeURIComponent(focus),
        file,
      );
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = "LungXAI-" + focus + ".pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) {
      warn(e.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <Header {...{ page, go, status, busy: !!phase || saving }} />
      <div className="wrap bodywrap">
        {page === 1 ? (
          <Evaluation back={() => go(0)} />
        ) : page === 2 ? (
          <Guide status={status} back={() => go(0)} />
        ) : (
          <main className="page">
            <div className="intro">
              <div>
                <div className="overline">
                  <i /> {result ? "STUDY REVIEW" : "IMAGING WORKSPACE"}
                </div>
                <h1>
                  {example
                    ? "Example review"
                    : result
                      ? "Analysis results"
                      : "Chest X-ray analysis"}
                </h1>
              </div>
              {result ? (
                <button className="back" disabled={saving} onClick={reset}>
                  <Plus />
                  New scan
                </button>
              ) : (
                <Steps step={phase || file ? 1 : 0} />
              )}
            </div>
            {result && (
              <Summary
                result={result}
                select={(name) => {
                  select(name);
                  document
                    .querySelector(".workspace")
                    .scrollIntoView({ block: "start" });
                }}
              />
            )}
            <div className={"workspace " + (result ? "review" : "")}>
              <Viewer
                {...{
                  file,
                  preview,
                  busy: !!phase,
                  result,
                  example,
                  selected: active,
                  hasExampleMap: status.hasExampleMap,
                }}
              />
              <input
                type="file"
                accept=".png,.jpeg,.jpg,image/png,image/jpeg"
                hidden
                ref={input}
                onChange={(e) => {
                  choose(Array.from(e.target.files));
                  e.target.value = "";
                }}
              />
              {phase ? (
                <Progress phase={phase} count={count} />
              ) : result ? (
                <Results
                  {...{
                    result,
                    selected: active,
                    select,
                    example,
                    reset,
                    download,
                    saving,
                    error,
                    hasExampleMap: status.hasExampleMap,
                  }}
                />
              ) : (
                <Picker
                  {...{
                    file,
                    setFile: reset,
                    choose,
                    browse: () => input.current.click(),
                    example: replay,
                    status,
                    run,
                    error,
                  }}
                />
              )}
            </div>
            {result && <Context row={active} />}
            <div className="model-strip">
              <div className="model-text">
                <Activity />
                <span>
                  DenseNet121 <b>V2</b>
                </span>
                <i />
                <span>12 findings</span>
                <i />
                <span>Grad-CAM</span>
              </div>
              <button onClick={() => go(1)} disabled={!!phase || saving}>
                View performance
                <ChevronRight />
              </button>
            </div>
          </main>
        )}
        <footer>
          <span>
            <ShieldCheck />
            For research only. Do not use for clinical decisions.
          </span>
          <button onClick={() => go(2)} disabled={!!phase || saving}>
            <CircleHelp />
            Workspace guide
          </button>
        </footer>
      </div>
    </>
  );
}
createRoot(document.getElementById("app")).render(<App />);
