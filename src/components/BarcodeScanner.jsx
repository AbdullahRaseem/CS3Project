import { useEffect, useRef, useState } from "react";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import readerUrl from "zxing-wasm/reader/zxing_reader.wasm?url";
import { lookUpBarcode, sameBarcode, validBarcode } from "../data/barcodeFoods";
import { diaryFields } from "../data/mealPlans";
import { tapFeedback } from "../native";
import useCamera from "./useCamera";
import "./Camera.css";

prepareZXingModule({ overrides: { locateFile: (path, prefix) => path.endsWith(".wasm") ? readerUrl : prefix + path } });
const readerOptions = { formats: ["EAN13", "EAN8", "UPCA", "UPCE"], maxNumberOfSymbols: 1, tryHarder: true };

async function findBarcode(image) {
  const [result] = await readBarcodes(image, readerOptions);
  return result && validBarcode(result.text) ? result.text : "";
}

export default function BarcodeScanner({ foods, onLog, onManual }) {
  const [barcode, setBarcode] = useState("");
  return barcode
    ? <ScannedFood key={barcode} barcode={barcode} foods={foods} onLog={onLog} onManual={onManual} onAgain={() => setBarcode("")} />
    : <Scanner onFound={(code) => { tapFeedback(); setBarcode(code); }} />;
}

function Scanner({ onFound }) {
  const { video, status, message } = useCamera("environment");
  const [problem, setProblem] = useState("");
  const report = useRef(onFound);
  useEffect(() => { report.current = onFound; });

  useEffect(() => {
    if (status !== "ready") return;
    let timer;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });

    async function scan() {
      const { videoWidth: width, videoHeight: height } = video.current ?? {};
      if (width && !document.hidden) {
        // Read the middle of the picture, where the frame is drawn.
        const [cropWidth, cropHeight] = [width * 0.9, height * 0.6];
        const scale = Math.min(1, 1000 / cropWidth);
        canvas.width = Math.round(cropWidth * scale);
        canvas.height = Math.round(cropHeight * scale);
        context.drawImage(video.current, (width - cropWidth) / 2, (height - cropHeight) / 2, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
        try {
          const code = await findBarcode(context.getImageData(0, 0, canvas.width, canvas.height));
          if (stopped) return;
          if (code) {
            report.current(code);
            return;
          }
        } catch {
          if (!stopped) setProblem("The scanner couldn’t load. Type the number under the bars instead.");
          return;
        }
      }
      if (!stopped) timer = setTimeout(scan, 160);
    }
    scan();
    return () => { stopped = true; clearTimeout(timer); };
  }, [status, video]);

  async function readPhoto(event) {
    const [file] = event.target.files;
    event.target.value = "";
    if (!file) return;
    setProblem("Reading the photo…");
    try {
      const code = await findBarcode(file);
      if (code) onFound(code);
      else setProblem("No barcode found in that photo. Try a closer, sharper one.");
    } catch {
      setProblem("That photo couldn’t be read. Try another one.");
    }
  }

  function submit(event) {
    event.preventDefault();
    const code = new FormData(event.currentTarget).get("barcode").replace(/\D/g, "");
    if (validBarcode(code)) onFound(code);
    else setProblem("Check the number. It should be the 8, 12, or 13 digits under the bars.");
  }

  return <div className="stack">
    <div className="camera-view is-wide" hidden={status === "error"}>
      <video ref={video} muted playsInline aria-label="Camera preview" />
      <span className="camera-frame" aria-hidden="true" />
    </div>
    <p role="status">{problem || message || (status === "ready" ? "Hold the barcode inside the frame." : "Starting the camera…")}</p>
    <form className="camera-row" onSubmit={submit}>
      <label>Or type the barcode<input name="barcode" inputMode="numeric" autoComplete="off" maxLength={20} placeholder="Digits under the bars" /></label>
      <button className="secondary">Look up</button>
    </form>
    <label className="camera-photo">Use a photo of the barcode<input type="file" accept="image/*" onChange={readPhoto} /></label>
  </div>;
}

function ScannedFood({ barcode, foods, onLog, onManual, onAgain }) {
  const saved = foods.find((food) => sameBarcode(food.barcode, barcode));
  const [result, setResult] = useState(saved ? { status: "found", food: saved } : { status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const known = Boolean(saved);

  useEffect(() => {
    if (known) return;
    const request = new AbortController();
    const timeout = setTimeout(() => request.abort("slow"), 12000);
    lookUpBarcode(barcode, request.signal)
      .then((food) => setResult(food ? { status: "found", food } : { status: "missing" }))
      .catch(() => { if (!request.signal.aborted || request.signal.reason === "slow") setResult({ status: "error" }); })
      .finally(() => clearTimeout(timeout));
    return () => { clearTimeout(timeout); request.abort("closed"); };
  }, [barcode, attempt, known]);

  const again = <button type="button" className="secondary" onClick={onAgain}>Scan another</button>;
  if (result.status === "loading") return <p role="status">Looking up {barcode}…</p>;
  if (result.status === "error") return <div className="stack">
    <p role="alert">The food database didn’t answer. Check your connection and try again.</p>
    <div className="actions"><button type="button" onClick={() => { setResult({ status: "loading" }); setAttempt(attempt + 1); }}>Try again</button>{again}</div>
  </div>;
  if (result.status === "missing") return <div className="stack">
    <p role="status">Barcode {barcode} isn’t in the food database yet. You can enter the label yourself.</p>
    <div className="actions"><button type="button" onClick={onManual}>Enter the label</button>{again}</div>
  </div>;

  const { food } = result;
  const missing = diaryFields.filter(([key]) => !Number.isFinite(food[key]));

  function add(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const servings = Number(form.get("servings"));
    if (!Number.isFinite(servings) || servings <= 0 || servings > 100) return;
    onLog(food, servings, form.has("keep"));
  }

  return <form className="stack" onSubmit={add}>
    <div className="scanned-food" role="status">
      <h3>{food.name}</h3>
      <p>{[food.brand, "per " + food.serving].filter(Boolean).join(" · ")}</p>
      <dl>{diaryFields.map(([key, label, unit]) => <div key={key}><dt>{label}</dt><dd>{Number.isFinite(food[key]) ? <>{food[key]} <small>{unit}</small></> : "–"}</dd></div>)}</dl>
      {missing.length > 0 && <p>Some label values are missing for this product.</p>}
    </div>
    <label>Number of servings ({food.serving} each)<input name="servings" type="number" inputMode="decimal" min="0.01" max="100" step="any" defaultValue="1" required /></label>
    {!saved && <label className="check"><input name="keep" type="checkbox" defaultChecked />Save to My foods for next time</label>}
    <div className="actions"><button>Add to diary</button>{again}</div>
    {!saved && <p className="muted">Data from <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a>, written by volunteers. Check it against the package.</p>}
  </form>;
}
