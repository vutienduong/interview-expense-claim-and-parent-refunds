let labEpoch = 0;
function initLab() {
  const lab = qs("#scan");
  if (!lab) return;
  let generation = ++labEpoch;
  lab.innerHTML = `<div class="bar" style="margin:0"><h2>Receipt lab</h2><div class="controls"><input type="file" id="upload" accept="image/jpeg,image/png" aria-label="Choose a synthetic receipt"><button id="sample">Hotel sample</button><button id="read" class="primary">Read receipt</button></div></div>
 <small>Local OCR · Compare a synthetic PNG or JPEG with C-003. The image stays in this tab. Review fields before linking them to the claim.</small>
 <div class="lab"><div class="paper"><img id="receiptImage" alt="Receipt under review"></div>
 <div><div id="progress" role="status"></div><div class="pair">
 <label>Merchant<input id="merchant"></label><label>Receipt ID<input id="receipt"></label>
 <label>Expense date<input id="date" type="date"></label><label>Currency<select id="currency"><option value="">Choose</option><option>MYR</option><option>SGD</option></select></label>
 <label>Receipt total<input id="total" inputmode="decimal"></label>
 <div class="fact"><span>Claim C-003</span><b>MYR 4,900.00</b><small>Supervisor limit S$500</small></div></div>
 <details><summary>Raw OCR text</summary><pre id="raw"></pre></details>
 <button class="primary" id="evaluate" disabled>Check against claim</button>
 <div id="result" role="status"></div><button id="attach" hidden>Link reviewed fields to C-003</button></div></div>`;
  const names = ["merchant", "receipt", "date", "currency", "total"],
    img = qs("#receiptImage");
  const status = (t) => (qs("#progress").textContent = t);
  function clear() {
    generation = ++labEpoch;
    for (const n of names) qs("#" + n).value = "";
    qs("#attach").hidden = true;
    qs("#evaluate").disabled = true;
    qs("#raw").textContent = "";
    qs("#result").textContent = "";
    qs("#read").disabled = false;
    status("Check each extracted field against the image.");
  }
  function sample() {
    clear();
    qs("#upload").value = "";
    const cv = document.createElement("canvas");
    cv.width = 820;
    cv.height = 840;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 820, 840);
    ctx.fillStyle = "#142631";
    [
      "Fixture Hotel KL",
      "Receipt: KL-003",
      "Date: 2026-12-10",
      "Room charges     3 nights",
      "Total MYR 4,900.00",
      "SAMPLE RECEIPT",
    ].forEach((line, i) => {
      ctx.font =
        (i === 0 || i === 4 ? "bold " : "") +
        (i === 5 ? 31 : 49) +
        "px monospace";
      ctx.fillText(line, 60, 112 + i * 122);
    });
    img.src = cv.toDataURL();
  }
  qs("#sample").onclick = sample;
  sample();
  qs("#upload").onchange = async (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    clear();
    img.removeAttribute("src");
    qs("#read").disabled = true;
    if (
      !["image/png", "image/jpeg"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    )
      return status("Choose a JPEG or PNG up to 5 MB.");
    const id = generation;
    const url = URL.createObjectURL(file);
    try {
      img.src = url;
      await img.decode();
      if (id !== labEpoch) return;
      if (img.naturalWidth * img.naturalHeight > 12000000) throw Error();
      qs("#read").disabled = false;
    } catch {
      if (id === labEpoch) {
        img.removeAttribute("src");
        status("Invalid image or more than 12 megapixels.");
      }
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  qs("#read").onclick = async () => {
    clear();
    const id = generation;
    qs("#read").disabled = true;
    status("Reading locally with Tesseract OCR…");
    let worker, url;
    try {
      await img.decode();
      const cv = document.createElement("canvas"),
        scale = Math.min(
          1,
          2200 / Math.max(img.naturalWidth, img.naturalHeight),
        );
      cv.width = img.naturalWidth * scale;
      cv.height = img.naturalHeight * scale;
      const ctx = cv.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
      const resources = JSON.parse(
        await new Response(
          new Blob([bytes(qs("#runtime").textContent)])
            .stream()
            .pipeThrough(new DecompressionStream("gzip")),
        ).text(),
      );
      if (id !== labEpoch) return;
      url = URL.createObjectURL(
        new Blob(
          [
            `self.fetch=async path=>{if(!String(path).endsWith('/eng.traineddata'))throw Error('Only local English OCR data is available');return new Response(Uint8Array.from(atob("${resources.eng}"),c=>c.charCodeAt(0)))};\n`,
            resources.src,
          ],
          { type: "application/javascript" },
        ),
      );
      worker = await Promise.race([
        Tesseract.createWorker("eng", 1, {
          langPath: "https://offline.invalid",
          workerPath: url,
          workerBlobURL: false,
          cacheMethod: "none",
          gzip: false,
          errorHandler: (err) => console.error(err),
        }),
        new Promise((_, reject) =>
          setTimeout(() => reject(Error("OCR start timeout")), 25000),
        ),
      ]);
      await worker.setParameters({ tessedit_pageseg_mode: "6" });
      const { data } = await worker.recognize(cv);
      if (id !== labEpoch) return;
      qs("#raw").textContent = data.text;
      const values = E.readText(data.text);
      for (const n of names) qs("#" + n).value = values[n];
      status(
        "OCR confidence " +
          Math.round(data.confidence) +
          " / 100 · Verify all fields before checking.",
      );
      qs("#evaluate").disabled = false;
    } catch (err) {
      if (id === labEpoch)
        status("OCR unavailable. Try the sample in a recent Chrome browser.");
      console.error(err);
    } finally {
      if (worker) await worker.terminate();
      if (url) URL.revokeObjectURL(url);
      if (id === labEpoch) qs("#read").disabled = false;
    }
  };
  for (const n of names)
    qs("#" + n).oninput = () => {
      qs("#result").textContent = "";
      qs("#attach").hidden = true;
    };
  qs("#attach").onclick = () =>
    action(() => {
      E.attachReceipt(
        state,
        Object.fromEntries(names.map((n) => [n, qs("#" + n).value.trim()])),
      );
      selected = "C-003";
      active = "queue";
      qs("#attach").hidden = true;
      qs("#detail").scrollTop = 0;
    });
  qs("#evaluate").onclick = () => {
    try {
      const r = E.preview(
        state,
        Object.fromEntries(names.map((n) => [n, qs("#" + n).value.trim()])),
      );
      qs("#attach").hidden = !r.matches || !!state.batch;
      qs("#result").textContent = r.matches
        ? r.outcome +
          " · " +
          fmt(r.amount) +
          " at the illustrative rate. Supervisor limit exceeded. Route to the centre manager."
        : "HOLD · Receipt and claim differ. Compare the original evidence before approval.";
    } catch (e) {
      qs("#result").textContent = e.message;
    }
  };
}
