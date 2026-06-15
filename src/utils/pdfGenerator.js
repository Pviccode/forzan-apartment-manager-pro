import { getOutstandingBalance, getPaymentStatus } from "./bookingHelpers";
import {
  getBookingsByYear, 
  getBookingNightsInMonth,
  getCollectedForMonth, getExpectedForMonth,
  getCollectedForYear, getExpectedForYear,
} from "../services/analyticsService";
import { formatDate } from "./dates";

const COLORS = {
  primary: [40, 85, 140],
  gold: [221, 187, 138],
  ink: [26, 43, 60],
  muted: [92, 122, 150],
  faint: [138, 170, 191],
  success: [22, 163, 74],
  danger: [220, 38, 38],
  border: [194, 212, 227],
  bg: [238, 243, 248],
};

const formatCurrency = (amount) => {
  return `NGN ${Number(amount || 0).toLocaleString('en-NG')}`;
};

// This function draws the top banner in the PDF
const drawHeader = (doc, title, subtitle) => {
  const pageW = doc.internal.pageSize.getWidth();
  doc.setFillColor(...COLORS.primary);
  doc.rect(0, 0, pageW, 28, 'F');
  doc.setFillColor(...COLORS.gold);
  doc.rect(0, 28, pageW, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  doc.text('FORZAN', 14, 18);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.gold);
  doc.text(title, 14, 24);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.text(subtitle, pageW - 14, 18, { align: 'right' });
  doc.text(`Generated ${new Date().toLocaleDateString('en-NG')}`, pageW - 14, 24, { align: 'right' });
}

// This function adds footer to every page
const drawFooter = (doc) => {
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  doc.setFillColor(...COLORS.bg);
  doc.rect(0, pageH - 12, pageW, 12, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.text('Built by Njoku Nnabugwu Victory — Forzan Apartment Manager', 14, pageH - 4)
  doc.text(`Page ${doc.internal.getCurrentPageInfo().pageNumber}`, pageW - 14, pageH - 4, { align: 'right' });
};

// This function builds the KPI cards
const drawKpiBox = (doc, x, y, w, label, value, valueColor = COLORS.primary) => {
  doc.setFillColor(...COLORS.bg);
  doc.roundedRect(x, y, w, 20, 2, 2, 'F');

  // Label
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  doc.setTextColor(...COLORS.muted);
  doc.text(label.toUpperCase(), x + 4, y + 6);

  // Value
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...valueColor);
  doc.text(value, x + 4, y + 15);
};

export const generateMonthlyReport = (year, month, bookings) => {
  const { jsPDF } = window.jspdf;  // Get the jsPDF library. Without this line, jsPDF cannot work
  if (!jsPDF) throw new Error('jsPDF not loaded. Check your index.html script tags.')

  const doc = new jsPDF({  // Create the PDF
    orientation: 'portrait', 
    unit: 'mm', 
    format: 'a4' 
  })
  const pageW = doc.internal.pageSize.getWidth()
  const monthName = new Date(year, month).toLocaleDateString('en-NG', { month: 'long', year: 'numeric' });

  drawHeader(doc, 'MONTHLY REPORT', monthName);
  let y = 38;

  const monthBookings = bookings.filter(b => getBookingNightsInMonth(b, year, month) > 0);
  const collected = getCollectedForMonth(bookings, year, month);
  const expected = getExpectedForMonth(bookings, year, month);
  const outstanding = expected - collected;
  const boxW = (pageW - 28 - 8) / 3;

  // Creates 3 KPI cards
  drawKpiBox(doc, 14, y, boxW, 'Bookings', `${monthBookings.length}`, COLORS.ink);
  drawKpiBox(doc, 14 + boxW + 4, y, boxW, 'Collected', formatCurrency(collected), COLORS.primary);
  drawKpiBox(doc, 14 + (boxW+4)*2, y, boxW, 'Outstanding', formatCurrency(outstanding), outstanding > 0 ? COLORS.danger : COLORS.success);
  y += 26;

  if (monthBookings.length === 0) {
    doc.setFont('helvetica', 'italic'); 
    doc.setFontSize(10); 
    doc.setTextColor(...COLORS.muted);
    doc.text('No bookings recorded for this month.', 14, y);
    drawFooter(doc);
    doc.save(`Forzan-Monthly-${monthName.replace(' ', '-')}.pdf`);
    return;
  }

  doc.setFont('helvetica', 'bold'); 
  doc.setFontSize(9); 
  doc.setTextColor(...COLORS.ink);
  doc.text('BOOKINGS', 14, y); 
  y += 5;

  const cols = {
    guest: { x: 14, label: 'Guest' },
    type: { x: 58, label: 'Booking Type' },
    checkIn: { x: 86, label: 'Check-in' },
    checkOut: { x: 110, label: 'Check-out' },
    nights: { x: 134, label: 'Nights' },
    total: { x: 148, label: 'Total' },
    status: { x: 174, label: 'Payment Status' },
  };

  doc.setFillColor(...COLORS.primary);
  doc.rect(14, y, pageW - 28, 7, 'F');
  doc.setFont('helvetica', 'bold'); 
  doc.setFontSize(7); 
  doc.setTextColor(255, 255, 255);
  Object.values(cols).forEach(col => doc.text(col.label, col.x + 1, y + 4.5));
  y += 7;

  // Sorted by oldest to newest
  monthBookings.sort((a, b) => new Date(a.checkIn) - new Date(b.checkIn)).forEach((booking, i) => {
    if (y > 265) { 
      drawFooter(doc); 
      doc.addPage(); 
      y = 20;
    }
    doc.setFillColor(...(i % 2 === 0 ? COLORS.bg : [255, 255, 255]));
    doc.rect(14, y, pageW - 28, 6.5, 'F');
    const balance = getOutstandingBalance(booking);
    const status = getPaymentStatus(booking);
    doc.setFont('helvetica', 'normal'); 
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.ink);
    doc.text(booking.guestName.slice(0, 20), cols.guest.x + 1, y + 4);
    doc.text(booking.typeKey.replace(/-/g, ' ').slice(0, 18), cols.type.x + 1,  y + 4);
    doc.text(formatDate(booking.checkIn), cols.checkIn.x + 1, y + 4);
    doc.text(formatDate(booking.checkOut), cols.checkOut.x + 1, y + 4);
    doc.text(String(booking.nights), cols.nights.x + 1, y + 4);
    doc.text(formatCurrency(booking.totalAmount), cols.total.x + 1, y + 4);
    doc.setTextColor(...(status === 'paid' ? COLORS.success : COLORS.danger));
    doc.text(status === 'paid' ? 'Paid' : `Bal: ${formatCurrency(balance)}`, cols.status.x + 1, y + 4);
    y += 6.5;
  });

  doc.setDrawColor(...COLORS.border); 
  doc.line(14, y, pageW - 14, y); 
  y += 4;
  doc.setFont('helvetica', 'bold'); 
  doc.setFontSize(8); 
  doc.setTextColor(...COLORS.ink);
  doc.text(`Total: ${monthBookings.length} bookings`, 14, y + 4);
  doc.setTextColor(...COLORS.primary);
  doc.text(formatCurrency(collected), cols.total.x + 1, y + 4);

  drawFooter(doc);
  doc.save(`Forzan-Monthly-${monthName.replace(' ', '-')}.pdf`);  // Triggers browser download
};

export const generateAnnualReport = (year, bookings) => {
  const { jsPDF } = window.jspdf;
  if (!jsPDF) throw new Error('jsPDF not loaded.');

  const doc   = new jsPDF({ 
    orientation: 'portrait', 
    unit: 'mm', 
    format: 'a4' 
  });
  const pageW = doc.internal.pageSize.getWidth();

  drawHeader(doc, 'ANNUAL REPORT', String(year));
  let y = 38;

  const yearBookings = getBookingsByYear(bookings, year);
  const totalCollected = getCollectedForYear(bookings, year);
  const totalExpected = getExpectedForYear(bookings, year);
  const totalOutstanding = totalExpected - totalCollected;
  const avgNights = yearBookings.length > 0
    ? yearBookings.reduce(
        (sum, b) => sum + (b.nights || 0), 0) / yearBookings.length
    : 0;
  
  const boxW = (pageW - 28 - 12) / 4;
  drawKpiBox(doc, 14, y, boxW, 'Total Bookings', String(yearBookings.length), COLORS.ink);
  drawKpiBox(doc, 14 + (boxW+4), y, boxW, 'Collected', formatCurrency(totalCollected), COLORS.primary);
  drawKpiBox(doc, 14 + (boxW+4)*2, y, boxW, 'Outstanding', formatCurrency(totalOutstanding), totalOutstanding > 0 ? COLORS.danger : COLORS.success);
  drawKpiBox(doc, 14 + (boxW+4)*3, y, boxW, 'Avg Stay', `${Math.round(avgNights)} nights`, COLORS.muted);
  y += 26;

  doc.setFont('helvetica', 'bold'); 
  doc.setFontSize(9); 
  doc.setTextColor(...COLORS.ink);
  doc.text('MONTHLY BREAKDOWN', 14, y); 
  y += 5;

  doc.setFillColor(...COLORS.primary); 
  doc.rect(14, y, pageW - 28, 7, 'F');
  doc.setFont('helvetica', 'bold'); 
  doc.setFontSize(7); 
  doc.setTextColor(255, 255, 255);
  doc.text('Month', 15, y + 4.5); 
  doc.text('Bookings', 55, y + 4.5);
  doc.text('Collected', 85, y + 4.5); 
  doc.text('Expected', 125, y + 4.5);
  doc.text('Outstanding', 160, y + 4.5);
  y += 7;

  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  MONTHS.forEach((monthName, month) => {
    const collected = getCollectedForMonth(bookings, year, month)
    const expected = getExpectedForMonth(bookings, year, month)
    const outstanding = expected - collected
    const count = bookings.filter(b => getBookingNightsInMonth(b, year, month) > 0).length
    doc.setFillColor(...(month % 2 === 0 ? COLORS.bg : [255, 255, 255]))
    doc.rect(14, y, pageW - 28, 6.5, 'F')
    doc.setFont('helvetica', collected > 0 ? 'bold' : 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...(collected > 0 ? COLORS.ink : COLORS.faint))
    doc.text(monthName, 15, y + 4); doc.text(String(count), 55, y + 4)
    doc.text(formatCurrency(collected), 85, y + 4)
    doc.text(formatCurrency(expected), 125, y + 4)
    doc.setTextColor(...(outstanding > 0 ? COLORS.danger : COLORS.success))
    doc.text(formatCurrency(outstanding), 160, y + 4)
    y += 6.5
  });

  doc.setFillColor(40, 85, 140, 20); 
  doc.rect(14, y, pageW - 28, 7, 'F');
  doc.setFont('helvetica', 'bold'); 
  doc.setFontSize(7); doc.setTextColor(...COLORS.primary);
  doc.text('TOTAL', 15, y + 4.5);
  doc.text(formatCurrency(totalCollected), 85, y + 4.5);
  doc.text(formatCurrency(totalExpected), 125, y + 4.5);
  doc.setTextColor(...(totalOutstanding > 0 ? COLORS.danger : COLORS.success));
  doc.text(formatCurrency(totalOutstanding), 160, y + 4.5);

  drawFooter(doc);
  doc.save(`Forzan-Annual-${year}.pdf`);
};