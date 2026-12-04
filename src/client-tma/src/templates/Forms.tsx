import React, { useState } from 'react';
import { tmaFetch } from '../api';
import { haptic, isInsideTelegram } from '../sdk/telegram';
import { createT } from '../i18n';
import type { TmaAppConfig } from '../App';

/**
 * Dynamic form field definition from the Forms template config.
 * @interface FormField
 * @property {string} label - Field label shown to the user.
 * @property {'text'|'phone'|'file'|'select'} type - Input type.
 * @property {boolean} [required] - Whether the field must be filled.
 * @property {string[]} [options] - Choices for select fields.
 */
interface FormField {
  id: string;
  label: string;
  type: 'text' | 'phone' | 'file' | 'select';
  required?: boolean;
  options?: string[];
}

/**
 * Dynamic Forms & Lead Capture template. Renders configured custom fields
 * (text, phone, file link, multiple choice) and records submissions in the
 * studio for CSV export.
 * @param {object} props - Component props.
 * @param {TmaAppConfig} props.config - Loaded app configuration.
 * @returns {React.ReactElement} The form view.
 */
export default function Forms({ config }: { config: TmaAppConfig }): React.ReactElement {
  const t = createT(config.config);
  const fields = (config.config.fields as FormField[]) ?? [];
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /**
   * Submits the completed form.
   * @returns {Promise<void>} Resolves after the server acknowledged.
   */
  async function submit(): Promise<void> {
    for (const field of fields) {
      if (field.required && !answers[field.id]?.trim()) {
        setStatus(t('forms.fieldRequired', '"{field}" is required.', { field: field.label }));
        return;
      }
    }
    setBusy(true);
    setStatus(null);
    try {
      // Keep the historical label-keyed payload for forms with distinct
      // labels; duplicate labels require field IDs to preserve every answer.
      const labelsAreUnique = new Set(fields.map((field) => field.label)).size === fields.length;
      await tmaFetch(`/api/tma/${config.slug}/form-submit`, {
        method: 'POST',
        body: JSON.stringify({
          answers: Object.fromEntries(
            fields.map((f) => [labelsAreUnique ? f.label : f.id, answers[f.id] ?? '']),
          ),
          fields: fields.map((f) => ({ id: f.id, label: f.label, value: answers[f.id] ?? '' })),
        }),
      });
      haptic('medium');
      setAnswers({});
      setStatus(t('forms.submitted', 'Submission received. Thank you.'));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : t('forms.failed', 'Submission failed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {fields.map((field) => (
          <div key={field.id} className="field">
            <label htmlFor={field.id}>
              {field.label}
              {field.required ? ' *' : ''}
            </label>
            {field.type === 'select' ? (
              <select
                id={field.id}
                required={field.required}
                value={answers[field.id] ?? ''}
                onChange={(event) =>
                  setAnswers((current) => ({ ...current, [field.id]: event.target.value }))
                }
              >
                <option value="">{t('forms.selectOption', 'Select an option')}</option>
                {(field.options ?? []).map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id={field.id}
                required={field.required}
                type={field.type === 'phone' ? 'tel' : 'text'}
                placeholder={
                  field.type === 'file'
                    ? t('forms.filePlaceholder', 'Paste a file link (https://...)')
                    : undefined
                }
                value={answers[field.id] ?? ''}
                onChange={(event) =>
                  setAnswers((current) => ({ ...current, [field.id]: event.target.value }))
                }
              />
            )}
          </div>
        ))}
        {fields.length === 0 && (
          <div className="muted">{t('forms.noFields', 'No fields configured yet.')}</div>
        )}
      </div>
      <button
        className="primary"
        onClick={() => void submit()}
        disabled={busy || fields.length === 0 || !isInsideTelegram()}
      >
        {busy ? t('common.submitting', 'Submitting...') : t('forms.submit', 'Submit')}
      </button>
      {status && (
        <div className="success-text" role="status" aria-live="polite">
          {status}
        </div>
      )}
    </>
  );
}
