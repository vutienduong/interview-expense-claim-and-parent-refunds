# ClaimDesk

Open **ClaimDesk-MVP.html** in a recent desktop Chrome browser. It contains the entire app, English OCR model and WebAssembly worker. No installation, server, API key or external request is needed. Use synthetic evidence only.

## Walkthrough

1. Reset the demo and run policy checks. The seven initial cases yield one Pay, four Hold and two Send back decisions. Evaluation compares these initial results with seven reference labels. It cannot establish 95% production accuracy.
2. Compare C-002 with the October claim. A different total does not clear the duplicate warning. For this scenario assume a reviewer confirms the duplicate. Reject it and the confirmed company card match in C-006.
3. Open Receipt lab and read the sample hotel image. Check the OCR output against the image, including the receipt ID KL-003. Correct any reading error, check again, and link the reviewed fields. Record manager approval for C-003 and approve as Finance.
4. Verify R-004 by simulated trusted callback. Compare the original request with the authorised destination. Review R-007 without offsetting the sibling balance. Supply the date and approval for C-005. Approve all four remaining eligible requests including C-001.
5. Stage the five approved lines for S$3,830.50. Confirm as checker. Simulate a missing bank result and look up the original reference. Inspect Audit trail. One batch per reset. The simulation CSV is never suitable for upload to a bank.

## Boundaries

Receipt lab uses local Tesseract OCR, a conservative English parser and a manual review form. Use synthetic JPEG or PNG files up to 5 MB and 12 MP. The parser expects a merchant on line one, Receipt or Invoice ID, ISO date, and a single Total in MYR, RM, SGD or S$. OCR confidence applies to the text as a whole. Handwriting and arbitrary layouts can fail. The lab compares fields only with the hotel fixture. It does not create new claims. Raw text and images remain in memory. Linking saves reviewed fields, invalidates prior Finance approval and leaves the underlying claim unchanged.

Case IDs, ordinary checks, historical records, rates, entitlements and verification events are illustrative. The app simulates identity, manager and bank roles, settlement and reference lookups. There is no live model API, Business Central integration or payment rail. Local storage may be unavailable on file URLs. Browser state and audit history are editable. Do not use this app for actual payments.

## Development

Edit shell.html, style.css, ui.js, lab.js or engine.cjs. Run node build.cjs to regenerate the portable HTML. Run node --test *.test.cjs to verify the engine and the bundled queue handlers. The lightweight DOM test omits real OCR. Exercise it in Chrome using the steps above.

The vendor folder includes Tesseract.js and tesseract.js-core 7.0.0, English tessdata from the Tesseract 5.5.1 Homebrew distribution, and licence notices. vendor/pack.cjs rebuilds ocr.b64 from those two Node packages with the path to eng.traineddata as its first argument. The worker uses a local in-memory response for English language data and embeds the LSTM WebAssembly binary. Ordinary builds use the packed files directly.
