import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, PackageCheck } from 'lucide-react';
import { useRole } from '../../../context/RoleContext';
import { Chip } from '../../dashboard/command-center/shared';
import { formatDate } from '../../clients/ClientUi';
import { canManageAssets } from '../access';
import { ACK_TONE, ASSET_STATUS_TONE, RECOVERY_TONE, formatInr } from '../ui';
import { isOverdue, useAssetData } from './assetStore';
import { RecoveryDialog, ReturnDialog } from './ReturnDialogs';

export interface ExitAssetsSummary {
  active: number;
  returned: number;
  lostOrDamaged: number;
  recoveryPending: number;
  recoveryTotal: number;
}

/** Assignments of one employee (matched by employee code, or by name when the exit case carries a different code). */
export const useEmployeeAssignments = (who: { empCode: string; name: string }) => {
  const data = useAssetData();
  return data.assignments.filter((a) => a.empCode === who.empCode || a.employeeName.trim().toLowerCase() === who.name.trim().toLowerCase());
};

export const summariseAssignments = (list: ReturnType<typeof useEmployeeAssignments>): ExitAssetsSummary => ({
  active: list.filter((a) => a.status === 'Active').length,
  returned: list.filter((a) => a.status === 'Returned').length,
  lostOrDamaged: list.filter((a) => a.returnedCondition === 'Damaged' || a.returnedCondition === 'Lost').length,
  recoveryPending: list.filter((a) => a.recoveryStatus === 'Pending').reduce((s, a) => s + a.recoveryAmount, 0),
  recoveryTotal: list.reduce((s, a) => s + a.recoveryAmount, 0),
});

/**
 * Asset returns of one employee during exit. Used in the Exit & Returns screen and inside the Contract & Exit case drawer,
 * so the exit workflow and the asset records always show the same thing.
 */
export const ExitAssetPanel: React.FC<{
  who: { empCode: string; name: string };
  onToast?: (message: string) => void;
  /** Called with "assets" to jump to the Assets & Insurance module. */
  onOpenModule?: () => void;
}> = ({ who, onToast, onOpenModule }) => {
  const data = useAssetData();
  const { role } = useRole();
  const canManage = canManageAssets(role);
  const list = useEmployeeAssignments(who);
  const sum = summariseAssignments(list);
  const [returning, setReturning] = useState<string | null>(null);
  const [recovering, setRecovering] = useState<string | null>(null);
  const note = (m: string) => onToast?.(m);

  return (
    <div className="space-y-3">
      {list.length === 0 ? (
        <p className="tone-good tone-chip rounded-lg px-3 py-2 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> No company, client or vendor assets are assigned to this employee.
        </p>
      ) : sum.active > 0 ? (
        <p role="alert" className="tone-warn tone-chip rounded-lg px-3 py-2 text-xs flex items-start gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            {sum.active} asset{sum.active === 1 ? '' : 's'} still to be returned. Clear them before the final settlement.
          </span>
        </p>
      ) : (
        <p className="tone-good tone-chip rounded-lg px-3 py-2 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> All assigned assets have been returned.
          {sum.recoveryPending > 0 && ` ${formatInr(sum.recoveryPending)} recovery is still pending.`}
        </p>
      )}

      <ul className="space-y-2">
        {list.map((a) => {
          const asset = data.assets.find((x) => x.id === a.assetId);
          if (!asset) return null;
          return (
            <li key={a.id} className="cc-card p-3 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="cc-title font-bold">{asset.name}</p>
                  <p className="cc-muted text-[11px]">
                    {asset.assetTag} · {asset.category} · issued {formatDate(a.issueDate)}
                    {a.expectedReturnDate ? ` · due ${formatDate(a.expectedReturnDate)}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1 justify-end">
                  <Chip tone={a.status === 'Active' ? (isOverdue(a) ? 'bad' : 'warn') : 'good'}>{a.status === 'Active' ? (isOverdue(a) ? 'Overdue' : 'To return') : 'Returned'}</Chip>
                  <Chip tone={ACK_TONE[a.ackStatus]}>{a.ackStatus}</Chip>
                  <Chip tone={ASSET_STATUS_TONE[asset.status]}>{asset.status}</Chip>
                </div>
              </div>
              {a.status === 'Returned' && (
                <div className="mt-2 text-[11px] cc-text space-y-0.5">
                  <p>
                    Returned {formatDate(a.returnDate)} in <strong>{a.returnedCondition}</strong> condition{a.returnedBy ? ` · received by ${a.returnedBy}` : ''}.
                  </p>
                  {a.returnRemarks && <p className="cc-muted">“{a.returnRemarks}”</p>}
                  {a.recoveryAmount > 0 && (
                    <p className="flex flex-wrap items-center gap-1.5">
                      Recovery {formatInr(a.recoveryAmount)} <Chip tone={RECOVERY_TONE[a.recoveryStatus]}>{a.recoveryStatus}</Chip>
                    </p>
                  )}
                </div>
              )}
              {canManage && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {a.status === 'Active' && (
                    <button type="button" className="cc-btn cc-btn-primary !h-8" onClick={() => setReturning(a.id)}>
                      <PackageCheck className="w-3.5 h-3.5" /> Record return
                    </button>
                  )}
                  {a.status === 'Returned' && a.recoveryAmount > 0 && (
                    <button type="button" className="cc-btn cc-btn-secondary !h-8" onClick={() => setRecovering(a.id)}>
                      Update recovery
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {list.length > 0 && (
        <p className="cc-muted text-[11px]">
          {sum.returned} returned · {sum.active} pending · {sum.lostOrDamaged} lost or damaged · total recovery {formatInr(sum.recoveryTotal)}
        </p>
      )}
      {onOpenModule && (
        <button type="button" className="cc-btn cc-btn-secondary" onClick={onOpenModule}>
          Open in Assets & Insurance
        </button>
      )}
      {returning && <ReturnDialog assignmentId={returning} onClose={() => setReturning(null)} onDone={note} />}
      {recovering && <RecoveryDialog assignmentId={recovering} onClose={() => setRecovering(null)} onDone={note} />}
    </div>
  );
};
