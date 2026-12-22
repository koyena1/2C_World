import { useDocumentRules } from '../../modules/hr-ops/documentRulesStore';

/** Small "PDF, JPG, PNG · max 2 MB" line shown under an upload control (requirement 12). */
export const AllowedFileSizeHint = ({ rule, className }) => {
  const r = useDocumentRules().find((x) => x.id === rule);
  if (!r) return null;
  return (
    <p className={`cc-muted text-[11px] ${className ?? ''}`}>
      Allowed: {r.formats.join(', ')} · max {r.maxMb} MB
    </p>
  );
};
