import React, { useState } from 'react';
import { PackageCheck, Wallet } from 'lucide-react';
import { SelectMenu } from '../../../components/ui/SelectMenu';
import { useRole } from '../../../context/RoleContext';
import { todayIso } from '../../../utils/today';
import { Chip } from '../../dashboard/command-center/shared';
import { Field, FormError, Modal, formatDate } from '../../clients/ClientUi';
import { canWaiveRecovery } from '../access';
import { ACK_STATUSES, RECOVERY_STATUSES, RETURN_CONDITIONS, type AckStatus, type ReturnCondition } from './assetData';
import { assetService, useAssetData } from './assetStore';
import { formatInr } from '../ui';

const CONDITION_HINT: Record<ReturnCondition, string> = {
  Good: 'Back in working order. The asset becomes Returned and can be put back to Available.',
  Fair: 'Normal wear. The asset becomes Returned.',
  Damaged: 'Damaged on return. The asset becomes Damaged and a recovery amount can be raised.',
  Lost: 'Not returned. The asset becomes Lost and a recovery amount can be raised.',
};

/** Records the actual return of one assigned asset: date, condition, remarks and recovery amount. */
export const ReturnDialog: React.FC<{ assignmentId: string; onClose: () => void; onDone: (message: string) => void }> = ({ assignmentId, onClose, onDone }) => {
  const data = useAssetData();
  const { role } = useRole();
  const asg = data.assignments.find((a) => a.id === assignmentId);
  const asset = data.assets.find((a) => a.id === asg?.assetId);
  const [returnDate, setReturnDate] = useState(todayIso());
  const [condition, setCondition] = useState<ReturnCondition>('Good');
  const [remarks, setRemarks] = useState('');
  const [recovery, setRecovery] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (!asg || !asset) return null;
  const bad = condition === 'Damaged' || condition === 'Lost';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = recovery.trim() === '' ? 0 : Number(recovery);
    const res = assetService.returnAsset(assignmentId, { returnDate, condition, remarks, recoveryAmount: amount }, role);
    if (!res.ok) return setError(res.error);
    onDone(`${asset.assetTag} returned by ${asg.employeeName} (${condition}).`);
    onClose();
  };

  return (
    <Modal
      title="Record asset return"
      subtitle={`${asset.name} · ${asset.assetTag}`}
      icon={<PackageCheck className="w-4 h-4" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="return-form" className="cc-btn cc-btn-primary">
            Record return
          </button>
        </>
      }
    >
      <form id="return-form" onSubmit={submit} className="space-y-3" noValidate>
        <FormError message={error} />
        <div className="cc-card p-3 grid grid-cols-2 gap-2 text-[11px]">
          <p>
            <span className="cc-muted">Employee</span>
            <br />
            <strong className="cc-title">{asg.employeeName}</strong> ({asg.empCode})
          </p>
          <p>
            <span className="cc-muted">Issued on</span>
            <br />
            <strong className="cc-title">{formatDate(asg.issueDate)}</strong>
          </p>
          <p>
            <span className="cc-muted">Expected return</span>
            <br />
            <strong className="cc-title">{asg.expectedReturnDate ? formatDate(asg.expectedReturnDate) : 'Not set'}</strong>
          </p>
          <p>
            <span className="cc-muted">Asset value</span>
            <br />
            <strong className="cc-title">{asset.purchaseValue ? formatInr(asset.purchaseValue) : '—'}</strong>
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Actual return date" required>
            <input className="cc-input" type="date" value={returnDate} max={todayIso()} onChange={(e) => setReturnDate(e.target.value)} />
          </Field>
          <Field label="Condition on return" required hint={CONDITION_HINT[condition]}>
            <SelectMenu className="cc-input" value={condition} onChange={(e) => setCondition(e.target.value as ReturnCondition)}>
              {RETURN_CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SelectMenu>
          </Field>
          {bad && (
            <Field label="Recovery amount (₹)" hint={asset.ownership === 'BYOD' ? 'No recovery for a BYOD device' : `Up to ${formatInr(asset.purchaseValue)}`}>
              <input className="cc-input" inputMode="decimal" disabled={asset.ownership === 'BYOD'} value={recovery} onChange={(e) => setRecovery(e.target.value.replace(/[^\d.]/g, ''))} placeholder={condition === 'Lost' ? String(asset.purchaseValue) : '0'} />
            </Field>
          )}
          <Field label={bad ? 'Damage / loss remarks' : 'Remarks'} required={bad} className={bad ? '' : 'sm:col-span-2'} hint={`${remarks.length}/300`}>
            <textarea className="cc-input !h-20 !py-2 resize-none" value={remarks} onChange={(e) => setRemarks(e.target.value.slice(0, 300))} placeholder={bad ? 'What happened, and when was it reported?' : 'Optional'} />
          </Field>
        </div>
      </form>
    </Modal>
  );
};

/** Updates the recovery state of a returned asset (Pending, Recovered, or Waived by an Admin). */
export const RecoveryDialog: React.FC<{ assignmentId: string; onClose: () => void; onDone: (message: string) => void }> = ({ assignmentId, onClose, onDone }) => {
  const data = useAssetData();
  const { role } = useRole();
  const asg = data.assignments.find((a) => a.id === assignmentId);
  const asset = data.assets.find((a) => a.id === asg?.assetId);
  const [status, setStatus] = useState(asg && asg.recoveryStatus !== 'None' ? asg.recoveryStatus : 'Pending');
  const [error, setError] = useState<string | null>(null);
  if (!asg || !asset) return null;
  const options = RECOVERY_STATUSES.filter((s) => s !== 'None' && (s !== 'Waived' || canWaiveRecovery(role)));
  return (
    <Modal
      title="Recovery status"
      subtitle={`${asset.assetTag} · ${asg.employeeName}`}
      icon={<Wallet className="w-4 h-4" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="cc-btn cc-btn-primary"
            onClick={() => {
              const res = assetService.setRecoveryStatus(assignmentId, status, role);
              if (!res.ok) return setError(res.error);
              onDone(`Recovery of ${formatInr(asg.recoveryAmount)} marked ${status.toLowerCase()}.`);
              onClose();
            }}
          >
            Save
          </button>
        </>
      }
    >
      <FormError message={error} />
      <p className="cc-text text-xs">
        Recovery amount <strong>{formatInr(asg.recoveryAmount)}</strong> for {asg.returnedCondition === 'Lost' ? 'a lost' : 'a damaged'} {asset.name}.
      </p>
      <Field label="Recovery status" hint={canWaiveRecovery(role) ? undefined : 'Only an Admin can waive a recovery amount.'}>
        <SelectMenu className="cc-input" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          {options.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </SelectMenu>
      </Field>
    </Modal>
  );
};

/** Records whether the employee acknowledged receiving the asset. */
export const AckDialog: React.FC<{ assignmentId: string; onClose: () => void; onDone: (message: string) => void }> = ({ assignmentId, onClose, onDone }) => {
  const data = useAssetData();
  const { role } = useRole();
  const asg = data.assignments.find((a) => a.id === assignmentId);
  const asset = data.assets.find((a) => a.id === asg?.assetId);
  const [ack, setAck] = useState<AckStatus>(asg?.ackStatus === 'Pending' ? 'Acknowledged' : asg?.ackStatus ?? 'Acknowledged');
  const [error, setError] = useState<string | null>(null);
  if (!asg || !asset) return null;
  return (
    <Modal
      title="Acknowledgement"
      subtitle={`${asset.assetTag} · ${asg.employeeName}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="cc-btn cc-btn-primary"
            onClick={() => {
              const res = assetService.setAcknowledgement(assignmentId, ack, role);
              if (!res.ok) return setError(res.error);
              onDone(`Acknowledgement recorded: ${ack}.`);
              onClose();
            }}
          >
            Save
          </button>
        </>
      }
    >
      <FormError message={error} />
      <Field label="Employee acknowledgement of receipt">
        <SelectMenu className="cc-input" value={ack} onChange={(e) => setAck(e.target.value as AckStatus)}>
          {ACK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </SelectMenu>
      </Field>
    </Modal>
  );
};

export const ConditionChip: React.FC<{ condition: string }> = ({ condition }) => <Chip tone={condition === 'Damaged' || condition === 'Lost' || condition === 'Poor' ? 'bad' : condition === 'Fair' ? 'warn' : 'good'}>{condition}</Chip>;
