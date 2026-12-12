import type {
  DueHistory,
  PharmacyDB,
  Prescription,
  Purchase,
  PurchaseOrder,
  Sale,
} from '../types/pharmacy';
import { calcLineTotal, getInvBreakdown, getPurBreakdown } from './format';
import type { PrintDoc } from '../components/PrintPreviewModal';

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m] || m));

export function buildSalePrintDoc(sale: Sale, db: PharmacyDB): PrintDoc {
  const b = getInvBreakdown(sale, db);
  const medMap = new Map(db.medicines.map(m => [m.id, m]));
  const hasDisc = sale.items.some(i => Number(i.discPct) > 0);
  const rows =
    sale.items
      .map((i, idx) => {
        const m = medMap.get(i.id);
        const br = i.brand ?? m?.brand ?? '';
        const gen = i.generic ?? m?.generic ?? '';
        const dp = Math.min(100, Math.max(0, Number(i.discPct) || 0));
        return `<tr>
          <td class="c">${idx + 1}</td>
          <td>${esc(i.name)}<br><small style="color:#64748b">${esc(br)}${gen ? ' · ' + esc(gen) : ''}</small></td>
          <td class="r">${i.qty}</td>
          <td class="r">${Number(i.price).toFixed(2)}</td>
          ${hasDisc ? `<td class="r">${dp > 0 ? dp + '%' : '-'}</td>` : ''}
          <td class="r">${calcLineTotal(i).toFixed(2)}</td>
        </tr>`;
      })
      .join('') +
    (b.visitAmt > 0
      ? `<tr><td class="c">${sale.items.length + 1}</td><td>Visit / Consultation Fee</td><td class="r">1</td><td class="r">${b.visitAmt.toFixed(2)}</td>${hasDisc ? '<td class="r">-</td>' : ''}<td class="r">${b.visitAmt.toFixed(2)}</td></tr>`
      : '');

  const bodyHtml = `
    <div style="margin-bottom:8px;font-size:12px">
      <b>${esc(sale.id)}</b> · ${new Date(sale.date).toLocaleString()} · By: <b>${esc(sale.createdByName || 'Owner')}</b><br/>
      Client: <b>${esc(sale.customerCode ? sale.customerCode + ' - ' : '')}${esc(sale.customerName)}</b>${sale.customerPhone ? ' (' + esc(sale.customerPhone) + ')' : ''}
    </div>
    <table>
      <thead><tr><th class="c">SL</th><th>Item</th><th class="r">Qty</th><th class="r">Rate</th>${hasDisc ? '<th class="r">Dis%</th>' : ''}<th class="r">Total</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="display:flex;justify-content:flex-end;margin-top:10px">
      <table style="width:250px;max-width:100%">
        <tr><td>Total Amount</td><td class="r">৳${b.totalAmt.toFixed(2)}</td></tr>
        <tr><td>Discount</td><td class="r">৳${b.disc.toFixed(2)}</td></tr>
        <tr><td>Previous Due</td><td class="r">৳${b.prevDue.toFixed(2)}</td></tr>
        <tr style="background:#f1f5f9"><th>Total Payable</th><th class="r">৳${b.totalDue.toFixed(2)}</th></tr>
        <tr><td style="color:#059669">Paid (${esc(sale.method)})</td><td class="r" style="color:#059669;font-weight:700">৳${b.cashAmt.toFixed(2)}</td></tr>
        <tr><th>Balance Due</th><th class="r" style="color:${b.curBal > 0 ? '#dc2626' : '#059669'}">৳${b.curBal.toFixed(2)}</th></tr>
      </table>
    </div>
    <div style="margin-top:8px;padding:8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;background:#f8fafc">
      <b>In Words:</b> ${esc(b.inWords)}
    </div>
  `;

  const plainText = [
    `*${db.shopInfo.name || 'PharmaCare Pro'}*`,
    `Invoice: ${sale.id} | ${new Date(sale.date).toLocaleDateString()}`,
    `Client: ${sale.customerName}${sale.customerPhone ? ' (' + sale.customerPhone + ')' : ''}`,
    '---',
    ...sale.items.map(i => `${i.name} x${i.qty} = ৳${calcLineTotal(i).toFixed(2)}`),
    b.visitAmt > 0 ? `Visit Fee: ৳${b.visitAmt.toFixed(2)}` : '',
    '---',
    `Total: ৳${b.netBill.toFixed(2)} | Paid (${sale.method}): ৳${b.cashAmt.toFixed(2)} | Balance: ৳${b.curBal.toFixed(2)}`,
  ]
    .filter(Boolean)
    .join('\n');

  return { title: `Invoice ${sale.id}`, bodyHtml, plainText };
}

export function buildPurchasePrintDoc(p: Purchase, db: PharmacyDB): PrintDoc {
  const b = getPurBreakdown(p, db);
  const hasDisc = p.items.some(i => Number(i.discPct) > 0);
  const rows = p.items
    .map((i, idx) => {
      const dp = Math.min(100, Math.max(0, Number(i.discPct) || 0));
      return `<tr>
        <td class="c">${idx + 1}</td>
        <td>${esc(i.name)}${i.expiry ? ` <small>(Exp: ${esc(i.expiry)})</small>` : ''}</td>
        <td class="r">${i.qty}</td>
        <td class="r">${Number(i.price).toFixed(2)}</td>
        ${hasDisc ? `<td class="r">${dp > 0 ? dp + '%' : '-'}</td>` : ''}
        <td class="r">${calcLineTotal(i).toFixed(2)}</td>
      </tr>`;
    })
    .join('');

  const bodyHtml = `
    <div style="margin-bottom:8px;font-size:12px">
      <b>${esc(p.voucherNo)}</b>${p.poNo ? ` (${esc(p.poNo)})` : ''} · ${new Date(p.date).toLocaleString()}<br/>
      Supplier: <b>${esc(p.supplierName)}</b>
    </div>
    <table>
      <thead><tr><th class="c">SL</th><th>Item</th><th class="r">Qty</th><th class="r">Rate</th>${hasDisc ? '<th class="r">Dis%</th>' : ''}<th class="r">Total</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="display:flex;justify-content:flex-end;margin-top:10px">
      <table style="width:250px;max-width:100%">
        <tr><td>Total</td><td class="r">৳${b.totalAmt.toFixed(2)}</td></tr>
        <tr><td>Discount</td><td class="r">৳${b.disc.toFixed(2)}</td></tr>
        <tr><td>Previous Due</td><td class="r">৳${b.prevDue.toFixed(2)}</td></tr>
        <tr><th>Payable</th><th class="r">৳${b.totalDue.toFixed(2)}</th></tr>
        <tr><td>Paid (${esc(p.account)})</td><td class="r">৳${b.paidAmt.toFixed(2)}</td></tr>
        <tr><th>Balance</th><th class="r">৳${b.curBal.toFixed(2)}</th></tr>
      </table>
    </div>
  `;

  const plainText = [
    `*${db.shopInfo.name || 'PharmaCare Pro'}* — Purchase ${p.voucherNo}`,
    `Supplier: ${p.supplierName}`,
    ...p.items.map(i => `${i.name} x${i.qty} = ৳${calcLineTotal(i).toFixed(2)}`),
    `Net: ৳${b.netBill.toFixed(2)} | Paid: ৳${b.paidAmt.toFixed(2)} | Due: ৳${b.curBal.toFixed(2)}`,
  ].join('\n');

  return { title: `Purchase ${p.voucherNo}`, bodyHtml, plainText };
}

export function buildPOPrintDoc(po: PurchaseOrder, db: PharmacyDB): PrintDoc {
  const rows = po.items
    .map(
      (i, idx) =>
        `<tr><td class="c">${idx + 1}</td><td>${esc(i.name)}</td><td class="r">${i.qty}</td><td class="r">${Number(i.price).toFixed(2)}</td><td class="r">${calcLineTotal(i).toFixed(2)}</td></tr>`
    )
    .join('');

  const bodyHtml = `
    <div style="margin-bottom:8px;font-size:12px">
      <b>${esc(po.poNo)}</b> · Status: <b>${esc(po.status)}</b> · ${new Date(po.date).toLocaleDateString()}<br/>
      Supplier: <b>${esc(po.supplierName)}</b> ${po.expectedDate ? `· Expected: ${esc(po.expectedDate)}` : ''}
    </div>
    <table>
      <thead><tr><th class="c">SL</th><th>Item</th><th class="r">Qty</th><th class="r">Est. Rate</th><th class="r">Total</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><th colspan="4" class="r">Order Total</th><th class="r">৳${po.total.toFixed(2)}</th></tr></tfoot>
    </table>
    ${po.note ? `<p style="font-size:12px;margin-top:8px"><b>Note:</b> ${esc(po.note)}</p>` : ''}
  `;

  const plainText = [
    `*Purchase Order ${po.poNo}* (${po.status})`,
    `Supplier: ${po.supplierName}`,
    ...po.items.map(i => `${i.name} x${i.qty} (৳${calcLineTotal(i).toFixed(2)})`),
    `Total: ৳${po.total.toFixed(2)}`,
  ].join('\n');

  return { title: `Purchase Order ${po.poNo}`, bodyHtml, plainText };
}

export function buildRxPrintDoc(rx: Prescription, db: PharmacyDB): PrintDoc {
  const rows = rx.items
    .map(
      (it, idx) => `<tr>
      <td class="c">${idx + 1}</td>
      <td><b>${esc(it.name)}</b>${it.generic ? `<br><small style="color:#64748b">${esc(it.generic)}</small>` : ''}</td>
      <td>${esc(it.dose)}</td>
      <td>${esc(it.meal)}</td>
      <td>${esc(it.duration)}</td>
    </tr>`
    )
    .join('');

  const bodyHtml = `
    <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;border-bottom:1px solid #cbd5e1;padding-bottom:8px;margin-bottom:10px">
      <div><b style="font-size:15px;color:#0f766e">${esc(rx.doctorName)}</b><br><small>${esc(rx.doctorDegree)}</small></div>
      <div style="text-align:right"><small>Rx ID: <b>${esc(rx.id)}</b><br>${new Date(rx.date).toLocaleDateString()}</small></div>
    </div>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:8px;margin-bottom:10px;font-size:12px">
      <b>Patient:</b> ${esc(rx.patientName)} · <b>Age:</b> ${esc(rx.patientAge || '-')} · <b>Gender:</b> ${esc(rx.patientGender || '-')}
      ${rx.weight ? ` · <b>Wt:</b> ${esc(rx.weight)}` : ''}${rx.bp ? ` · <b>BP:</b> ${esc(rx.bp)}` : ''}
      ${rx.patientPhone ? ` · <b>Phone:</b> ${esc(rx.patientPhone)}` : ''}
      ${rx.complaints ? `<br><b>Complaints:</b> ${esc(rx.complaints)}` : ''}
      ${rx.diagnosis ? `<br><b>Diagnosis:</b> ${esc(rx.diagnosis)}` : ''}
    </div>
    <div style="font-size:18px;font-weight:800;color:#0f766e;margin-bottom:4px">℞</div>
    <table>
      <thead><tr><th class="c">SL</th><th>Medicine</th><th>Dose</th><th>Meal</th><th>Duration</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    ${rx.advice ? `<p style="margin-top:10px;font-size:12px"><b>Advice:</b> ${esc(rx.advice)}</p>` : ''}
    ${rx.nextVisit ? `<p style="font-size:12px"><b>Next Visit:</b> ${esc(rx.nextVisit)}</p>` : ''}
  `;

  const plainText = [
    `*${db.shopInfo.name || 'Chamber'}* — Rx ${rx.id}`,
    `${rx.doctorName} (${rx.doctorDegree})`,
    `Patient: ${rx.patientName} (${rx.patientAge || '-'}, ${rx.patientGender || '-'})`,
    rx.diagnosis ? `Diagnosis: ${rx.diagnosis}` : '',
    '---',
    ...rx.items.map((it, idx) => `${idx + 1}. ${it.name} — ${it.dose} · ${it.meal} · ${it.duration}`),
    rx.advice ? `Advice: ${rx.advice}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return { title: `Prescription ${rx.id}`, bodyHtml, plainText };
}

export function buildReceiptPrintDoc(rc: DueHistory, db: PharmacyDB): PrintDoc {
  const bodyHtml = `
    <div style="font-size:12.5px;line-height:1.6">
      <b>Receipt No:</b> ${esc(rc.receiptNo)} · Date: ${new Date(rc.date).toLocaleString()}<br/>
      <b>Client:</b> ${esc(rc.customerName)} ${rc.phone ? `(${esc(rc.phone)})` : ''}<br/>
      <b>Method:</b> ${esc(rc.method)}
    </div>
    <table style="margin-top:10px">
      <tr><td>Previous Due</td><td class="r">৳${Number(rc.prevDue || 0).toFixed(2)}</td></tr>
      <tr><th>Amount Received</th><th class="r" style="color:#059669">৳${Number(rc.amount || 0).toFixed(2)}</th></tr>
      <tr><th>Remaining Due</th><th class="r">৳${Number(rc.remainingDue || 0).toFixed(2)}</th></tr>
    </table>
    ${rc.note ? `<p style="font-size:12px;margin-top:8px"><b>Note:</b> ${esc(rc.note)}</p>` : ''}
  `;
  const plainText = `*${db.shopInfo.name || 'PharmaCare'}* — Receipt ${rc.receiptNo}\nClient: ${rc.customerName}\nPaid (${rc.method}): ৳${rc.amount.toFixed(2)}\nRemaining Due: ৳${Number(rc.remainingDue || 0).toFixed(2)}`;
  return { title: `Money Receipt ${rc.receiptNo}`, bodyHtml, plainText };
}
