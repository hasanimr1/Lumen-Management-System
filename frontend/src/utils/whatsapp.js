/**
 * WhatsApp deep-link utilities for Lumen Scholars Academy (Pakistan +92 format).
 * Generates https://wa.me/92... URLs for parent communication.
 */

/**
 * Normalize Pakistani phone numbers (e.g., "0300-5142289", "+92 300 5142289", "03005142289")
 * into international digits starting with "92" without "+".
 * @param {string} rawPhone
 * @returns {string}
 */
export function formatPakistanPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('92')) return digits;
  if (digits.startsWith('0')) return `92${digits.slice(1)}`;
  return `92${digits}`;
}

/**
 * Build a full https://wa.me/92... link with URL-encoded pre-filled text.
 * @param {string} phone
 * @param {string} message
 * @returns {string}
 */
export function buildWhatsAppUrl(phone, message) {
  const formatted = formatPakistanPhone(phone);
  if (!formatted) return '#';
  const encoded = encodeURIComponent(message || '');
  return `https://wa.me/${formatted}?text=${encoded}`;
}

/**
 * Absent alert message for parents.
 */
export function buildAbsentWhatsAppUrl({ studentName, parentWhatsapp, batchName, date }) {
  const message = `Assalam-o-Alaikum, this is Lumen Scholars Academy (Lalkurti, Rawalpindi). Please note that ${studentName} was marked Absent in ${batchName || 'evening class'} on ${date}. Kindly let us know if everything is alright. JazakAllah.`;
  return buildWhatsAppUrl(parentWhatsapp, message);
}

/**
 * Monthly fee reminder message for parents.
 */
export function buildFeeReminderWhatsAppUrl({
  studentName,
  parentWhatsapp,
  month,
  netPayable,
}) {
  const formattedFee = Number(netPayable || 0).toLocaleString('en-PK');
  const message = `Assalam-o-Alaikum, gentle reminder from Lumen Scholars Academy (Lalkurti, Rawalpindi): the tuition fee for ${studentName} for ${month} (PKR ${formattedFee}) is currently pending. Kindly clear it at the academy desk during evening hours (4:00 PM – 8:00 PM). Thank you.`;
  return buildWhatsAppUrl(parentWhatsapp, message);
}

/**
 * 3-Day Free Demo follow-up message for prospective parents.
 */
export function buildDemoFollowUpWhatsAppUrl({
  studentName,
  parentWhatsapp,
  classGrade,
  demoStartDate,
}) {
  const message = `Assalam-o-Alaikum from Lumen Scholars Academy (Lalkurti, Rawalpindi)! We hope ${studentName} (${classGrade}) enjoyed the 3-day free evening demo classes starting ${demoStartDate}. Let us know if you would like to confirm regular seat enrollment. Learn with Confidence!`;
  return buildWhatsAppUrl(parentWhatsapp, message);
}

/**
 * Weekly test report card summary message for parents.
 */
export function buildReportCardWhatsAppUrl({
  studentName,
  parentWhatsapp,
  testTitle,
  subject,
  date,
  obtainedMarks,
  totalMarks,
  percentage,
  grade,
  attendancePercent,
  remarks,
}) {
  const message = [
    `Lumen Scholars Academy — Weekly Report Card`,
    `Student: ${studentName}`,
    `Test: ${testTitle} (${subject}, ${date})`,
    `Score: ${obtainedMarks ?? 0} / ${totalMarks} (${percentage}% · Grade ${grade})`,
    `Monthly Attendance: ${attendancePercent}%`,
    remarks ? `Teacher Remarks: ${remarks}` : null,
    `Principal Huma Sultan · Lalkurti, Rawalpindi`,
  ]
    .filter(Boolean)
    .join('\n');

  return buildWhatsAppUrl(parentWhatsapp, message);
}
