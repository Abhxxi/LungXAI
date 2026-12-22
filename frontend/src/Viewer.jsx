import React, { useEffect, useRef, useState } from "react";
import {
  Scan,
  Columns2,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
  Maximize,
  Minimize,
  RotateCcw,
  Layers3,
  Crosshair,
} from "lucide-react";
import { label } from "./data.mjs";

function Tool({ title, children, ...props }) {
  return (
    <button {...props} className="tool" aria-label={title} title={title}>
      {children}
    </button>
  );
}

export function Viewer({
  file,
  preview,
  busy,
  result,
  selected,
  example,
  hasExampleMap,
}) {
  const [full, setFull] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState(72);
  const [overlay, setOverlay] = useState(true);
  const [compare, setCompare] = useState(false);
  const [tools, setTools] = useState(false);
  const [light, brightness] = useState(100);
  const [tone, contrast] = useState(100);
  const [inverse, invert] = useState(false);
  const clearFilters = () => {
    brightness(100);
    contrast(100);
    invert(false);
  };
  const dragging = useRef(null);
  const box = useRef(null);
  const reset = () => {
    clearFilters();
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };
  useEffect(() => {
    reset();
    setOverlay(true);
    setOpacity(72);
    setCompare(false);
    setTools(false);
  }, [file, example, !!result]);
  useEffect(() => {
    setOverlay(true);
    setPan({ x: 0, y: 0 });
    setZoom(1);
  }, [selected?.name]);
  useEffect(() => {
    if (!full) return;
    const old = document.activeElement;
    const exit = (e) => {
      if (e.key === "Escape") setFull(false);
      if (e.key === "Tab") {
        const a = Array.from(
          box.current.querySelectorAll("button:not(:disabled),input"),
        );
        if (e.shiftKey && document.activeElement === a[0]) {
          e.preventDefault();
          a.at(-1).focus();
        } else if (!e.shiftKey && document.activeElement === a.at(-1)) {
          e.preventDefault();
          a[0].focus();
        }
      }
    };
    box.current.querySelector('[aria-label="Close enlarged viewer"]')?.focus();
    window.addEventListener("keydown", exit);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", exit);
      document.body.style.overflow = "";
      old?.focus();
    };
  }, [full]);
  const savedMap = example && hasExampleMap && selected?.name === "Effusion";
  const src = example
    ? savedMap
      ? "/api/example.png"
      : null
    : result?.input || preview;
  const canOverlay = !!selected?.map;
  const show = overlay && canOverlay;
  const dual = compare && canOverlay && overlay;
  const filter =
    "brightness(" +
    light +
    "%) contrast(" +
    tone +
    "%) invert(" +
    (inverse ? 1 : 0) +
    ")";
  const zoomBy = (value) => {
    setZoom((z) => Math.min(3, Math.max(1, z + value)));
    setPan({ x: 0, y: 0 });
  };
  function move(e) {
    if (!dragging.current || zoom <= 1) return;
    const max =
      (Math.min(
        e.currentTarget.clientWidth / (dual ? 2 : 1),
        e.currentTarget.clientHeight,
      ) *
        (zoom - 1)) /
      2;
    const clamp = (n) => Math.max(-max, Math.min(max, n));
    setPan({
      x: clamp(e.clientX - dragging.current.x),
      y: clamp(e.clientY - dragging.current.y),
    });
  }
  return (
    <section
      ref={box}
      className={"viewer" + (full ? " expanded" : "")}
      role={full ? "dialog" : "region"}
      aria-modal={full ? "true" : undefined}
      aria-label="Image viewer"
    >
      <div className="toolbar">
        <span>
          <Scan />
          Image viewer
        </span>
        <div className="toolrow">
          {src && !savedMap && (
            <Tool
              title="Image controls"
              aria-pressed={tools}
              onClick={() => setTools(!tools)}
            >
              <SlidersHorizontal />
            </Tool>
          )}
          {src && (
            <>
              <Tool
                title="Zoom out"
                disabled={zoom === 1}
                onClick={() => zoomBy(-0.25)}
              >
                <ZoomOut />
              </Tool>
              <button onClick={reset} title="Reset view" className="zoom">
                {Math.round(zoom * 100)}%
              </button>
              <Tool
                title="Zoom in"
                disabled={zoom === 3}
                onClick={() => zoomBy(0.25)}
              >
                <ZoomIn />
              </Tool>
              <Tool title="Reset view" onClick={reset}>
                <RotateCcw />
              </Tool>
              <i />
            </>
          )}
          <Tool
            title={full ? "Close enlarged viewer" : "Enlarge viewer"}
            onClick={() => setFull((v) => !v)}
          >
            {full ? <Minimize /> : <Maximize />}
          </Tool>
        </div>
      </div>
      {src && !savedMap && tools && (
        <div className="filters">
          <label>
            Brightness {light}%{" "}
            <input
              type="range"
              min="40"
              max="160"
              value={light}
              onChange={(e) => brightness(+e.target.value)}
            />
          </label>
          <label>
            Contrast {tone}%{" "}
            <input
              type="range"
              min="40"
              max="160"
              value={tone}
              onChange={(e) => contrast(+e.target.value)}
            />
          </label>
          <button onClick={() => invert(!inverse)} aria-pressed={inverse}>
            Invert
          </button>
          <button onClick={clearFilters}>Reset</button>
          <small>Display only · Scores and PDF stay unchanged</small>
        </div>
      )}
      <div
        className={
          "stage " +
          (src ? "has-scan" : "empty") +
          (zoom > 1 ? " pannable" : "")
        }
        onPointerDown={(e) => {
          if (zoom <= 1) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragging.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
        }}
        onPointerMove={move}
        onPointerUp={() => (dragging.current = null)}
        onPointerCancel={() => (dragging.current = null)}
      >
        {src ? (
          <div className={"panes" + (dual ? " dual" : "")}>
            {(dual ? [false, true] : [show]).map((heat, i) => (
              <div className="pane" key={i}>
                <div
                  className="plane"
                  style={{
                    transform:
                      "translate(" +
                      pan.x +
                      "px," +
                      pan.y +
                      "px) scale(" +
                      zoom +
                      ")",
                  }}
                >
                  <img
                    style={{
                      filter: savedMap || (!heat && dual) ? "none" : filter,
                    }}
                    src={dual && !heat ? preview : src}
                    alt={
                      savedMap
                        ? "Saved Effusion Grad-CAM"
                        : dual && !heat
                          ? "Original X-ray"
                          : "Selected chest image"
                    }
                    draggable={false}
                  />
                  {heat && (
                    <img
                      src={selected.map}
                      style={{ opacity: opacity / 100 }}
                      alt={label(selected.name) + " activation overlay"}
                      draggable={false}
                    />
                  )}
                </div>
                {dual && <b>{heat ? "Grad-CAM · 224 × 224" : "Original"}</b>}
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="grid" />
            <img
              className="anatomy"
              src="/lungs.png"
              alt="Anatomical illustration of the lungs"
              draggable={false}
            />
            <div className="corners" aria-hidden="true">
              <b />
              <b />
              <b />
              <b />
            </div>
            <div className="ticks left" />
            <div className="ticks right" />
          </>
        )}
        {busy && <div className="sweep" />}
      </div>
      {canOverlay ? (
        <div className="blend">
          <button
            className={overlay ? "on" : ""}
            onClick={() => setOverlay(!overlay)}
            aria-pressed={overlay}
          >
            <Layers3 />
            Grad-CAM
          </button>
          <button
            className={dual ? "on" : ""}
            aria-pressed={dual}
            onClick={() => {
              setCompare(!dual);
              setOverlay(true);
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
          >
            <Columns2 />
            Compare
          </button>
          <label>
            Opacity
            <input
              type="range"
              min="0"
              max="100"
              disabled={!overlay}
              value={opacity}
              onChange={(e) => setOpacity(+e.target.value)}
            />
            <span>{opacity}%</span>
          </label>
        </div>
      ) : null}
      <div className="caption">
        {!src ? (
          <>
            <span>
              <Crosshair />
              Anatomical illustration
            </span>
            <small>{example ? "SAVED SCORES" : "PREVIEW"}</small>
          </>
        ) : (
          <>
            <span>
              {savedMap
                ? "Effusion · saved overlay"
                : busy
                  ? "Analyzing scan…"
                  : !result
                    ? "Original scan"
                    : show
                      ? label(selected.name) + " · Grad-CAM"
                      : canOverlay
                        ? "Model input"
                        : "No positive map · " + label(selected.name)}
            </span>
            <small>
              {savedMap
                ? "KAGGLE"
                : result
                  ? "224 × 224"
                  : file?.type.split("/")[1]?.toUpperCase()}
            </small>
          </>
        )}
      </div>
    </section>
  );
}
