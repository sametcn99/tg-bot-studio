import React, { useState } from 'react';
import { Alert, Button, Card, CardContent, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useBots } from '../context/BotContext';
import { useApi } from '../hooks/useApi';

export default function OnboardingChecklist({ onAdd }: { onAdd: () => void }) {
  const { t } = useTranslation();
  const { activeBot } = useBots();
  const security = useApi<{ isDefaultMasterKey: boolean }>('/api/auth/security-status');
  const dismissKey = activeBot ? 'studio-guide-dismissed-' + activeBot.id : 'onboarding_dismissed';
  const [dismissedKey, setDismissedKey] = useState('');
  const dismissed = dismissedKey === dismissKey || localStorage.getItem(dismissKey) === '1';
  const rule = activeBot && localStorage.getItem('studio-first-rule-' + activeBot.id);
  const finished = activeBot && localStorage.getItem('studio-first-reply-tested-' + activeBot.id);
  return (
    <Stack spacing={1.5} sx={{ mb: 2 }}>
      {security.data?.isDefaultMasterKey && (
        <Alert
          severity="warning"
          action={
            <Button component={Link} to="/security">
              {t('onboarding.actionRotate')}
            </Button>
          }
        >
          {t('onboarding.stepKey')}
        </Alert>
      )}
      {!finished && !dismissed && (
        <Card component="section" aria-label={t('onboarding.title')}>
          <CardContent>
            <Stack spacing={1.5} sx={{ alignItems: 'flex-start' }}>
              <Stack
                direction="row"
                sx={{ width: '100%', alignItems: 'center', justifyContent: 'space-between' }}
              >
                <Typography variant="h6" component="h2">
                  {t('onboarding.title')}
                </Typography>
                <Button
                  size="small"
                  onClick={() => {
                    localStorage.setItem(dismissKey, '1');
                    setDismissedKey(dismissKey);
                  }}
                >
                  {t('onboarding.dismiss')}
                </Button>
              </Stack>
              <Typography>
                {activeBot ? t('guide.connected', { name: activeBot.name }) : t('guide.firstStep')}
              </Typography>
              {activeBot ? (
                <Button
                  component={Link}
                  to={`/bots/${activeBot.id}/reply${rule ? '?rule=' + encodeURIComponent(rule) : ''}`}
                  variant="contained"
                >
                  {t(rule ? 'guide.retest' : 'guide.reply')}
                </Button>
              ) : (
                <Button variant="contained" onClick={onAdd}>
                  {t('bots.addTitle')}
                </Button>
              )}
            </Stack>
          </CardContent>
        </Card>
      )}
    </Stack>
  );
}
