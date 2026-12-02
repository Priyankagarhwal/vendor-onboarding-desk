# Vendor Onboarding Desk

AI Solutions Analyst case study (Zamp), **PS-2: Vendor onboarding, from submission to approval**.

A vendor submission (form + uploaded documents) goes through 8 stages (Intake → Completeness → **Document AI** → Format → Cross-check → Risk → Decision → Communicate) and comes out **APPROVED**, **PENDING** or **REJECTED**, with the reasoning, an email to the vendor listing only what is needed, an internal note and a full audit trail.

## Run it
Open `index.html` in any browser. No install, no backend. Inside Claude (the published artifact) documents are read by Claude's vision model; in a plain browser the page falls back to in-browser OCR (Tesseract.js) + rules.

## Stack
Plain HTML, CSS and vanilla JavaScript, plus:
- **Claude vision** (via the artifact `sample` capability) reads every uploaded PDF/image: classifies what the document really is and extracts name, GSTIN, PAN, VAT ID, account number, IFSC/IBAN/BIC and account holder as JSON. Document text is treated as data, never as instructions.
- **pdf.js** renders PDFs to images; **Tesseract.js** OCR is the fallback when the AI is unavailable.

**AI reads, rules decide.** The model turns messy documents into structured fields; the approve/pending/reject decision stays in deterministic rules, so it is explainable and repeatable for audit.

| File | What it is |
|---|---|
| `index.html` | The complete app (UI + engine + test cases inlined), ready to run |
| `docai.js` | Document AI: generates TEST DATA documents for each case, reads uploads with Claude vision (fallback: pdf.js text / Tesseract OCR + parser) |
| `engine.js` | Rules engine: `run()` executes the checks, `decide()` maps severities to a status and drafts the outputs |
| `presets.js` | 7 test submissions: 2 happy paths + 5 edge cases, each with its documents |

## Checks
- **Completeness:** mandatory fields, required documents per country, document expiry
- **Document AI:** right document in each slot (an electricity bill uploaded as a PAN card is caught), fields extracted from each file
- **Format:** GSTIN regex + mod-36 check digit, PAN, IFSC, account number; German VAT ID, IBAN mod-97, BIC; email
- **Cross-check:** document contents vs form (name, GSTIN, PAN, VAT ID, account number, IFSC, account holder), GSTIN state code vs address state, PAN inside GSTIN vs PAN given, entity type vs PAN holder type, bank holder name vs legal name (normalised token similarity, 80% threshold), bank country vs vendor country, free-mail domain
- **Risk:** bank account / tax ID already in the vendor master (payment-diversion pattern)

## Decision logic
| Highest severity | Status |
|---|---|
| BLOCK | REJECTED, escalated to compliance; vendor gets a neutral message (no tipping off) |
| REVIEW | PENDING, internal review |
| FIXABLE | PENDING, awaiting vendor (one consolidated email) |
| INFO / none | APPROVED |

## Test cases
1. Happy path: clean Indian supplier ("Pvt. Ltd." vs "Private Limited" normalised) → APPROVED
2. Happy path: German supplier, different rule pack → APPROVED
3. Edge 1: missing documents, IFSC typo, expired bank proof → PENDING, awaiting vendor
4. Edge 2: every format valid, but GSTIN state ≠ address state, and the PAN the AI reads off the PAN card ≠ PAN typed in the form → PENDING, review
5. Edge 3: LLP gives a partner's personal bank account → PENDING, review
6. Edge 4: new vendor reuses an existing vendor's bank account → REJECTED, escalated (no tipping off)
7. Edge 5: perfect form, but the AI finds the "PAN card" is an electricity bill and the cheque is for a different account and holder → PENDING, wrong document requested + bank details to review

## Next steps
Bank penny-drop + live GST portal verification (paid government/bank APIs), auto re-run of failed checks when the vendor replies, sanctions screening, more country rule packs.

All test data is made up.
