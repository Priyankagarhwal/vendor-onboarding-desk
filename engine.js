// ===== Vendor onboarding rules engine (pure functions, no network) =====
const ENGINE = (() => {
  const TODAY = () => new Date().toISOString().slice(0, 10);

  // Existing approved vendor master (what procurement already pays)
  const VENDOR_MASTER = [
    { id: 'V-1042', name: 'Kaveri Packaging Pvt Ltd', taxId: '29AABCK7712Q1ZX', account: '50200012345678', bankCode: 'HDFC0001234' },
    { id: 'V-1077', name: 'Northline Freight LLP', taxId: '07AAMFN3381C1Z4', account: '918020045671234', bankCode: 'UTIB0000456' },
    { id: 'V-1103', name: 'Brightline Electricals Pvt Ltd', taxId: '06AABCB2201D1Z9', account: '000405112233', bankCode: 'ICIC0000004' }
  ];

  const IN_STATES = { '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', '19': 'West Bengal', '24': 'Gujarat', '27': 'Maharashtra', '29': 'Karnataka', '32': 'Kerala', '33': 'Tamil Nadu', '36': 'Telangana' };

  const REQUIRED_DOCS = {
    IN: [['incorporation_certificate', 'Certificate of incorporation / registration'], ['gst_certificate', 'GST registration certificate'], ['pan_card', 'PAN card copy'], ['cancelled_cheque', 'Cancelled cheque or bank letter']],
    DE: [['registration_extract', 'Commercial register extract (Handelsregister)'], ['vat_certificate', 'VAT registration confirmation'], ['bank_letter', 'Bank confirmation letter']]
  };

  const FREE_MAIL = ['gmail.com', 'yahoo.com', 'yahoo.co.in', 'outlook.com', 'hotmail.com', 'rediffmail.com'];
  const B36 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  const gstinCheck = (g) => {
    let sum = 0;
    for (let i = 0; i < 14; i++) { const p = B36.indexOf(g[i]) * (i % 2 ? 2 : 1); sum += Math.floor(p / 36) + (p % 36); }
    return B36[(36 - (sum % 36)) % 36];
  };
  const ibanValid = (iban) => {
    const s = iban.replace(/\s/g, '').toUpperCase();
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
    const r = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, c => (c.charCodeAt(0) - 55).toString());
    let m = 0; for (const d of r) m = (m * 10 + +d) % 97;
    return m === 1;
  };

  const SUFFIX = [[/\bprivate\b/g, 'pvt'], [/\blimited\b/g, 'ltd'], [/\bincorporated\b/g, 'inc'], [/\bcompany\b/g, 'co'], [/\bm\/s\b/g, '']];
  const norm = (n) => { let s = (n || '').toLowerCase().replace(/[.,&()'-]/g, ' '); SUFFIX.forEach(([a, b]) => s = s.replace(a, b)); return s.replace(/\s+/g, ' ').trim(); };
  const LEGAL = ['pvt', 'ltd', 'llp', 'gmbh', 'inc', 'co', 'ag'];
  const nameSim = (a, b) => {
    const A = new Set(norm(a).split(' ').filter(Boolean)), B = new Set(norm(b).split(' ').filter(Boolean));
    if (!A.size || !B.size) return 0;
    const inter = [...A].filter(x => B.has(x)).length;
    return inter / new Set([...A, ...B]).size;
  };
  const hasLegalSuffix = (n) => norm(n).split(' ').some(t => LEGAL.includes(t));

  const ENTITY_PAN = { 'Private Limited': 'C', 'Public Limited': 'C', 'LLP': 'F', 'Partnership': 'F', 'Proprietorship': 'P' };

  // Each check: {stage, id, label, result: pass|warn|fail, sev: ok|info|fixable|review|block, detail, ask?}
  function run(sub, ext) {
    ext = ext || {};
    const out = []; const add = (o) => out.push(Object.assign({ result: 'pass', sev: 'ok' }, o));
    const s = sub || {}; const c = (s.country || '').toUpperCase();
    const bank = s.bank || {}; const docs = s.documents || [];

    // ---- 1. Intake
    add({ stage: 'Intake', id: 'parse', label: 'Submission received and parsed', detail: `${s.legalName || 'Unnamed vendor'} · country ${c || '?'} · ${docs.filter(d => d.provided).length} documents attached` });
    if (!REQUIRED_DOCS[c]) add({ stage: 'Intake', id: 'country', label: 'Supported country', result: 'fail', sev: 'review', detail: `No rule pack for country "${c || 'blank'}". Routed to a human reviewer.` });

    // ---- 2. Completeness
    const fields = [['legalName', 'Legal entity name'], ['entityType', 'Entity type'], ['address', 'Registered address'], ['state', 'State / region'], ['contactEmail', 'Contact email'], ['taxId', c === 'DE' ? 'VAT ID' : 'GSTIN']];
    if (c === 'IN') fields.push(['pan', 'PAN']);
    const missing = fields.filter(([k]) => !String(s[k] || '').trim());
    const bankMissing = [['holderName', 'Bank account holder name'], ['account', c === 'DE' ? 'IBAN' : 'Account number'], ['bankCode', c === 'DE' ? 'BIC/SWIFT' : 'IFSC code']].filter(([k]) => !String(bank[k] || '').trim());
    const allMissing = [...missing, ...bankMissing];
    add({ stage: 'Completeness', id: 'fields', label: 'Mandatory fields present', result: allMissing.length ? 'fail' : 'pass', sev: allMissing.length ? 'fixable' : 'ok', detail: allMissing.length ? 'Missing: ' + allMissing.map(x => x[1]).join(', ') : `All ${fields.length + 3} mandatory fields filled`, ask: allMissing.map(x => `${x[1]} (this field was left blank)`) });
    const req = REQUIRED_DOCS[c] || [];
    const docMissing = req.filter(([t]) => !docs.find(d => d.type === t && d.provided));
    add({ stage: 'Completeness', id: 'docs', label: 'Required documents attached', result: docMissing.length ? 'fail' : 'pass', sev: docMissing.length ? 'fixable' : 'ok', detail: docMissing.length ? 'Not attached: ' + docMissing.map(x => x[1]).join(', ') : `${req.length}/${req.length} required documents attached`, ask: docMissing.map(x => x[1]) });
    const expired = docs.filter(d => d.provided && d.expiry && d.expiry < TODAY());
    if (expired.length) add({ stage: 'Completeness', id: 'expiry', label: 'Documents in date', result: 'fail', sev: 'fixable', detail: expired.map(d => `${(req.find(r => r[0] === d.type) || [0, d.type])[1]} expired on ${d.expiry}`).join('; '), ask: expired.map(d => `A current copy of the ${(req.find(r => r[0] === d.type) || [0, d.type.replace(/_/g, ' ')])[1].toLowerCase()} (the one we received is dated/valid only until ${d.expiry})`) });
    else add({ stage: 'Completeness', id: 'expiry', label: 'Documents in date', detail: 'No expired documents' });


    // ---- 2b. Document AI: what the uploaded files actually are and say
    const DOC_NAMES = { incorporation_certificate: 'certificate of incorporation', gst_certificate: 'GST registration certificate', pan_card: 'PAN card', cancelled_cheque: 'cancelled cheque', registration_extract: 'commercial register extract', vat_certificate: 'VAT certificate', bank_letter: 'bank confirmation letter', utility_bill: 'utility / electricity bill', other: 'an unrelated document' };
    const readDocs = req.filter(([t]) => docs.find(d => d.type === t && d.provided) && ext[t]);
    for (const [t, label] of readDocs) {
      const e = ext[t];
      if (e.error && e.system) { add({ stage: 'Document AI', id: 'read_' + t, label: `Read ${label}`, result: 'warn', sev: 'info', detail: `Not machine-verified: ${e.error}. A reviewer should open this file.` }); continue; }
      if (e.error) { add({ stage: 'Document AI', id: 'read_' + t, label: `Read ${label}`, result: 'fail', sev: 'fixable', detail: `Could not read the file: ${e.error}`, ask: [`A clearer copy of the ${label.toLowerCase()} (the file we received could not be read)`] }); continue; }
      const found = ['legalName', 'gstin', 'pan', 'vatId', 'accountNumber', 'ifsc', 'iban', 'bic', 'accountHolder'].filter(k => e[k]).map(k => `${k}: ${e[k]}`).join(' · ');
      if (e.docType && e.docType !== t) add({ stage: 'Document AI', id: 'type_' + t, label: `Right document in "${label}" slot`, result: 'fail', sev: 'fixable', detail: `${e.engine || 'AI'} classified this file as ${DOC_NAMES[e.docType] || e.docType}, not a ${DOC_NAMES[t]}.`, ask: [`The correct ${DOC_NAMES[t]} (the file uploaded in its place looks like ${DOC_NAMES[e.docType] || 'a different document'})`] });
      else add({ stage: 'Document AI', id: 'read_' + t, label: `Read ${label}`, detail: `${e.engine || 'AI'} confirmed document type${e.confidence != null ? ` (confidence ${Math.round(e.confidence * 100)}%)` : ''}. Found ${found || 'no key fields'}` });
    }
    const unread = req.filter(([t]) => docs.find(d => d.type === t && d.provided) && !ext[t]);
    if (unread.length && Object.keys(ext).length) add({ stage: 'Document AI', id: 'unread', label: 'Documents machine-verified', result: 'warn', sev: 'info', detail: `No file to read for: ${unread.map(x => x[1]).join(', ')}. Marked attached but not verified.` });
    if (!Object.keys(ext).length) add({ stage: 'Document AI', id: 'none', label: 'Document reading', result: 'warn', sev: 'info', detail: 'No document files uploaded, so document contents were not verified.' });

    // ---- 3. Format validation
    const tax = String(s.taxId || '').toUpperCase().replace(/\s/g, '');
    if (c === 'IN') {
      if (tax) {
        const fmt = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(tax);
        if (!fmt) add({ stage: 'Format', id: 'gstin', label: 'GSTIN format', result: 'fail', sev: 'fixable', detail: `"${tax}" is not a valid 15-character GSTIN`, ask: ['A correct GSTIN (the one provided does not match the 15-character GSTIN format)'] });
        else if (gstinCheck(tax) !== tax[14]) add({ stage: 'Format', id: 'gstin', label: 'GSTIN checksum', result: 'fail', sev: 'fixable', detail: `Check digit should be ${gstinCheck(tax)}, got ${tax[14]}. Likely a typo.`, ask: ['Please re-check your GSTIN; the last character does not validate'] });
        else add({ stage: 'Format', id: 'gstin', label: 'GSTIN format + checksum', detail: `${tax} is structurally valid (mod-36 check digit OK)` });
      }
      const pan = String(s.pan || '').toUpperCase();
      if (pan) add(/^[A-Z]{5}\d{4}[A-Z]$/.test(pan) ? { stage: 'Format', id: 'pan', label: 'PAN format', detail: `${pan} is valid` } : { stage: 'Format', id: 'pan', label: 'PAN format', result: 'fail', sev: 'fixable', detail: `"${pan}" is not a valid PAN`, ask: ['A correct 10-character PAN'] });
      if (bank.bankCode) add(/^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(bank.bankCode).toUpperCase()) ? { stage: 'Format', id: 'ifsc', label: 'IFSC format', detail: `${bank.bankCode} is valid (bank ${bank.bankCode.slice(0, 4)})` } : { stage: 'Format', id: 'ifsc', label: 'IFSC format', result: 'fail', sev: 'fixable', detail: `"${bank.bankCode}" is not a valid IFSC (needs 4 letters + 0 + 6 characters)`, ask: [`Correct IFSC code (we received "${bank.bankCode}", which is not a valid format)`] });
      if (bank.account) add(/^\d{9,18}$/.test(bank.account) ? { stage: 'Format', id: 'acct', label: 'Account number format', detail: `${bank.account.length} digits` } : { stage: 'Format', id: 'acct', label: 'Account number format', result: 'fail', sev: 'fixable', detail: 'Indian account numbers are 9–18 digits', ask: ['Correct bank account number'] });
    } else if (c === 'DE') {
      if (tax) add(/^DE\d{9}$/.test(tax) ? { stage: 'Format', id: 'vat', label: 'German VAT ID format', detail: `${tax} matches DE + 9 digits` } : { stage: 'Format', id: 'vat', label: 'German VAT ID format', result: 'fail', sev: 'fixable', detail: `"${tax}" should be DE followed by 9 digits`, ask: ['A valid German VAT ID (DE + 9 digits)'] });
      if (bank.account) add(ibanValid(bank.account) ? { stage: 'Format', id: 'iban', label: 'IBAN mod-97 check', detail: `${bank.account} passes ISO 13616 checksum` } : { stage: 'Format', id: 'iban', label: 'IBAN mod-97 check', result: 'fail', sev: 'fixable', detail: 'IBAN checksum fails, likely a typo', ask: ['Please re-check the IBAN; it fails the checksum'] });
      if (bank.bankCode) add(/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(bank.bankCode.toUpperCase()) ? { stage: 'Format', id: 'bic', label: 'BIC format', detail: `${bank.bankCode} is valid` } : { stage: 'Format', id: 'bic', label: 'BIC format', result: 'fail', sev: 'fixable', detail: 'Invalid BIC', ask: ['Correct BIC/SWIFT code'] });
    }
    const email = String(s.contactEmail || '');
    if (email) add(/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email) ? { stage: 'Format', id: 'email', label: 'Email format', detail: email } : { stage: 'Format', id: 'email', label: 'Email format', result: 'fail', sev: 'fixable', detail: `"${email}" is not a valid email`, ask: ['A valid contact email'] });

    // ---- 4. Cross-field consistency
    if (c === 'IN' && /^\d{2}[A-Z]{5}\d{4}[A-Z]/.test(tax)) {
      const st = IN_STATES[tax.slice(0, 2)];
      if (s.state) add(st && st.toLowerCase() === String(s.state).toLowerCase() ? { stage: 'Cross-check', id: 'state', label: 'GSTIN state code ↔ address state', detail: `Code ${tax.slice(0, 2)} = ${st}, matches address` } : { stage: 'Cross-check', id: 'state', label: 'GSTIN state code ↔ address state', result: 'fail', sev: 'review', detail: `GSTIN is registered in ${st || 'unknown state ' + tax.slice(0, 2)}, but address says ${s.state}`, ask: [`GST registration for your ${s.state} place of business (the GSTIN provided is registered in ${st || 'another state'})`] });
      const pan = String(s.pan || '').toUpperCase();
      if (pan) add(tax.slice(2, 12) === pan ? { stage: 'Cross-check', id: 'panGst', label: 'PAN embedded in GSTIN ↔ PAN provided', detail: 'Same PAN on both' } : { stage: 'Cross-check', id: 'panGst', label: 'PAN embedded in GSTIN ↔ PAN provided', result: 'fail', sev: 'review', detail: `GSTIN contains PAN ${tax.slice(2, 12)}, but PAN given is ${pan}. Either a typo or the GSTIN belongs to a different legal entity.`, ask: ['Please confirm your PAN; it does not match the PAN inside your GSTIN'] });
      const expect = ENTITY_PAN[s.entityType];
      if (expect && pan.length === 10) add(pan[3] === expect ? { stage: 'Cross-check', id: 'panType', label: 'Entity type ↔ PAN holder type', detail: `PAN 4th char "${pan[3]}" fits ${s.entityType}` } : { stage: 'Cross-check', id: 'panType', label: 'Entity type ↔ PAN holder type', result: 'fail', sev: 'review', detail: `${s.entityType} should have PAN type "${expect}", got "${pan[3]}"` });
    }
    if (c === 'DE' && bank.account) {
      const ic = bank.account.replace(/\s/g, '').slice(0, 2).toUpperCase();
      add(ic === 'DE' ? { stage: 'Cross-check', id: 'bankCountry', label: 'Bank country ↔ vendor country', detail: 'German IBAN for German vendor' } : { stage: 'Cross-check', id: 'bankCountry', label: 'Bank country ↔ vendor country', result: 'fail', sev: 'review', detail: `IBAN is from ${ic}, vendor is in DE. Cross-border accounts need treasury sign-off.` });
    }
    if (s.legalName && bank.holderName) {
      const sim = nameSim(s.legalName, bank.holderName);
      const pct = Math.round(sim * 100);
      if (sim >= 0.8) add({ stage: 'Cross-check', id: 'holder', label: 'Bank holder name ↔ legal name', detail: `${pct}% match after normalising suffixes ("${bank.holderName}" ≈ "${s.legalName}")` });
      else {
        const personal = !hasLegalSuffix(bank.holderName) && hasLegalSuffix(s.legalName);
        add({ stage: 'Cross-check', id: 'holder', label: 'Bank holder name ↔ legal name', result: 'fail', sev: 'review', detail: `Only ${pct}% match: account held by "${bank.holderName}", vendor is "${s.legalName}".` + (personal ? ' Account appears to be a personal account, not the business.' : ''), ask: [personal ? `A bank account in the name of ${s.legalName}. Payments can't go to a personal account. If the business has none yet, send a bank letter linking this account to the entity.` : `A bank letter confirming the account holder; the name on the account ("${bank.holderName}") does not match your legal name`] });
      }
    }

    // Document contents vs form (only for documents the AI read as the right type)
    const ok = (t) => ext[t] && !ext[t].error && (!ext[t].docType || ext[t].docType === t) ? ext[t] : null;
    const digits = (v) => String(v || '').replace(/\D/g, '');
    const up = (v) => String(v || '').toUpperCase().replace(/\s/g, '');
    const docXC = [];
    for (const t of ['incorporation_certificate', 'gst_certificate', 'pan_card', 'registration_extract', 'vat_certificate']) {
      const e = ok(t); if (e && e.legalName && s.legalName) { const sim = nameSim(e.legalName, s.legalName); docXC.push(sim >= 0.8 ? null : { what: `Name on ${DOC_NAMES[t]}`, doc: e.legalName, form: s.legalName, ask: `Please confirm your legal name: your ${DOC_NAMES[t]} says "${e.legalName}"` }); }
    }
    const g = ok('gst_certificate'); if (g && g.gstin && tax && up(g.gstin) !== tax) docXC.push({ what: 'GSTIN on certificate', doc: up(g.gstin), form: tax, ask: `Please confirm your GSTIN: the certificate shows ${up(g.gstin)}, the form says ${tax}` });
    const pc = ok('pan_card'); if (pc && pc.pan && s.pan && up(pc.pan) !== up(s.pan)) docXC.push({ what: 'PAN on PAN card', doc: up(pc.pan), form: up(s.pan), ask: `Please confirm your PAN: the PAN card shows ${up(pc.pan)}, the form says ${up(s.pan)}` });
    const vc = ok('vat_certificate'); if (vc && vc.vatId && tax && up(vc.vatId) !== tax) docXC.push({ what: 'VAT ID on certificate', doc: up(vc.vatId), form: tax, ask: `Please confirm your VAT ID: the certificate shows ${up(vc.vatId)}` });
    const ch = ok('cancelled_cheque') || ok('bank_letter');
    if (ch) {
      const docAcct = ch.accountNumber ? digits(ch.accountNumber) : ch.iban ? up(ch.iban) : '';
      const formAcct = c === 'DE' ? up(bank.account) : digits(bank.account);
      if (docAcct && formAcct && docAcct !== formAcct) docXC.push({ what: 'Account number on cheque / bank letter', doc: docAcct, form: formAcct, ask: `Please confirm your bank account: the cheque/bank letter shows ${docAcct}, the form says ${formAcct}` });
      const code = up(ch.ifsc || ch.bic); if (code && bank.bankCode && code !== up(bank.bankCode) && /^[A-Z]{4}0[A-Z0-9]{6}$|^[A-Z]{6}/.test(up(bank.bankCode))) docXC.push({ what: 'IFSC / BIC on cheque', doc: code, form: up(bank.bankCode), ask: `Please confirm your bank code: the cheque shows ${code}` });
      if (ch.accountHolder && bank.holderName && nameSim(ch.accountHolder, bank.holderName) < 0.8) docXC.push({ what: 'Account holder on cheque', doc: ch.accountHolder, form: bank.holderName, ask: `Please confirm the account holder: the cheque is in the name of "${ch.accountHolder}"` });
    }
    const real = docXC.filter(Boolean);
    if (Object.keys(ext).length) {
      if (real.length) real.forEach((x, i) => add({ stage: 'Cross-check', id: 'docxc' + i, label: `${x.what} ↔ form`, result: 'fail', sev: 'review', detail: `Document says "${x.doc}", form says "${x.form}".`, ask: [x.ask] }));
      else add({ stage: 'Cross-check', id: 'docxc', label: 'Document contents ↔ form', detail: 'Names, tax IDs and bank details read from the documents match the form' });
    }
    const dom = email.split('@')[1] || '';
    if (dom && FREE_MAIL.includes(dom.toLowerCase()) && hasLegalSuffix(s.legalName || '')) add({ stage: 'Cross-check', id: 'domain', label: 'Business email domain', result: 'warn', sev: 'info', detail: `Registered company using a free mailbox (${dom}). Not blocking, noted for reviewer.` });
    else if (dom) add({ stage: 'Cross-check', id: 'domain', label: 'Business email domain', detail: `Company domain ${dom}` });

    // ---- 5. Risk: duplicates against vendor master
    const acct = String(bank.account || '').replace(/\s/g, '');
    const hitAcct = VENDOR_MASTER.find(v => v.account === acct);
    const hitTax = VENDOR_MASTER.find(v => v.taxId === tax);
    if (hitAcct && nameSim(hitAcct.name, s.legalName) < 0.8) add({ stage: 'Risk', id: 'dupBank', label: 'Bank account not used by another vendor', result: 'fail', sev: 'block', detail: `Account ${acct} already belongs to ${hitAcct.id} "${hitAcct.name}". A new entity reusing an existing vendor's account is a classic payment-diversion pattern.` });
    else if (hitAcct || hitTax) add({ stage: 'Risk', id: 'dup', label: 'Not already onboarded', result: 'fail', sev: 'block', detail: `Matches existing vendor ${(hitAcct || hitTax).id} "${(hitAcct || hitTax).name}". Duplicate record, use the existing vendor ID.` });
    else add({ stage: 'Risk', id: 'dup', label: 'Duplicate check vs vendor master', detail: `No match on tax ID or bank account across ${VENDOR_MASTER.length} existing vendors` });
    if (hitTax && hitAcct !== hitTax && hitAcct) { /* covered above */ }

    return decide(s, out);
  }

  function decide(s, checks) {
    const by = (sev) => checks.filter(x => x.sev === sev);
    const block = by('block'), review = by('review'), fix = by('fixable'), info = by('info');
    let status, sub, reason;
    if (block.length) { status = 'REJECTED'; sub = 'Escalated to compliance'; reason = block.map(x => x.detail).join(' '); }
    else if (fix.length || review.length) {
      status = 'PENDING';
      sub = review.length && fix.length ? 'Awaiting vendor + internal review' : review.length ? 'Needs internal review' : 'Awaiting vendor';
      reason = `${fix.length} fixable issue(s), ${review.length} inconsistency(ies) needing a reviewer.`;
    } else { status = 'APPROVED'; sub = info.length ? 'Approved with notes' : 'Ready to create vendor record'; reason = `All ${checks.length} checks passed.` + (info.length ? ' Notes: ' + info.map(x => x.detail).join(' ') : ''); }

    const asks = [...fix, ...review].flatMap(x => x.ask || []);
    const name = s.contactName || 'there';
    let email;
    if (status === 'APPROVED') email = { subject: `Vendor onboarding complete: ${s.legalName}`, body: `Hi ${name},\n\nThanks for your submission. ${s.legalName} has been verified and approved as a vendor. You'll receive your vendor ID and invoicing instructions separately.\n\nRegards,\nProcurement Team` };
    else if (status === 'PENDING') email = asks.length ? { subject: `Action needed: vendor onboarding for ${s.legalName}`, body: `Hi ${name},\n\nThanks for submitting your onboarding details. Before we can approve ${s.legalName}, we need the following:\n\n${asks.map((a, i) => `${i + 1}. ${a}`).join('\n')}\n\nPlease reply to this email with the above. Everything else in your submission has been verified, so you don't need to resend it.\n\nRegards,\nProcurement Team` } : null;
    else email = { subject: `Vendor onboarding for ${s.legalName}`, body: `Hi ${name},\n\nThank you for your interest in working with us. We are unable to proceed with this onboarding request at this time. Our team will contact you if anything further is required.\n\nRegards,\nProcurement Team` };

    const internal = status === 'REJECTED'
      ? `COMPLIANCE ESCALATION: ${reason} Do not share the reason with the vendor (avoid tipping off). Verify by calling the existing vendor on their number on file, not the number in this submission.`
      : review.length ? `Reviewer to check: ${review.map(x => x.label + ': ' + x.detail).join(' | ')}` : status === 'APPROVED' ? 'Create vendor master record. No manual action needed.' : 'No internal action. Waiting on vendor reply.';
    return { status, sub, reason, checks, email, internal, counts: { block: block.length, review: review.length, fixable: fix.length, info: info.length } };
  }

  return { run, VENDOR_MASTER, IN_STATES, REQUIRED_DOCS };
})();
if (typeof module !== 'undefined') module.exports = ENGINE;
