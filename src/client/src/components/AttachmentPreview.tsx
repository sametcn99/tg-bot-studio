import { useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import AudioFileIcon from '@mui/icons-material/AudioFileOutlined';
import DataObjectIcon from '@mui/icons-material/DataObjectOutlined';
import DescriptionIcon from '@mui/icons-material/DescriptionOutlined';
import FolderZipIcon from '@mui/icons-material/FolderZipOutlined';
import ImageIcon from '@mui/icons-material/ImageOutlined';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFileOutlined';
import LinkIcon from '@mui/icons-material/Link';
import MovieIcon from '@mui/icons-material/MovieOutlined';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdfOutlined';
import SlideshowIcon from '@mui/icons-material/SlideshowOutlined';
import TableChartIcon from '@mui/icons-material/TableChartOutlined';
import { useTranslation } from 'react-i18next';
import { attachmentSize, describeAttachment, type Attachment } from '../utils/mediaAttachment';

const artwork = {
  pdf: { Icon: PictureAsPdfIcon, color: 'error' },
  document: { Icon: DescriptionIcon, color: 'info' },
  spreadsheet: { Icon: TableChartIcon, color: 'success' },
  presentation: { Icon: SlideshowIcon, color: 'warning' },
  archive: { Icon: FolderZipIcon, color: 'warning' },
  image: { Icon: ImageIcon, color: 'success' },
  video: { Icon: MovieIcon, color: 'info' },
  audio: { Icon: AudioFileIcon, color: 'info' },
  code: { Icon: DataObjectIcon, color: 'info' },
  link: { Icon: LinkIcon, color: 'neutral' },
  file: { Icon: InsertDriveFileIcon, color: 'neutral' },
} as const;

function formatSize(bytes: number, locale: string) {
  const unit = bytes >= 1_000_000 ? 'megabyte' : bytes >= 1_000 ? 'kilobyte' : 'byte';
  const divisor = unit === 'megabyte' ? 1_000_000 : unit === 'kilobyte' ? 1_000 : 1;
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit,
    unitDisplay: 'short',
    maximumFractionDigits: 1,
  }).format(bytes / divisor);
}

export function AttachmentPreview({
  attachment,
  compact = false,
}: {
  attachment: Attachment;
  compact?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const { src } = attachment;
  const { name, extension, kind, canUseSource } = describeAttachment(attachment);
  const { Icon, color } = artwork[kind];
  const title = name || t('mediaLibrary.attachmentFile');
  const bytes = attachmentSize(src);
  const size = bytes === undefined ? undefined : formatSize(bytes, i18n.resolvedLanguage ?? 'en');
  const showMedia = Boolean(
    src &&
    src !== failedSource &&
    canUseSource &&
    (kind === 'image' || kind === 'link' || (kind === 'video' && !compact)),
  );
  const showLargeMedia = showMedia && !compact;
  const image =
    showMedia &&
    (kind === 'video' ? (
      <Box
        component="video"
        src={src ?? undefined}
        aria-label={title}
        controls
        playsInline
        preload="metadata"
        onError={() => setFailedSource(src ?? null)}
        sx={{ display: 'block', width: '100%', maxHeight: 216 }}
      />
    ) : (
      <Box
        component="img"
        src={src ?? undefined}
        alt=""
        loading="lazy"
        onError={() => setFailedSource(src ?? null)}
        sx={{
          display: 'block',
          width: '100%',
          height: compact ? '100%' : 144,
          objectFit: compact ? 'cover' : 'contain',
        }}
      />
    ));

  return (
    <Box
      sx={{
        minWidth: 0,
        border: compact ? 0 : 1,
        borderColor: 'divider',
        borderRadius: 1,
        bgcolor: 'background.paper',
        overflow: 'hidden',
      }}
    >
      {showLargeMedia && (
        <Box sx={{ bgcolor: 'action.hover', borderBottom: 1, borderColor: 'divider' }}>{image}</Box>
      )}
      <Stack
        direction="row"
        spacing={compact ? 1 : 1.25}
        sx={{ alignItems: 'center', p: compact ? 0 : 1.25 }}
      >
        {!showLargeMedia && (
          <Box
            aria-hidden="true"
            sx={(theme) => {
              const ink =
                color === 'neutral' ? theme.palette.text.secondary : theme.palette[color].main;
              return {
                width: compact ? 34 : 44,
                height: compact ? 34 : 44,
                flexShrink: 0,
                display: 'grid',
                placeItems: 'center',
                overflow: 'hidden',
                borderRadius: 1,
                bgcolor: alpha(ink, 0.11),
                color: ink,
              };
            }}
          >
            {showMedia ? image : <Icon sx={{ fontSize: compact ? 19 : 24 }} />}
          </Box>
        )}
        <Box sx={{ minWidth: 0 }}>
          <Typography
            component="span"
            variant={compact ? 'caption' : 'body2'}
            title={title}
            sx={{
              display: '-webkit-box',
              WebkitBoxOrient: 'vertical',
              WebkitLineClamp: compact ? 2 : undefined,
              overflow: 'hidden',
              overflowWrap: 'anywhere',
              fontWeight: 600,
              lineHeight: 1.35,
            }}
          >
            {title}
          </Typography>
          {(extension || size) && (
            <Typography component="div" variant="caption" color="text.secondary" sx={{ mt: 0.25 }}>
              {[extension.toUpperCase(), size].filter(Boolean).join(' · ')}
            </Typography>
          )}
        </Box>
      </Stack>
    </Box>
  );
}

export function AttachmentPreviewList({
  files,
  compact = false,
}: {
  files: Attachment[];
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const visibleFiles = compact && !expanded ? files.slice(0, 2) : files;

  return (
    <Stack
      spacing={compact ? 1 : 1.25}
      sx={{ minWidth: compact ? 144 : 0, maxWidth: compact ? 256 : undefined }}
    >
      <Box
        component="ul"
        aria-label={t('mediaLibrary.albumFiles', { count: files.length })}
        sx={{
          display: 'grid',
          gridTemplateColumns: compact
            ? 'minmax(0, 1fr)'
            : {
                xs: 'minmax(0, 1fr)',
                sm: 'repeat(2, minmax(0, 1fr))',
              },
          alignItems: 'start',
          gap: 1,
          p: 0,
          m: 0,
          listStyle: 'none',
        }}
      >
        {visibleFiles.map((file, index) => (
          <Box component="li" key={index} sx={{ minWidth: 0 }}>
            <AttachmentPreview attachment={file} compact={compact} />
          </Box>
        ))}
      </Box>
      {compact && files.length > 2 && (
        <Button
          size="small"
          aria-expanded={expanded}
          onClick={(event) => {
            event.stopPropagation();
            setExpanded(!expanded);
          }}
          sx={{ alignSelf: 'flex-start' }}
        >
          {expanded
            ? t('mediaLibrary.fewerFiles')
            : t('mediaLibrary.moreFiles', { count: files.length - 2 })}
        </Button>
      )}
    </Stack>
  );
}
