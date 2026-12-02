// Each document carries `sample`: the fields printed on a generated test document image.
// The AI reads those images back; the engine never sees `sample` directly.
const PRESETS = [
  { key: 'happy', tag: 'Happy path', title: 'Clean Indian supplier', why: 'Everything is complete and consistent, and the uploaded documents agree with the form. The bank name says "Pvt. Ltd." vs "Private Limited", which must count as the same name.',
    data: { legalName: 'Shree Balaji Industrial Supplies Private Limited', entityType: 'Private Limited', country: 'IN', state: 'Haryana', address: 'Plot 14, Sector 37, Gurugram 122001', contactName: 'Anil Mehta', contactEmail: 'accounts@shreebalajisupplies.in', taxId: '06AAKCS4821M1Z0', pan: 'AAKCS4821M',
      bank: { holderName: 'Shree Balaji Industrial Supplies Pvt. Ltd.', account: '39876543210', bankCode: 'SBIN0001234' },
      documents: [
        { type: 'incorporation_certificate', provided: true, sample: { name: 'SHREE BALAJI INDUSTRIAL SUPPLIES PRIVATE LIMITED', cin: 'U51909HR2019PTC081234', pan: 'AAKCS4821M', date: '14 March 2019', place: 'Delhi' } },
        { type: 'gst_certificate', provided: true, sample: { gstin: '06AAKCS4821M1Z0', name: 'SHREE BALAJI INDUSTRIAL SUPPLIES PRIVATE LIMITED', constitution: 'Private Limited Company', address: 'Plot 14, Sector 37, Gurugram, Haryana 122001', date: '01/07/2019' } },
        { type: 'pan_card', provided: true, sample: { pan: 'AAKCS4821M', name: 'SHREE BALAJI INDUSTRIAL SUPPLIES PRIVATE LIMITED', date: '14/03/2019' } },
        { type: 'cancelled_cheque', provided: true, sample: { bank: 'State Bank of India', branch: 'Sector 37, Gurugram', ifsc: 'SBIN0001234', account: '39876543210', holder: 'SHREE BALAJI INDUSTRIAL SUPPLIES PVT. LTD.' } }] } },
  { key: 'de', tag: 'Happy path', title: 'German supplier (different rule pack)', why: 'Same process, country-specific rules: German VAT ID format, IBAN mod-97 checksum, BIC, Handelsregister extract.',
    data: { legalName: 'Rheinwerk Sensorik GmbH', entityType: 'GmbH', country: 'DE', state: 'Nordrhein-Westfalen', address: 'Industriestraße 8, 50667 Köln', contactName: 'Julia Becker', contactEmail: 'j.becker@rheinwerk-sensorik.de', taxId: 'DE811569869',
      bank: { holderName: 'Rheinwerk Sensorik GmbH', account: 'DE89370400440532013000', bankCode: 'COBADEFFXXX' },
      documents: [
        { type: 'registration_extract', provided: true, sample: { name: 'Rheinwerk Sensorik GmbH', hrb: 'HRB 104512', court: 'Amtsgericht Köln', address: 'Industriestraße 8, 50667 Köln', date: '02.09.2026' } },
        { type: 'vat_certificate', provided: true, sample: { name: 'Rheinwerk Sensorik GmbH', vat: 'DE811569869', date: '15.01.2021' } },
        { type: 'bank_letter', provided: true, expiry: '2027-06-30', sample: { bank: 'Commerzbank AG', holder: 'Rheinwerk Sensorik GmbH', iban: 'DE89 3704 0044 0532 0130 00', bic: 'COBADEFFXXX', date: '30.11.2026' } }] } },
  { key: 'incomplete', tag: 'Edge case 1', title: 'Incomplete + typo + expired doc', why: 'The everyday mess: two documents missing, an IFSC with a dropped character, and an expired bank proof. Should go PENDING with one email that asks only for what is wrong.',
    data: { legalName: 'Meridian Office Solutions Private Limited', entityType: 'Private Limited', country: 'IN', state: 'Rajasthan', address: '22 MI Road, Jaipur 302001', contactName: 'Pooja Sharma', contactEmail: 'pooja@meridianoffice.co.in', taxId: '08AAHCM6621K1Z7', pan: 'AAHCM6621K',
      bank: { holderName: 'Meridian Office Solutions Pvt Ltd', account: '00451000234567', bankCode: 'ICIC000456' },
      documents: [
        { type: 'incorporation_certificate', provided: true, sample: { name: 'MERIDIAN OFFICE SOLUTIONS PRIVATE LIMITED', cin: 'U74999RJ2020PTC071122', pan: 'AAHCM6621K', date: '03 August 2020', place: 'Jaipur' } },
        { type: 'gst_certificate', provided: false },
        { type: 'pan_card', provided: false },
        { type: 'cancelled_cheque', provided: true, expiry: '2026-09-30', sample: { bank: 'ICICI Bank', branch: 'MI Road, Jaipur', ifsc: 'ICIC0000456', account: '00451000234567', holder: 'MERIDIAN OFFICE SOLUTIONS PVT LTD' } }] } },
  { key: 'subtle', tag: 'Edge case 2', title: 'Looks fine, but fields disagree', why: 'Every field is filled and every format is valid, including the GSTIN checksum. Only cross-referencing shows the GSTIN is from Maharashtra while the address is Karnataka, and the PAN typed in the form differs from the PAN the AI reads off the PAN card.',
    data: { legalName: 'Ravindra Precision Tools Private Limited', entityType: 'Private Limited', country: 'IN', state: 'Karnataka', address: '45 Peenya Industrial Area, Bengaluru 560058', contactName: 'Suresh Rao', contactEmail: 'suresh@ravindraprecision.com', taxId: '27AAKCR5530H1Z8', pan: 'AAKCR5503H',
      bank: { holderName: 'Ravindra Precision Tools Pvt Ltd', account: '1234500098765', bankCode: 'KKBK0008040' },
      documents: [
        { type: 'incorporation_certificate', provided: true, sample: { name: 'RAVINDRA PRECISION TOOLS PRIVATE LIMITED', cin: 'U29220MH2016PTC284411', pan: 'AAKCR5530H', date: '21 June 2016', place: 'Mumbai' } },
        { type: 'gst_certificate', provided: true, sample: { gstin: '27AAKCR5530H1Z8', name: 'RAVINDRA PRECISION TOOLS PRIVATE LIMITED', constitution: 'Private Limited Company', address: 'Gat No. 112, Chakan MIDC, Pune, Maharashtra 410501', date: '01/07/2017' } },
        { type: 'pan_card', provided: true, sample: { pan: 'AAKCR5530H', name: 'RAVINDRA PRECISION TOOLS PRIVATE LIMITED', date: '21/06/2016' } },
        { type: 'cancelled_cheque', provided: true, sample: { bank: 'Kotak Mahindra Bank', branch: 'Peenya, Bengaluru', ifsc: 'KKBK0008040', account: '1234500098765', holder: 'RAVINDRA PRECISION TOOLS PVT LTD' } }] } },
  { key: 'personal', tag: 'Edge case 3', title: 'Bank account in a person’s name', why: 'An LLP gives a partner’s personal account, and the cheque confirms it. Common with small vendors and not automatically fraud, but payment can’t go there without proof. Goes to review, vendor asked for a business account.',
    data: { legalName: 'Kumar Logistics LLP', entityType: 'LLP', country: 'IN', state: 'Tamil Nadu', address: '7 GST Road, Guindy, Chennai 600032', contactName: 'Rakesh Kumar', contactEmail: 'kumarlogistics.chn@gmail.com', taxId: '33AAQFK2290L1ZY', pan: 'AAQFK2290L',
      bank: { holderName: 'Rakesh Kumar', account: '20145678901', bankCode: 'IOBA0000123' },
      documents: [
        { type: 'incorporation_certificate', provided: true, sample: { name: 'KUMAR LOGISTICS LLP', cin: 'AAB-4521', pan: 'AAQFK2290L', date: '09 January 2021', place: 'Chennai', llp: true } },
        { type: 'gst_certificate', provided: true, sample: { gstin: '33AAQFK2290L1ZY', name: 'KUMAR LOGISTICS LLP', constitution: 'Limited Liability Partnership', address: '7 GST Road, Guindy, Chennai, Tamil Nadu 600032', date: '15/02/2021' } },
        { type: 'pan_card', provided: true, sample: { pan: 'AAQFK2290L', name: 'KUMAR LOGISTICS LLP', date: '09/01/2021' } },
        { type: 'cancelled_cheque', provided: true, sample: { bank: 'Indian Overseas Bank', branch: 'Guindy, Chennai', ifsc: 'IOBA0000123', account: '20145678901', holder: 'RAKESH KUMAR' } }] } },
  { key: 'fraud', tag: 'Edge case 4', title: 'New vendor reuses an existing vendor’s bank account', why: 'Clean submission with matching documents, but the bank account already belongs to approved vendor V-1042 under a different name. Payment-diversion pattern: REJECTED and escalated. The vendor email deliberately gives no reason, to avoid tipping off.',
    data: { legalName: 'Kaveri Pack Solutions Private Limited', entityType: 'Private Limited', country: 'IN', state: 'Karnataka', address: '3rd Floor, 12 Residency Road, Bengaluru 560025', contactName: 'Vikram N', contactEmail: 'vikram@kaveripacksolutions.in', taxId: '29AAPCK4410B1ZP', pan: 'AAPCK4410B',
      bank: { holderName: 'Kaveri Pack Solutions Pvt Ltd', account: '50200012345678', bankCode: 'HDFC0001234' },
      documents: [
        { type: 'incorporation_certificate', provided: true, sample: { name: 'KAVERI PACK SOLUTIONS PRIVATE LIMITED', cin: 'U25209KA2026PTC190045', pan: 'AAPCK4410B', date: '02 October 2026', place: 'Bengaluru' } },
        { type: 'gst_certificate', provided: true, sample: { gstin: '29AAPCK4410B1ZP', name: 'KAVERI PACK SOLUTIONS PRIVATE LIMITED', constitution: 'Private Limited Company', address: '3rd Floor, 12 Residency Road, Bengaluru, Karnataka 560025', date: '20/10/2026' } },
        { type: 'pan_card', provided: true, sample: { pan: 'AAPCK4410B', name: 'KAVERI PACK SOLUTIONS PRIVATE LIMITED', date: '02/10/2026' } },
        { type: 'cancelled_cheque', provided: true, sample: { bank: 'HDFC Bank', branch: 'Residency Road, Bengaluru', ifsc: 'HDFC0001234', account: '50200012345678', holder: 'KAVERI PACK SOLUTIONS PVT LTD' } }] } },
  { key: 'docs', tag: 'Edge case 5', title: 'Uploaded documents contradict the form', why: 'The form itself is perfect, so a form-only check would approve it. But the AI reads the uploads: the "PAN card" is actually an electricity bill, and the cancelled cheque is for a different account held by a different business. PENDING: wrong document requested, bank details sent to review.',
    data: { legalName: 'Sapphire Textiles Private Limited', entityType: 'Private Limited', country: 'IN', state: 'Gujarat', address: '18 Ring Road, Surat 395002', contactName: 'Hetal Patel', contactEmail: 'hetal@sapphiretextiles.in', taxId: '24AAJCS7788N1ZD', pan: 'AAJCS7788N',
      bank: { holderName: 'Sapphire Textiles Pvt Ltd', account: '917020034561234', bankCode: 'UTIB0000789' },
      documents: [
        { type: 'incorporation_certificate', provided: true, sample: { name: 'SAPPHIRE TEXTILES PRIVATE LIMITED', cin: 'U17299GJ2018PTC104455', pan: 'AAJCS7788N', date: '11 May 2018', place: 'Ahmedabad' } },
        { type: 'gst_certificate', provided: true, sample: { gstin: '24AAJCS7788N1ZD', name: 'SAPPHIRE TEXTILES PRIVATE LIMITED', constitution: 'Private Limited Company', address: '18 Ring Road, Surat, Gujarat 395002', date: '01/07/2018' } },
        { type: 'pan_card', provided: true, render: 'utility_bill', sample: { name: 'SAPPHIRE TEXTILES PVT LTD', consumer: '40213377891', address: '18 Ring Road, Surat 395002', amount: '18,420.00', date: '05/11/2026' } },
        { type: 'cancelled_cheque', provided: true, sample: { bank: 'Axis Bank', branch: 'Ring Road, Surat', ifsc: 'UTIB0000789', account: '917020034569999', holder: 'SAPPHIRE TEXTILE TRADERS' } }] } }
];
if (typeof module !== 'undefined') module.exports = PRESETS;
