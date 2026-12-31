/**
 * NORIX Medical Technologies — Zero-Cost Form Backend (Google Apps Script)
 *
 * SETUP INSTRUCTIONS (5 Minutes, ₹0 Forever):
 * 1. Create a new Google Sheet named "NORIX Website Enquiries".
 * 2. Open Extensions -> Apps Script.
 * 3. Paste this entire file into Code.gs and click Save.
 * 4. Click Deploy -> New deployment -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 5. Copy the generated Web App URL (ends in /exec).
 * 6. Paste it into site-config.json -> "formEndpoint" and run `npm run build`.
 *
 * ROUTING:
 * - Distributor, Dealer, Hospital, Institutional enquiries -> DIRECTOR@NORIX.CO.IN
 * - General customer & individual product enquiries       -> norixdevices@gmail.com
 */

const B2B_EMAIL = 'DIRECTOR@NORIX.CO.IN';
const GENERAL_EMAIL = 'norixdevices@gmail.com';

function resolveRecipient(inquiryType) {
  const normalized = String(inquiryType || '').toLowerCase();
  const isB2B = ['distributor', 'dealer', 'hospital', 'institutional', 'bulk'].some(
    (keyword) => normalized.indexOf(keyword) !== -1
  );
  return isB2B ? B2B_EMAIL : GENERAL_EMAIL;
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents || '{}');

    // Basic server-side validation
    if (!data.name || !data.email || !data.message) {
      return jsonResponse({ ok: false, error: 'Missing required fields.' });
    }

    const recipient = resolveRecipient(data.inquiryType);
    const sheetName = recipient === B2B_EMAIL ? 'B2B_Institutional_Leads' : 'Customer_Enquiries';
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      sheet.appendRow([
        'Timestamp', 'Inquiry Type', 'Routed Email', 'Name', 'Organization',
        'City / State', 'Email', 'Phone', 'Product / Interest', 'Message', 'Source Page'
      ]);
      sheet.setFrozenRows(1);
    }

    sheet.appendRow([
      new Date(),
      data.inquiryType || '',
      recipient,
      data.name || '',
      data.company || '',
      data.city || '',
      data.email || '',
      data.phone || '',
      data.product || '',
      data.message || '',
      data.pageUrl || ''
    ]);

    const subject = '[NORIX Website] ' + (data.inquiryType || 'New') + ' Enquiry — ' + data.name;
    const body = [
      'New enquiry received via norix.co.in',
      '----------------------------------------',
      'Enquiry Type: ' + (data.inquiryType || 'General'),
      'Routed To: ' + recipient,
      'Name: ' + (data.name || ''),
      'Organization: ' + (data.company || 'N/A'),
      'City / State: ' + (data.city || 'N/A'),
      'Email: ' + (data.email || ''),
      'Phone: ' + (data.phone || 'N/A'),
      'Product / Interest: ' + (data.product || 'General'),
      '',
      'Message:',
      data.message || '',
      '',
      'Source Page: ' + (data.pageUrl || '')
    ].join('\n');

    MailApp.sendEmail({
      to: recipient,
      replyTo: data.email,
      subject: subject,
      body: body
    });

    return jsonResponse({ ok: true, routedTo: recipient });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
