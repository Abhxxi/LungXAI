import React from "react";
import {
  ArrowUpRight,
  Layers3,
  HeartPulse,
  BookOpen,
  SlidersHorizontal,
  ScanSearch,
  ChartNoAxesCombined,
} from "lucide-react";
import notes from "../../backend/notes.json";
import { orderResults, percent, label } from "./data.mjs";

export function Summary({ result, select }) {
  const flags = orderResults(result.findings).filter((r) => r.flagged);
  const top = flags[0],
    changed = result.findings.filter((r) => r.stability?.crossed);
  return (
    <section className="overview panel fade">
      <div>
        <small>
          <ScanSearch />
          {top ? "Highest-scoring flag" : "Model summary"}
        </small>
        <h2>{top ? label(top.name) : "No supported findings flagged"}</h2>
        <p>
          {top
            ? percent(top.score) +
              " score · " +
              percent(top.threshold) +
              " cutoff"
            : "A below-cutoff score cannot rule out disease."}
        </p>
        {flags.length > 1 && (
          <div className="moreflags">
            Also flagged{" "}
            {flags.slice(1).map((r) => (
              <button key={r.name} onClick={() => select(r.name)}>
                {label(r.name)}
              </button>
            ))}
          </div>
        )}
      </div>
      <div>
        <small>
          <HeartPulse />
          Clinical severity
        </small>
        <h3>Undetermined</h3>
        <p>V2 learned finding labels without severity grades.</p>
      </div>
      <div>
        <small>
          <ChartNoAxesCombined />
          Input sensitivity
        </small>
        {result.input ? (
          <>
            <h3>
              {changed.length
                ? changed.length + " of 12 flags changed"
                : "All flags unchanged"}
            </h3>
            <p>
              {changed.length
                ? changed.map((r) => label(r.name)).join(", ")
                : "Four small changes to brightness or contrast."}
            </p>
          </>
        ) : (
          <>
            <h3>Unavailable</h3>
            <p>The saved example has no original scan for retesting.</p>
          </>
        )}
      </div>
    </section>
  );
}

export function Context({ row }) {
  const [meaning, symptoms, source, url] = notes[row.name];
  const st = row.stability;
  return (
    <section className="context panel">
      <div>
        <small>
          <BookOpen />
          Finding guide
        </small>
        <h3>
          {label(row.name)}{" "}
          <span>{row.flagged ? "Flagged" : "Below cutoff"}</span>
        </h3>
        <p>
          {meaning} {symptoms}
        </p>
        <a target="_blank" rel="noreferrer" href={url}>
          {source}
          <ArrowUpRight size={15} />
        </a>
      </div>
      <div>
        <small>
          <SlidersHorizontal />
          Score range
        </small>
        {st ? (
          <>
            <h3>
              {percent(st.min)} – {percent(st.max)}
            </h3>
            <p>
              {st.crossed
                ? "The score crossed the cutoff."
                : "The flag stayed the same."}{" "}
              This range covers the original and four variations. It does not
              measure diagnostic certainty.
            </p>
          </>
        ) : (
          <p>
            Analyze an original image to check whether small changes in
            brightness or contrast affect this flag.
          </p>
        )}
      </div>
      <div>
        <small>
          <HeartPulse />
          Follow-up
        </small>
        <p>
          Only a clinician can interpret a scan alongside symptoms and medical
          history. Seek emergency help for severe difficulty breathing
          regardless of these scores.
        </p>
        <a
          target="_blank"
          rel="noreferrer"
          href="https://www.nhs.uk/symptoms/shortness-of-breath/"
        >
          NHS guidance
          <ArrowUpRight size={15} />
        </a>
      </div>
    </section>
  );
}
