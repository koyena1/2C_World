import React, { useMemo, useState } from 'react';
import { UserCheck } from 'lucide-react';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { useRole } from '../../../context/RoleContext';
import type { Candidate } from '../../../types/onboarding';
import { todayIso } from '../../../utils/today';
import { useClientData } from '../../clients/clientStore';
import { Field, FormError, Modal } from '../../clients/ClientUi';
import { useEmployees } from '../employees';
import { assetService, useAssetData } from './assetStore';

/** Assigns an available asset to an employee. Employees come from the shared employee list; client and location from Client Management. */
export const AssignDialog: React.FC<{ presetAssetId?: string; candidates: Candidate[]; onClose: () => void; onDone: (message: string) => void }> = ({ presetAssetId, candidates, onClose, onDone }) => {
  const data = useAssetData();
  const { role } = useRole();
  const { clients, locations } = useClientData();
  const employees = useEmployees(candidates);
  const available = data.assets.filter((a) => a.active && (a.status === 'Available' || a.id === presetAssetId));
  const [assetId, setAssetId] = useState(presetAssetId ?? '');
  const [empCode, setEmpCode] = useState('');
  const [clientOverride, setClientOverride] = useState('');
  const [locationId, setLocationId] = useState('');
  const [issueDate, setIssueDate] = useState(todayIso());
  const [expected, setExpected] = useState('');
  const [error, setError] = useState<string | null>(null);

  const asset = data.assets.find((a) => a.id === assetId);
  const eligibleEmployees = useMemo(
    () => employees.filter((e) => !asset || (asset.ownership === 'Client-owned' ? e.clientId === asset.clientId : asset.ownership === 'BYOD' ? e.empCode === asset.ownerEmpCode : true)),
    [employees, asset]
  );
  const emp = employees.find((e) => e.empCode === empCode);
  const clientId = emp?.clientId || clientOverride;
  const clientLocations = locations.filter((l) => l.clientId === clientId && l.status !== 'Dead');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emp) return setError('Select the employee.');
    const res = assetService.assignAsset({ assetId, empCode: emp.empCode, employeeName: emp.name, clientId, locationId, issueDate, expectedReturnDate: expected }, role);
    if (!res.ok) return setError(res.error);
    onDone(`${asset?.assetTag} assigned to ${emp.name}. Acknowledgement is pending.`);
    onClose();
  };

  return (
    <Modal
      title="Assign Asset"
      subtitle="Issue an available asset to an employee"
      icon={<UserCheck className="w-4 h-4" />}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="assign-form" className="cc-btn cc-btn-primary">
            Assign asset
          </button>
        </>
      }
    >
      <form id="assign-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Asset" required className="sm:col-span-2" hint={available.length === 0 ? 'No asset is available right now.' : 'Only available, active assets are listed'}>
            <SelectMenu
              className="cc-input"
              value={assetId}
              onChange={(e) => {
                setAssetId(e.target.value);
                setEmpCode('');
              }}
            >
              <option value="">Select asset</option>
              {available.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.assetTag} · {a.name} ({a.ownership})
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Employee" required className="sm:col-span-2" hint={asset?.ownership === 'Client-owned' ? "Only this client's employees" : asset?.ownership === 'BYOD' ? 'BYOD devices go to their owner only' : undefined}>
            <SelectMenu
              className="cc-input"
              value={empCode}
              onChange={(e) => {
                setEmpCode(e.target.value);
                setLocationId('');
              }}
            >
              <option value="">Select employee</option>
              {eligibleEmployees.map((x) => (
                <option key={x.empCode} value={x.empCode}>
                  {x.name} · {x.empCode} · {x.clientName}
                </option>
              ))}
            </SelectMenu>
          </Field>
          {emp && !emp.clientId ? (
            <Field label="Client" required>
              <SelectMenu className="cc-input" value={clientOverride} onChange={(e) => setClientOverride(e.target.value)}>
                <option value="">Select client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </SelectMenu>
            </Field>
          ) : (
            <Field label="Client">
              <input className="cc-input" readOnly value={clients.find((c) => c.id === clientId)?.name ?? ''} placeholder="Taken from the employee" />
            </Field>
          )}
          <Field label="Location" hint="From the client's locations">
            <SelectMenu className="cc-input" value={locationId} disabled={!clientId} onChange={(e) => setLocationId(e.target.value)}>
              <option value="">Not specified</option>
              {clientLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.city})
                </option>
              ))}
            </SelectMenu>
          </Field>
          <Field label="Issue date" required>
            <input className="cc-input" type="date" max={todayIso()} value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
          </Field>
          <Field label="Expected return date" hint="Leave blank if open ended">
            <input className="cc-input" type="date" min={issueDate} value={expected} onChange={(e) => setExpected(e.target.value)} />
          </Field>
        </div>
      </form>
    </Modal>
  );
};
