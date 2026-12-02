# Vendor Onboarding Desk

AI Solutions Analyst case study (Zamp), **PS-2: Vendor onboarding, from submission to approval**.

A vendor submission goes through 7 stages (Intake → Completeness → Format → Cross-check → Risk → Decision → Communicate) and comes out **APPROVED**, **PENDING** or **REJECTED**, with the reasoning, an email to the vendor listing only what is needed, an internal note and a full audit trail.

## Run it
Open `index.html` in any browser. No install, no backend, no API key.

## Stack
Plain HTML, CSS and vanilla JavaScript. The rules engine is deterministic on purpose: onboarding decisions must be explainable and repeatable for audit, and the live demo can't fail on an API outage.

| File | What it is |
|---|---|
| `index.html` | The complete app (UI + engine + test cases inlined), ready to run |
| `engine.js` | Rules engine: `run()` executes the checks, `decide()` maps severities to a status and drafts the outputs |
| `presets.js` | 6 test submissions: 2 happy paths + 4 edge cases |

## Checks
- **Completeness:** mandatory fields, required documents per country, document expiry
- **Format:** GSTIN regex + mod-36 check digit, PAN, IFSC, account number; German VAT ID, IBAN mod-97, BIC; email
- **Cross-check:** GSTIN state code vs address state, PAN inside GSTIN vs PAN given, entity type vs PAN holder type, bank holder name vs legal name (normalised token similarity, 80% threshold), bank country vs vendor country, free-mail domain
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
4. Edge 2: every format valid, but GSTIN state ≠ address state and GSTIN PAN ≠ PAN given → PENDING, review
5. Edge 3: LLP gives a partner's personal bank account → PENDING, review
6. Edge 4: new vendor reuses an existing vendor's bank account → REJECTED, escalated

## Next steps
Bank penny-drop + GST portal verification, LLM/OCR extraction of uploaded certificates cross-checked against form fields, auto re-run of failed checks when the vendor replies, sanctions screening, more country rule packs.

All test data is made up.
