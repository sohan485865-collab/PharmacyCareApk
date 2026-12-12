import React, { useMemo, useState } from 'react';
import { Plus, Printer, Search, Trash2 } from 'lucide-react';
import type { Medicine, PharmacyDB, Prescription, RxItem } from '../../types/pharmacy';
import { fmtDate, todayStr } from '../../utils/format';
import { DraggableModal } from '../DraggableModal';

interface PrescriptionViewProps {
  db: PharmacyDB;
  isAdmin: boolean;
  onSaveRx: (rx: Partial<Prescription>) => Promise<void>;
  onDeleteRx: (id: string) => void;
  onPrintRx: (rx: Prescription) => void;
  onAlert: (msg: string) => void;
}

export const PrescriptionView: React.FC<PrescriptionViewProps> = ({
  db,
  isAdmin,
  onSaveRx,
  onDeleteRx,
  onPrintRx,
  onAlert,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>();
  const [doctorName, setDoctorName] = useState(db.doctorInfo.name || 'Dr. S. Rahman');
  const [doctorDegree, setDoctorDegree] = useState(db.doctorInfo.degree || 'MBBS, BCS (Health)');
  const [patientName, setPatientName] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientGender, setPatientGender] = useState('Male');
  const [patientPhone, setPatientPhone] = useState('');
  const [weight, setWeight] = useState('');
  const [bp, setBp] = useState('');
  const [complaints, setComplaints] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [advice, setAdvice] = useState('');
  const [nextVisit, setNextVisit] = useState('');
  const [date, setDate] = useState(todayStr());
  const [medQuery, setMedQuery] = useState('');
  const [items, setItems] = useState<RxItem[]>([]);

  const searchMeds = useMemo(() => {
    const q = medQuery.trim().toLowerCase();
    if (!q) return db.medicines.slice(0, 12);
    const out: Medicine[] = [];
    for (let i = 0; i < db.medicines.length && out.length < 18; i++) {
      const m = db.medicines[i];
      if (m.name.toLowerCase().includes(q) || m.generic.toLowerCase().includes(q)) out.push(m);
    }
    return out;
  }, [medQuery, db.medicines]);

  const openNew = () => {
    setEditId(undefined);
    setDoctorName(db.doctorInfo.name || 'Dr. S. Rahman');
    setDoctorDegree(db.doctorInfo.degree || 'MBBS, BCS (Health)');
    setPatientName('');
    setPatientAge('');
    setPatientGender('Male');
    setPatientPhone('');
    setWeight('');
    setBp('');
    setComplaints('');
    setDiagnosis('');
    setAdvice('');
    setNextVisit('');
    setDate(todayStr());
    setItems([]);
    setModalOpen(true);
  };

  const addMedToRx = (m: Medicine) => {
    setItems(prev => [
      ...prev,
      { medId: m.id, name: m.name, generic: m.generic, dose: '1+0+1', meal: 'খাবার পর', duration: '7 Days' },
    ]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientName.trim()) return onAlert('রোগীর নাম লিখুন!');
    if (!items.length) return onAlert('অন্তত একটি ওষুধ যোগ করুন!');
    await onSaveRx({
      id: editId,
      date,
      doctorName,
      doctorDegree,
      patientName: patientName.trim(),
      patientAge,
      patientGender,
      patientPhone,
      weight,
      bp,
      complaints,
      diagnosis,
      advice,
      nextVisit,
      items,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">Doctor Chamber & Prescriptions</h2>
          <p className="text-xs text-slate-500">{db.prescriptions.length} saved prescriptions</p>
        </div>
        <button type="button" onClick={openNew} className="min-h-[44px] px-4 rounded-xl bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5">
          <Plus className="w-4 h-4" /> New Prescription (Rx)
        </button>
      </div>

      <div className="space-y-2">
        {db.prescriptions.map(rx => (
          <div key={rx.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="font-bold text-sm text-slate-900">{rx.id} · {rx.patientName}</div>
              <div className="text-xs text-slate-500">
                {fmtDate(rx.date)} · {rx.doctorName} · {rx.items.length} medicines
              </div>
              {rx.diagnosis && <div className="text-[11px] text-teal-700 font-semibold">Dx: {rx.diagnosis}</div>}
            </div>
            <div className="flex gap-1.5 shrink-0">
              <button type="button" onClick={() => onPrintRx(rx)} className="min-h-[38px] px-3 rounded-xl bg-slate-100 text-xs font-bold flex items-center gap-1">
                <Printer className="w-3.5 h-3.5" /> Print Rx
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditId(rx.id);
                  setDoctorName(rx.doctorName);
                  setDoctorDegree(rx.doctorDegree);
                  setPatientName(rx.patientName);
                  setPatientAge(rx.patientAge || '');
                  setPatientGender(rx.patientGender || 'Male');
                  setPatientPhone(rx.patientPhone || '');
                  setWeight(rx.weight || '');
                  setBp(rx.bp || '');
                  setComplaints(rx.complaints || '');
                  setDiagnosis(rx.diagnosis || '');
                  setAdvice(rx.advice || '');
                  setNextVisit(rx.nextVisit || '');
                  setDate(rx.date.split('T')[0]);
                  setItems(rx.items.map(i => ({ ...i })));
                  setModalOpen(true);
                }}
                className="min-h-[38px] px-3 rounded-xl bg-teal-50 text-teal-800 text-xs font-bold"
              >
                Edit
              </button>
              {isAdmin && (
                <button type="button" onClick={() => onDeleteRx(rx.id)} className="min-h-[38px] px-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold">
                  Del
                </button>
              )}
            </div>
          </div>
        ))}
        {!db.prescriptions.length && (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
            No prescriptions written yet.
          </div>
        )}
      </div>

      <DraggableModal open={modalOpen} onClose={() => setModalOpen(false)} title={editId ? `Edit Rx · ${editId}` : 'Doctor Rx Pad'} maxWidthClass="max-w-3xl" zIndex={80}>
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input placeholder="Doctor Name" value={doctorName} onChange={e => setDoctorName(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 px-2.5" />
            <input placeholder="Doctor Degree" value={doctorDegree} onChange={e => setDoctorDegree(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 px-2.5" />
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 px-2.5" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
            <input required placeholder="Patient Name *" value={patientName} onChange={e => setPatientName(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5 col-span-2 sm:col-span-1" />
            <input placeholder="Age" value={patientAge} onChange={e => setPatientAge(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5" />
            <select value={patientGender} onChange={e => setPatientGender(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5">
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Child">Child</option>
            </select>
            <input placeholder="Phone" value={patientPhone} onChange={e => setPatientPhone(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5" />
            <input placeholder="Weight (kg)" value={weight} onChange={e => setWeight(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5" />
            <input placeholder="BP (120/80)" value={bp} onChange={e => setBp(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5" />
            <input placeholder="Complaints" value={complaints} onChange={e => setComplaints(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5" />
            <input placeholder="Diagnosis" value={diagnosis} onChange={e => setDiagnosis(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-2.5" />
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input type="text" value={medQuery} onChange={e => setMedQuery(e.target.value)} placeholder="Search BD medicine to add to Rx..." className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-slate-300" />
          </div>

          <div className="max-h-28 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {searchMeds.map(m => (
              <button key={m.id} type="button" onClick={() => addMedToRx(m)} className="text-left p-2 rounded-xl border border-slate-200 hover:bg-teal-50 flex justify-between items-center">
                <span className="font-semibold truncate">{m.name}</span>
                <span className="text-[11px] text-slate-500 ml-2 shrink-0">{m.generic}</span>
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-52 overflow-y-auto">
            {items.map((it, idx) => (
              <div key={idx} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                <div className="flex items-center justify-between font-bold text-slate-900">
                  <span>{idx + 1}. {it.name}</span>
                  <button type="button" onClick={() => setItems(prev => prev.filter((_, i) => i !== idx))} className="text-rose-600 p-1"><Trash2 className="w-4 h-4" /></button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <input value={it.dose} onChange={e => setItems(prev => prev.map((x, i) => i === idx ? { ...x, dose: e.target.value } : x))} placeholder="1+0+1" className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2" />
                  <select value={it.meal} onChange={e => setItems(prev => prev.map((x, i) => i === idx ? { ...x, meal: e.target.value } : x))} className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2">
                    <option value="খাবার পর">খাবার পর (After Meal)</option>
                    <option value="খাবার আগে">খাবার আগে (Before Meal)</option>
                    <option value="প্রয়োজনে">প্রয়োজনে (SOS)</option>
                  </select>
                  <input value={it.duration} onChange={e => setItems(prev => prev.map((x, i) => i === idx ? { ...x, duration: e.target.value } : x))} placeholder="7 Days" className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2" />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input placeholder="Advice / Instructions" value={advice} onChange={e => setAdvice(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 px-3" />
            <input placeholder="Next Visit (e.g. After 7 Days)" value={nextVisit} onChange={e => setNextVisit(e.target.value)} className="min-h-[40px] rounded-xl border border-slate-300 px-3" />
          </div>

          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-teal-700 text-white font-bold text-sm">Save Prescription</button>
        </form>
      </DraggableModal>
    </div>
  );
};
