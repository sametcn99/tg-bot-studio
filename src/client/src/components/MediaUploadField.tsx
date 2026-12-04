import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  IconButton,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import LinkIcon from '@mui/icons-material/Link';
import LibraryIcon from '@mui/icons-material/PhotoLibraryOutlined';
import { useTranslation } from 'react-i18next';
import type { Attachment } from '../utils/mediaAttachment';
import { AttachmentPreview, AttachmentPreviewList } from './AttachmentPreview';
import MediaPicker from './MediaPicker';

/** Uploaded-media side fields used by CRUD forms that store bytes apart. */
export interface MediaUploadMeta {
  data: string | null;
  mime: string | null;
  fileName: string | null;
}

/**
 * Shared media field with byte upload: a drag-and-drop drop zone, inline
 * preview, clear action, optional URL / file_id input, and — when a botId is
 * given — the shared media library picker. Uploaded files travel inline as
 * data: URLs (sent by the server as raw Telegram InputFile bytes).
 * @param {object} props - Component props.
 * @param {string} props.label - Field label.
 * @param {string} [props.help] - Helper text under the label.
 * @param {string} props.value - Current value: data: URL, http(s) URL, or file_id.
 * @param {(value: string) => void} props.onChange - Value change callback.
 * @param {string} [props.botId] - Active bot id; enables the media library picker.
 * @param {boolean} [props.allowDocuments] - Enables arbitrary file uploads and a document preview.
 * @param {MediaUploadMeta} [props.meta] - CRUD-form side fields (data/mime/fileName).
 * @param {(meta: MediaUploadMeta) => void} [props.onMetaChange] - Side-field updates.
 * @returns {React.ReactElement} The media field.
 */
export default function MediaUploadField({
  label,
  help,
  value,
  onChange,
  botId,
  allowDocuments = false,
  meta,
  onMetaChange,
  savedPreviewSrc,
  albumFiles = [],
  onAlbumChange,
  onUploadBusyChange,
}: {
  label: string;
  help?: string;
  value: string;
  onChange: (value: string) => void;
  botId?: string;
  allowDocuments?: boolean;
  meta?: MediaUploadMeta;
  onMetaChange?: (meta: MediaUploadMeta) => void;
  savedPreviewSrc?: string | null;
  albumFiles?: Attachment[];
  onAlbumChange?: (files: MediaUploadMeta[]) => void;
  onUploadBusyChange?: (busy: boolean) => void;
}): React.ReactElement {
  const { t } = useTranslation();
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [urlMode, setUrlMode] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [reading, setReading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const uploadedData = meta?.data ?? (value.startsWith('data:') ? value : null);
  const urlValue = uploadedData ? '' : value.trim();
  const displaySrc = uploadedData || urlValue || savedPreviewSrc;
  const hasAttachment = Boolean(displaySrc || albumFiles.length);

  async function acceptFiles(selection: FileList | null): Promise<void> {
    if (!selection?.length || reading) return;
    const files = onAlbumChange ? Array.from(selection) : [selection[0]];
    if (files.length > 10) {
      setUploadError(t('mediaLibrary.albumLimit'));
      return;
    }
    setUploadError('');
    setReading(true);
    onUploadBusyChange?.(true);
    try {
      const uploads = await Promise.all(
        files.map(
          (file) =>
            new Promise<MediaUploadMeta>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () =>
                resolve({
                  data: String(reader.result),
                  mime: file.type || (allowDocuments ? 'application/octet-stream' : 'image/jpeg'),
                  fileName: file.name,
                });
              reader.onerror = () => reject(reader.error);
              reader.readAsDataURL(file);
            }),
        ),
      );
      if (uploads.length > 1) {
        onMetaChange?.({ data: null, mime: null, fileName: null });
        onChange('');
        onAlbumChange?.(uploads);
      } else {
        onAlbumChange?.([]);
        if (onMetaChange) onMetaChange(uploads[0]);
        else onChange(uploads[0].data ?? '');
      }
      setUrlMode(false);
    } catch {
      setUploadError(t('mediaLibrary.readError'));
    } finally {
      setReading(false);
      onUploadBusyChange?.(false);
    }
  }

  /**
   * Clears the current media (both the value and CRUD side fields).
   * @returns {void}
   */
  function clear(): void {
    setUploadError('');
    onAlbumChange?.([]);
    onMetaChange?.({ data: null, mime: null, fileName: null });
    onChange('');
    setUrlMode(false);
  }

  return (
    <Paper variant="outlined" sx={{ p: 1.5 }}>
      <Stack spacing={1.25}>
        <Stack
          direction="row"
          sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
        >
          <Typography variant="subtitle2" noWrap sx={{ fontWeight: 600 }}>
            {label}
          </Typography>
          {hasAttachment && (
            <Tooltip title={t('actions.delete')}>
              <IconButton
                size="small"
                color="error"
                onClick={clear}
                disabled={reading}
                aria-label={t('actions.delete')}
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Stack>

        {help && (
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {help}
          </Typography>
        )}

        {uploadError && <Alert severity="error">{uploadError}</Alert>}
        {albumFiles.length > 0 && <AttachmentPreviewList files={albumFiles} />}
        {displaySrc && (
          <AttachmentPreview
            attachment={{ src: displaySrc, fileName: meta?.fileName, mime: meta?.mime }}
          />
        )}

        <input
          type="file"
          ref={fileInputRef}
          accept={allowDocuments ? undefined : 'image/*,video/mp4,video/webm'}
          multiple={Boolean(onAlbumChange)}
          disabled={reading}
          style={{ display: 'none' }}
          onChange={(event) => {
            void acceptFiles(event.target.files);
            event.target.value = '';
          }}
        />

        <Box
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragOver(false);
            void acceptFiles(event.dataTransfer.files);
          }}
          sx={{
            py: hasAttachment ? 1.25 : 2.5,
            px: 1.5,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 0.5,
            border: '1.5px dashed',
            borderColor: dragOver ? 'primary.main' : 'divider',
            bgcolor: dragOver ? 'action.hover' : 'transparent',
            borderRadius: 1.5,
            cursor: 'pointer',
            textAlign: 'center',
            transition: 'border-color 120ms ease, background-color 120ms ease',
          }}
        >
          <CloudUploadIcon sx={{ color: dragOver ? 'primary.main' : 'action.active' }} />
          <Typography variant="body2">
            {hasAttachment
              ? t('mediaLibrary.dragReplace')
              : t(onAlbumChange ? 'mediaLibrary.dropAlbum' : 'mediaLibrary.dropHere')}
          </Typography>
        </Box>

        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 0.5 }}
        >
          <Button
            size="small"
            variant="text"
            startIcon={<LinkIcon />}
            disabled={reading}
            onClick={() => setUrlMode(!urlMode)}
          >
            {t('common.orEnterUrl')}
          </Button>
          {botId && (
            <Button
              size="small"
              variant="text"
              startIcon={<LibraryIcon />}
              disabled={reading}
              onClick={() => setPickerOpen(true)}
            >
              {t('mediaLibrary.select')}
            </Button>
          )}
        </Stack>

        {urlMode && (
          <TextField
            size="small"
            fullWidth
            label={t('mediaLibrary.url')}
            value={urlValue}
            disabled={reading}
            onChange={(event) => {
              const url = event.target.value;
              onAlbumChange?.([]);
              onMetaChange?.({ data: null, mime: null, fileName: null });
              onChange(url);
            }}
            placeholder="https://example.com/image.jpg"
          />
        )}

        {botId && (
          <MediaPicker
            botId={botId}
            open={pickerOpen}
            onClose={() => setPickerOpen(false)}
            onSelect={(picked) => {
              onAlbumChange?.([]);
              onMetaChange?.({ data: null, mime: null, fileName: null });
              onChange(picked);
              setUrlMode(false);
            }}
          />
        )}
      </Stack>
    </Paper>
  );
}
