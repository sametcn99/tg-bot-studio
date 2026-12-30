import { useCallback, useId, useRef, useState, type PointerEvent } from 'react';
import {
  Box,
  ButtonBase,
  Dialog,
  IconButton,
  Stack,
  Typography,
  useMediaQuery,
} from '@mui/material';
import Close from '@mui/icons-material/Close';
import Download from '@mui/icons-material/Download';
import FitScreen from '@mui/icons-material/FitScreen';
import ZoomIn from '@mui/icons-material/ZoomIn';
import ZoomOut from '@mui/icons-material/ZoomOut';
import { useTranslation } from 'react-i18next';
import { fit, gesture, maxZoom, transformView, type Point } from './imageView';

type ImageProps = { src: string; alt: string; download?: string };

export function MessageImage({
  thumbnail,
  onError,
  ...image
}: ImageProps & {
  thumbnail?: { width: number | string; height?: number; maxHeight?: number };
  onError?: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const title = t('support.openImage', { name: image.alt });
  return (
    <>
      <ButtonBase
        aria-haspopup="dialog"
        aria-label={title}
        title={title}
        onClick={() => setOpen(true)}
        sx={{
          display: 'flex',
          width: thumbnail?.width ?? 'fit-content',
          maxWidth: '100%',
          flexShrink: 0,
          borderRadius: '8px',
          cursor: 'zoom-in',
        }}
      >
        <Box
          component="img"
          src={image.src}
          alt={image.alt}
          loading="lazy"
          onError={onError}
          sx={{
            display: 'block',
            maxWidth: '100%',
            maxHeight: 260,
            borderRadius: 'inherit',
            objectFit: 'cover',
            ...thumbnail,
          }}
        />
      </ButtonBase>
      {open && <ImageDialog key={image.src} {...image} close={() => setOpen(false)} />}
    </>
  );
}

function ImageDialog({ src, alt, download, close }: ImageProps & { close: () => void }) {
  const { t } = useTranslation();
  const titleId = useId();
  const mobile = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const stage = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const [view, setView] = useState(fit);
  const [failed, setFailed] = useState(false);

  const move = useCallback((factor: number, from?: Point, to?: Point) => {
    const box = stage.current;
    const img = image.current;
    if (!box || !img) return;
    const frame = {
      width: box.clientWidth,
      height: box.clientHeight,
      imageWidth: img.offsetWidth,
      imageHeight: img.offsetHeight,
    };
    setView((old) => transformView(old, factor, frame, from, to));
  }, []);

  function point(event: { clientX: number; clientY: number }) {
    const rect = stage.current!.getBoundingClientRect();
    return {
      x: event.clientX - rect.x - rect.width / 2,
      y: event.clientY - rect.y - rect.height / 2,
    };
  }

  // MUI mounts the portal after the dialog component itself.
  const attachStage = useCallback(
    (box: HTMLDivElement | null) => {
      stage.current = box;
      if (!box) return;
      function wheel(event: WheelEvent) {
        event.preventDefault();
        if (event.deltaY) move(event.deltaY < 0 ? 1.25 : 0.8, point(event));
      }
      box.addEventListener('wheel', wheel, { passive: false });
      const observer = new ResizeObserver(() => move(1));
      observer.observe(box);
      if (image.current) observer.observe(image.current);
      return () => {
        box.removeEventListener('wheel', wheel);
        observer.disconnect();
      };
    },
    [move],
  );

  function drag(event: PointerEvent<HTMLDivElement>) {
    const active = pointers.current;
    if (!active.has(event.pointerId)) return;
    const before = gesture([...active.values()]);
    active.set(event.pointerId, point(event));
    const after = gesture([...active.values()]);
    move(before.distance ? after.distance / before.distance : 1, before, after);
  }

  return (
    <Dialog
      open
      onClose={close}
      fullScreen={mobile}
      fullWidth
      maxWidth="lg"
      aria-labelledby={titleId}
      slotProps={{ paper: { sx: { height: mobile ? '100%' : '88dvh', overflow: 'hidden' } } }}
      onKeyDown={(event) => {
        if (event.ctrlKey || event.metaKey || event.altKey || failed) return;
        switch (event.key) {
          case '+':
          case '=':
            move(1.5);
            break;
          case '-':
            move(1 / 1.5);
            break;
          case '0':
            setView(fit);
            break;
          case 'ArrowLeft':
            move(1, fit, { x: 48, y: 0 });
            break;
          case 'ArrowRight':
            move(1, fit, { x: -48, y: 0 });
            break;
          case 'ArrowUp':
            move(1, fit, { x: 0, y: 48 });
            break;
          case 'ArrowDown':
            move(1, fit, { x: 0, y: -48 });
            break;
          default:
            return;
        }
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <Stack direction="row" sx={{ alignItems: 'center', pl: 2, pr: 1, py: 0.75 }}>
        <Typography id={titleId} noWrap variant="subtitle2" sx={{ flex: 1 }} title={alt}>
          {alt}
        </Typography>
        {download && (
          <IconButton
            component="a"
            download
            href={download}
            title={t('files.download')}
            aria-label={t('files.download')}
          >
            <Download />
          </IconButton>
        )}
        <IconButton onClick={close} title={t('actions.close')} aria-label={t('actions.close')}>
          <Close />
        </IconButton>
      </Stack>
      <Box
        ref={attachStage}
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          bgcolor: '#101216',
          color: '#fff',
          touchAction: 'none',
          userSelect: 'none',
          cursor: view.scale > 1 ? 'grab' : 'zoom-in',
          '&:active': { cursor: 'grabbing' },
        }}
        onDoubleClick={(event) => (view.scale === 1 ? move(2, point(event)) : setView(fit))}
        onPointerDown={(event) => {
          if (event.button !== 0 || pointers.current.size >= 2) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          pointers.current.set(event.pointerId, point(event));
        }}
        onPointerMove={drag}
        onLostPointerCapture={(event) => pointers.current.delete(event.pointerId)}
      >
        {failed ? (
          <Typography role="alert">{t('support.previewFailed')}</Typography>
        ) : (
          <img
            ref={image}
            src={src}
            alt={alt}
            draggable={false}
            onError={() => setFailed(true)}
            style={{
              maxWidth: '100%',
              maxHeight: '100%',
              flexShrink: 0,
              transform: 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.scale + ')',
            }}
          />
        )}
      </Box>
      {!failed && (
        <Stack
          direction="row"
          sx={{ alignItems: 'center', justifyContent: 'center', gap: 1, py: 1 }}
        >
          <IconButton
            title={t('flows.zoomOut')}
            aria-label={t('flows.zoomOut')}
            disabled={view.scale === 1}
            onClick={() => move(1 / 1.5)}
          >
            <ZoomOut />
          </IconButton>
          <Typography
            variant="body2"
            role="status"
            sx={{ textAlign: 'center', minWidth: '5ch', fontVariantNumeric: 'tabular-nums' }}
          >
            {Math.round(view.scale * 100)}%
          </Typography>
          <IconButton
            title={t('flows.zoomIn')}
            aria-label={t('flows.zoomIn')}
            disabled={view.scale === maxZoom}
            onClick={() => move(1.5)}
          >
            <ZoomIn />
          </IconButton>
          <IconButton
            title={t('flows.fitView')}
            aria-label={t('flows.fitView')}
            onClick={() => setView(fit)}
          >
            <FitScreen />
          </IconButton>
        </Stack>
      )}
    </Dialog>
  );
}
