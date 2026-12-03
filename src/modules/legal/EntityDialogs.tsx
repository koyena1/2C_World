import React, { useState } from 'react';
import { Building, FileBadge } from 'lucide-react';
import { SelectMenu } from '../../components/ui/SelectMenu';
import { STATE_CITIES } from '../../data/mockClientData';
import { todayIso } from '../../utils/today';
import { Field, FormError, Modal, SwitchRow } from '../clients/ClientUi';
import { ENTITY_TYPES, GST_REG_TYPES, PAN_HOLDER, STATE_GST_CODE, needsCin, type EntityType, type Gstin, type GstRegistrationType, type LegalEntity, type Lifecycle } from './legalData';
import { legalService } from './legalStore';

const STATES = Object.keys(STATE_GST_CODE).sort();

/* ------------------------------------------------------------------ */
/* Legal entity                                                         */
/* ------------------------------------------------------------------ */

export const EntityDialog: React.FC<{ entity: LegalEntity | null; onClose: () => void; onSaved: (msg: string) => void }> = ({ entity, onClose, onSaved }) => {
  const isNew = !entity;
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({
    name: entity?.name ?? '',
    type: (entity?.type ?? 'Private Limited') as EntityType,
    pan: entity?.pan ?? '',
    tan: entity?.tan ?? '',
    cin: entity?.cin ?? '',
    address: entity?.address ?? '',
    state: entity?.state ?? '',
    city: entity?.city ?? '',
    pincode: entity?.pincode ?? '',
    sez: entity?.sez ?? false,
    stpi: entity?.stpi ?? false,
    status: (entity?.status ?? 'Active') as Lifecycle,
  });
  const set = (p: Partial<typeof f>) => setF((c) => ({ ...c, ...p }));
  const holder = PAN_HOLDER[f.type];
  const cinApplies = needsCin(f.type);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = entity ? legalService.updateEntity(entity.id, f) : legalService.addEntity(f);
    if (!res.ok) return setError(res.error);
    onSaved(entity ? `${f.name.trim()} updated.` : `${f.name.trim()} registered. Add its GSTINs next.`);
    onClose();
  };

  return (
    <Modal
      title={isNew ? 'Add Legal Entity' : 'Edit Legal Entity'}
      subtitle="Registered entity that contracts, raises invoices and holds statutory registrations"
      icon={<Building className="w-4 h-4" />}
      size="xl"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="entity-form" className="cc-btn cc-btn-primary">
            {isNew ? 'Save entity' : 'Save changes'}
          </button>
        </>
      }
    >
      <form id="entity-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error} />

        <section className="space-y-3">
          <h4 className="cc-title text-xs font-bold">Entity details</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Legal entity name" required hint="As on the certificate of incorporation or deed">
              <input className="cc-input" value={f.name} onChange={(e) => set({ name: e.target.value })} maxLength={100} placeholder="e.g. 2COMS Consulting Pvt Ltd" />
            </Field>
            <Field label="Entity type" required>
              <SelectMenu className="cc-input" value={f.type} onChange={(e) => set({ type: e.target.value as EntityType, cin: needsCin(e.target.value as EntityType) ? f.cin : '' })}>
                {ENTITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="Status">
              <SelectMenu className="cc-input" value={f.status} onChange={(e) => set({ status: e.target.value as Lifecycle })}>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </SelectMenu>
            </Field>
          </div>
        </section>

        <section className="space-y-3">
          <h4 className="cc-title text-xs font-bold">Tax identifiers</h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="PAN" required hint={`4th letter is "${holder.letter}" for a ${holder.label}`}>
              <input className="cc-input font-mono uppercase" value={f.pan} onChange={(e) => set({ pan: e.target.value.toUpperCase().replace(/\s/g, '') })} maxLength={10} placeholder="AABCZ4521K" />
            </Field>
            <Field label="TAN" required hint="Tax deduction account number">
              <input className="cc-input font-mono uppercase" value={f.tan} onChange={(e) => set({ tan: e.target.value.toUpperCase().replace(/\s/g, '') })} maxLength={10} placeholder="MUMZ12345B" />
            </Field>
            <Field label="CIN" required={cinApplies} hint={cinApplies ? '21 characters, issued by the Registrar of Companies' : `Not applicable to a ${f.type}`}>
              <input className="cc-input font-mono uppercase" value={f.cin} disabled={!cinApplies} onChange={(e) => set({ cin: e.target.value.toUpperCase().replace(/\s/g, '') })} maxLength={21} placeholder={cinApplies ? 'U74140MH2015PTC268734' : 'Not applicable'} />
            </Field>
          </div>
        </section>

        <section className="space-y-3">
          <h4 className="cc-title text-xs font-bold">Registered address</h4>
          <Field label="Address" required>
            <textarea className="cc-input !h-16 !py-2 resize-none" value={f.address} onChange={(e) => set({ address: e.target.value })} maxLength={200} placeholder="Building, street, locality" />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="State" required>
              <SelectMenu className="cc-input" value={f.state} onChange={(e) => set({ state: e.target.value, city: '' })}>
                <option value="">Select state</option>
                {STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="City" required>
              <SelectMenu className="cc-input" value={f.city} onChange={(e) => set({ city: e.target.value })} disabled={!f.state}>
                <option value="">{f.state ? 'Select city' : 'Select a state first'}</option>
                {(STATE_CITIES[f.state] ?? []).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </SelectMenu>
            </Field>
            <Field label="PIN code" required>
              <input className="cc-input font-mono" inputMode="numeric" value={f.pincode} onChange={(e) => set({ pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} maxLength={6} placeholder="400013" />
            </Field>
          </div>
        </section>

        <section className="space-y-2">
          <h4 className="cc-title text-xs font-bold">Special economic zone status</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <SwitchRow label="SEZ" hint="Unit located in a Special Economic Zone (zero-rated supplies)" checked={f.sez} onChange={(sez) => set({ sez, stpi: sez ? false : f.stpi })} />
            <SwitchRow label="STPI" hint="Registered with Software Technology Parks of India" checked={f.stpi} onChange={(stpi) => set({ stpi, sez: stpi ? false : f.sez })} />
          </div>
        </section>
        {!isNew && <p className="cc-muted text-[11px]">GSTINs are managed from the entity's View panel.</p>}
      </form>
    </Modal>
  );
};

/* ------------------------------------------------------------------ */
/* GSTIN                                                                */
/* ------------------------------------------------------------------ */

export const GstinDialog: React.FC<{ entity: LegalEntity; gstin: Gstin | null; onClose: () => void; onSaved: (msg: string) => void }> = ({ entity, gstin, onClose, onSaved }) => {
  const isNew = !gstin;
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({
    state: gstin?.state ?? '',
    gstin: gstin?.gstin ?? '',
    tradeName: gstin?.tradeName ?? entity.name,
    registrationType: (gstin?.registrationType ?? (entity.sez ? 'SEZ Unit' : 'Regular')) as GstRegistrationType,
    address: gstin?.address ?? '',
    registeredOn: gstin?.registeredOn ?? todayIso(),
    status: (gstin?.status ?? 'Active') as Lifecycle,
  });
  const set = (p: Partial<typeof f>) => setF((c) => ({ ...c, ...p }));
  const code = STATE_GST_CODE[f.state];
  const hint = code ? `Starts with ${code}, then ${entity.pan}` : `Choose the state first. It also contains the PAN ${entity.pan}`;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = gstin ? legalService.updateGstin(entity.id, gstin.id, f) : legalService.addGstin(entity.id, f);
    if (!res.ok) return setError(res.error);
    onSaved(gstin ? `GSTIN ${f.gstin.trim().toUpperCase()} updated.` : `GSTIN ${f.gstin.trim().toUpperCase()} added for ${f.state}.`);
    onClose();
  };

  return (
    <Modal
      title={isNew ? 'Add GSTIN' : 'Edit GSTIN'}
      subtitle={`${entity.name} · PAN ${entity.pan}`}
      icon={<FileBadge className="w-4 h-4" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="gstin-form" className="cc-btn cc-btn-primary">
            {isNew ? 'Add GSTIN' : 'Save changes'}
          </button>
        </>
      }
    >
      <form id="gstin-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="State" required>
            <SelectMenu className="cc-input" value={f.state} onChange={(e) => set({ state: e.target.value })}>
              <option value="">Select state</option>
              {STATES.map((s) => (
                <option key={s} value={s}>
                  {s} ({STATE_GST_CODE[s]})
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="GSTIN" required hint={hint}>
            <input className="cc-input font-mono uppercase" value={f.gstin} onChange={(e) => set({ gstin: e.target.value.toUpperCase().replace(/\s/g, '') })} maxLength={15} placeholder={code ? `${code}${entity.pan}1Z?` : '27AABCZ4521K1Z7'} />
          </Field>
          <Field label="Trade name" required>
            <input className="cc-input" value={f.tradeName} onChange={(e) => set({ tradeName: e.target.value })} maxLength={100} />
          </Field>
          <Field label="Registration type" required>
            <SelectMenu className="cc-input" value={f.registrationType} onChange={(e) => set({ registrationType: e.target.value as GstRegistrationType })}>
              {GST_REG_TYPES.map((t) => (
                <option key={t} value={t} disabled={t === 'SEZ Unit' && !entity.sez}>
                  {t}
                  {t === 'SEZ Unit' && !entity.sez ? ' (turn on SEZ for the entity)' : ''}
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Registration date" required>
            <input type="date" className="cc-input" value={f.registeredOn} max={todayIso()} onChange={(e) => set({ registeredOn: e.target.value })} />
          </Field>
          <Field label="Status">
            <SelectMenu className="cc-input" value={f.status} onChange={(e) => set({ status: e.target.value as Lifecycle })}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </SelectMenu>
          </Field>
        </div>
        <Field label="Principal place of business" required>
          <textarea className="cc-input !h-16 !py-2 resize-none" value={f.address} onChange={(e) => set({ address: e.target.value })} maxLength={200} placeholder="Address as shown on the GST certificate" />
        </Field>
      </form>
    </Modal>
  );
};
