import { useNavigate } from 'react-router-dom';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import PaidIcon from '@mui/icons-material/Paid';
import { useTranslation } from 'react-i18next';
import { operationId } from '../../utils/operationId';
import { apiFetch } from '../../services/api';
import PageHeader from '../../components/PageHeader';
import { useModuleDocs } from '../../context/ModuleDocsContext';
import {
  ConnectionSelect,
  ConnectionMultiSelect,
  NoConnectionsNotice,
} from '../../components/ConnectionSelect';
import UserPicker from '../../components/UserPicker';
import DataTable, { type Column } from '../../components/DataTable';
import { useConnections } from '../../context/ConnectionsContext';
import type { ModuleEntry } from '../../registry/modules';
import { formatDateTime } from '../../utils/format';
import { localizedErrorMessage } from '../../utils/errors';

/**
 * VIP subscription row.
 * @interface VipRow
 * @property {number} id - Subscription id.
 * @property {number} telegram_id - Subscriber Telegram id.
 * @property {number} channel_id - Protected channel id.
 * @property {string} expires_at - Expiry timestamp.
 * @property {number} is_active - Active flag.
 */
interface VipRow {
  id: string;
  telegram_id: number;
  channel_id: number;
  expires_at: string;
  is_active: number;
}

/**
 * Monetization page: paid media paywall sender, VIP subscription grants and
 * the subscription table, plus the two module configuration cards.
 * @param {object} props - Component props.
 * @param {number} props.botId - Active bot id.
 * @param {ModuleEntry} props.module - Paid media catalog entry.
 * @returns {React.ReactElement} The page.
 */
export default function MonetizationPage({
  botId,
  module,
}: {
  botId: string;
  module: ModuleEntry;
}): React.ReactElement {
  const { t } = useTranslation();
  const { connections, loading: connectionsLoading } = useConnections();
  const navigate = useNavigate();
  const tab = module.key === 'vip-subs' ? 1 : 0;
  const setTab = (value: number) =>
    navigate('/bots/' + botId + '/m/' + (value === 1 ? 'vip-subs' : 'paid-media'));
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [sendingPaid, setSendingPaid] = useState(false);
  const { openDocs } = useModuleDocs();
  const [vip, setVip] = useState<VipRow[]>([]);

  const batchKey = 'studio-delivery/paid/' + botId;
  const emptyForm = {
    chatIds: [] as string[],
    mediaType: 'photo',
    mediaUrl: '',
    caption: '',
    starCount: 25,
  };
  type Batch = {
    form: typeof emptyForm;
    targets: { id: string; requestId: string; sent: boolean }[];
  };
  const [batch, setBatch] = useState<Batch | null>(() =>
    JSON.parse(sessionStorage.getItem(batchKey) ?? 'null'),
  );
  const [mediaForm, setMediaForm] = useState(batch?.form ?? emptyForm);
  function remember(next: Batch | null) {
    if (next) sessionStorage.setItem(batchKey, JSON.stringify(next));
    else sessionStorage.removeItem(batchKey);
    setBatch(next);
  }
  const targetName = (id: string) =>
    connections.find((c) => (c.chat_id ?? c.chatId) === id)?.title ?? id;
  const [vipForm, setVipForm] = useState({
    telegramId: '',
    channelChatId: '',
    periodDays: 30,
    starPrice: 50,
  });

  useEffect(() => {
    apiFetch<VipRow[]>(`/api/bots/${botId}/monetization/vip`)
      .then(setVip)
      .catch(() => undefined);
  }, [botId]);

  /**
   * Sends a Stars-locked paid media message to every selected chat.
   * @returns {void}
   */
  async function sendPaidMedia(): Promise<void> {
    if (sendingPaid || !mediaForm.chatIds.length) return;
    setSendingPaid(true);
    setError(null);
    setStatus(null);
    let current = batch ?? {
      form: mediaForm,
      targets: mediaForm.chatIds.map((id) => ({ id, requestId: operationId(), sent: false })),
    };
    remember(current);
    try {
      for (const target of current.targets.filter((target) => !target.sent)) {
        try {
          const { mediaType, mediaUrl, caption, starCount } = current.form;
          await apiFetch(`/api/bots/${botId}/monetization/paid-media/send`, {
            method: 'POST',
            body: JSON.stringify({
              chatId: target.id,
              requestId: target.requestId,
              mediaType,
              mediaUrl,
              caption,
              starCount,
            }),
          });
        } catch (err) {
          setError(targetName(target.id) + ' · ' + localizedErrorMessage(err));
          return;
        }
        current = {
          ...current,
          targets: current.targets.map((row) =>
            row.id === target.id ? { ...row, sent: true } : row,
          ),
        };
        remember(current);
      }
      remember(null);
      setStatus(t('monetization.paidMediaSent'));
    } finally {
      setSendingPaid(false);
    }
  }

  /**
   * Grants a VIP subscription invite link.
   * @returns {void}
   */
  function grantVip(): void {
    setError(null);
    setStatus(null);
    if (!/^-?\d+$/.test(vipForm.channelChatId)) {
      setError(t('monetization.vipNeedsNumericChannel'));
      return;
    }
    apiFetch(`/api/bots/${botId}/monetization/vip/grant`, {
      method: 'POST',
      body: JSON.stringify({
        telegramId: Number(vipForm.telegramId),
        channelChatId: Number(vipForm.channelChatId),
        periodDays: Number(vipForm.periodDays),
        starPrice: Number(vipForm.starPrice),
      }),
    })
      .then(() => setStatus(t('monetization.vipInviteSent')))
      .catch((err: Error) => setError(localizedErrorMessage(err)));
  }

  return (
    <Box>
      <PageHeader
        title={t('monetization.title')}
        subtitle={t('monetization.subtitle')}
        onDocs={() => openDocs(module)}
      />
      {status && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {status}
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Tabs
        value={tab}
        onChange={(_event, value: number) => setTab(value)}
        sx={{ mb: 2 }}
        aria-label={t('monetization.sectionsAria')}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
      >
        <Tab label={t('monetization.tabPaidMedia')} />
        <Tab label={t('monetization.tabVip')} />
      </Tabs>

      {tab === 0 && (
        <Stack spacing={2}>
          {!connectionsLoading && connections.length === 0 && <NoConnectionsNotice />}
          <Card>
            <CardContent>
              <Stack spacing={2} sx={{ maxWidth: 520 }}>
                <Typography
                  variant="body2"
                  sx={{
                    color: 'text.secondary',
                  }}
                >
                  {module.description}
                </Typography>
                <Box
                  component="fieldset"
                  disabled={Boolean(batch) || sendingPaid}
                  inert={Boolean(batch) || sendingPaid}
                  sx={{ border: 0, p: 0, m: 0, display: 'grid', gap: 2 }}
                >
                  <ConnectionMultiSelect
                    label={t('monetization.targetChat')}
                    value={mediaForm.chatIds}
                    onChange={(chatIds) => setMediaForm({ ...mediaForm, chatIds })}
                    helperText={t('monetization.targetChatHelp')}
                  />
                  <TextField
                    select
                    label={t('monetization.mediaType')}
                    size="small"
                    value={mediaForm.mediaType}
                    onChange={(event) =>
                      setMediaForm({ ...mediaForm, mediaType: event.target.value })
                    }
                  >
                    <MenuItem value="photo">{t('monetization.photo')}</MenuItem>
                    <MenuItem value="video">{t('monetization.video')}</MenuItem>
                  </TextField>
                  <TextField
                    label={t('monetization.mediaUrl')}
                    size="small"
                    value={mediaForm.mediaUrl}
                    onChange={(event) =>
                      setMediaForm({ ...mediaForm, mediaUrl: event.target.value })
                    }
                  />
                  <TextField
                    label={t('monetization.caption')}
                    size="small"
                    multiline
                    minRows={2}
                    value={mediaForm.caption}
                    onChange={(event) =>
                      setMediaForm({ ...mediaForm, caption: event.target.value })
                    }
                  />
                  <TextField
                    label={t('monetization.priceStars')}
                    type="number"
                    size="small"
                    value={mediaForm.starCount}
                    onChange={(event) =>
                      setMediaForm({ ...mediaForm, starCount: Number(event.target.value) })
                    }
                  />
                </Box>
                <Box>
                  {batch && (
                    <ul>
                      {batch.targets.map((row) => (
                        <li key={row.id}>
                          {targetName(row.id)} · {t(row.sent ? 'ux.sent' : 'ux.waiting')}
                        </li>
                      ))}
                    </ul>
                  )}
                  {mediaForm.chatIds.length > 0 && (
                    <Typography>
                      {t('ux.paidSummary', {
                        names: mediaForm.chatIds
                          .map(
                            (id) =>
                              connections.find((c) => (c.chat_id ?? c.chatId) === id)?.title ?? id,
                          )
                          .join(', '),
                        price: mediaForm.starCount,
                      })}
                    </Typography>
                  )}
                  <Button
                    variant="contained"
                    startIcon={<PaidIcon />}
                    onClick={sendPaidMedia}
                    disabled={sendingPaid || mediaForm.chatIds.length === 0}
                  >
                    {sendingPaid
                      ? t('common.saving')
                      : t(batch ? 'ux.retryRemaining' : 'monetization.sendPaidMedia')}
                  </Button>
                  {batch && !sendingPaid && (
                    <Button
                      onClick={() => {
                        remember(null);
                        setError(null);
                      }}
                    >
                      {t('ux.endBatch')}
                    </Button>
                  )}
                </Box>
              </Stack>
            </CardContent>
          </Card>
        </Stack>
      )}

      {tab === 1 && (
        <Stack spacing={2}>
          {!connectionsLoading && (
            <NoConnectionsNotice
              typeLabel={connections.length === 0 ? undefined : t('connections.typeChannel')}
            />
          )}
          <Card>
            <CardContent>
              <Stack spacing={2} sx={{ maxWidth: 520 }}>
                <UserPicker
                  botId={botId}
                  value={vipForm.telegramId}
                  onChange={(telegramId) =>
                    setVipForm({ ...vipForm, telegramId: String(telegramId) })
                  }
                  label={t('monetization.subscriberId')}
                />
                <ConnectionSelect
                  label={t('monetization.channel')}
                  types={['channel']}
                  value={vipForm.channelChatId}
                  onChange={(value) => setVipForm({ ...vipForm, channelChatId: value })}
                  helperText={t('monetization.channelHelp')}
                />
                <Stack direction="row" spacing={2}>
                  <TextField
                    label={t('monetization.periodDays')}
                    type="number"
                    size="small"
                    value={vipForm.periodDays}
                    onChange={(event) =>
                      setVipForm({ ...vipForm, periodDays: Number(event.target.value) })
                    }
                  />
                  <TextField
                    label={t('monetization.priceStars')}
                    type="number"
                    size="small"
                    value={vipForm.starPrice}
                    onChange={(event) =>
                      setVipForm({ ...vipForm, starPrice: Number(event.target.value) })
                    }
                  />
                </Stack>
                <Box>
                  <Button variant="contained" onClick={grantVip}>
                    {t('monetization.grantSubscription')}
                  </Button>
                </Box>
              </Stack>
            </CardContent>
          </Card>

          <Card sx={{ p: 1 }}>
            <DataTable<VipRow>
              rows={vip}
              columns={
                [
                  {
                    id: 'telegram_id',
                    label: t('monetization.subscriber'),
                    align: 'right',
                  },
                  { id: 'channel_id', label: t('monetization.channel'), align: 'right' },
                  {
                    id: 'expires_at',
                    label: t('monetization.expires'),
                    render: (row) => formatDateTime(row.expires_at),
                  },
                  {
                    id: 'is_active',
                    label: t('monetization.state'),
                    render: (row) => (
                      <Chip
                        size="small"
                        color={row.is_active ? 'success' : 'default'}
                        label={row.is_active ? t('status.active') : t('monetization.expired')}
                      />
                    ),
                  },
                ] satisfies Column<VipRow>[]
              }
              keyField="id"
              ariaLabel={t('monetization.vipRecordsAria')}
            />
          </Card>
        </Stack>
      )}
    </Box>
  );
}
