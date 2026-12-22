// ============================================
// AssetInUseDialog
//
// The second question when deleting an asset the server says is still used:
// where it is used, and whether to delete it anyway. The first question, "delete
// this?", is each caller's own.
// ============================================

import ConfirmDialog from '@/components/common/ConfirmDialog';
import type { AssetUse } from '@/types';
import { describeAssetUse } from '@/utils/assetUse';

interface AssetInUseDialogProps {
  isOpen: boolean;
  assetName: string;
  usage: AssetUse[];
  /** Uses the server counted but did not list. */
  omitted: number;
  isLoading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function AssetInUseDialog({
  isOpen,
  assetName,
  usage,
  omitted,
  isLoading,
  onConfirm,
  onCancel,
}: AssetInUseDialogProps) {
  return (
    <ConfirmDialog
      isOpen={isOpen}
      title="Arquivo em uso"
      message={`"${assetName}" ainda está em uso. Se você excluir mesmo assim, o arquivo será removido permanentemente e cada local listado abaixo ficará sem ele.`}
      confirmLabel="Excluir mesmo assim"
      variant="danger"
      isLoading={isLoading}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <ul className="list-disc pl-5 space-y-0.5 text-sm text-ink max-h-48 overflow-y-auto">
        {usage.map((use, index) => (
          <li key={index}>{describeAssetUse(use)}</li>
        ))}
        {omitted > 0 && <li>e mais {omitted}</li>}
      </ul>
    </ConfirmDialog>
  );
}
