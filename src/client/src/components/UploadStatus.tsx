import { Button, LinearProgress, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { formatFileSize } from '../utils/mediaAttachment';
import type { UploadProgress } from '../services/upload';

export default function UploadStatus({
  progress,
  onCancel,
  processing = false,
}: {
  progress: UploadProgress;
  onCancel?: () => void;
  processing?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const percent = Math.floor((progress.sent / Math.max(progress.total, 1)) * 100);
  return (
    <Stack spacing={0.5}>
      <Typography variant="caption" noWrap title={progress.fileName}>
        {progress.fileName}
      </Typography>
      <LinearProgress
        variant={processing ? 'indeterminate' : 'determinate'}
        value={percent}
        aria-label={t('mediaLibrary.uploading')}
      />
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="caption" role="status">
          {processing
            ? t('mediaLibrary.processingImport')
            : t('mediaLibrary.uploadProgress', {
                percent,
                sent: formatFileSize(progress.sent, i18n.resolvedLanguage),
                total: formatFileSize(progress.total, i18n.resolvedLanguage),
              })}
        </Typography>
        {onCancel && (
          <Button size="small" onClick={onCancel}>
            {t('actions.cancel')}
          </Button>
        )}
      </Stack>
    </Stack>
  );
}
