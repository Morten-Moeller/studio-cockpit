import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { BriefingDraft, type InvalidParam, type InvalidParamCode } from '@studio-cockpit/schema';
import { useFormat } from '../../i18n/format.ts';
import { Button } from '../../ui/Button.tsx';
import { showToast } from '../../ui/toast.ts';
import styles from './Briefing.module.css';
import { fieldId, type StepFieldsProps } from './BriefingField.tsx';
import { BriefingStepper } from './BriefingStepper.tsx';
import {
  checkStep,
  fieldOfParam,
  fieldsOfStep,
  REVIEW_STEP,
  STEPS,
  stepOfField,
  type FieldName,
} from './briefingSteps.ts';
import { ConflictNotice } from './ConflictNotice.tsx';
import { CustomerStep } from './CustomerStep.tsx';
import { DetailsStep } from './DetailsStep.tsx';
import { draftQuery, DRAFTS_KEY, isNotFound } from './draftQueries.ts';
import { ErrorSummary, type SummaryItem } from './ErrorSummary.tsx';
import { errorMessage, FIELD_LABEL_KEYS, STEP_LABEL_KEYS } from './fieldMessages.ts';
import { fromRawValues, toRawValues, type RawValues } from './formValues.ts';
import { LeaveDialog } from './LeaveDialog.tsx';
import { ReviewStep } from './ReviewStep.tsx';
import { ScheduleStep } from './ScheduleStep.tsx';
import { ShootTypeStep } from './ShootTypeStep.tsx';
import { submitDraft } from './submitDraft.ts';
import { useDraftAutosave } from './useDraftAutosave.ts';
import { useDraftSync } from './useDraftSync.ts';
import { useLeaveGuard } from './useLeaveGuard.ts';

type FieldCodes = Partial<Record<FieldName, InvalidParamCode>>;

type SubmitState = 'idle' | 'submitting' | 'failed';

const ENTRY_STEPS = [0, 1, 2, 3];

function clampStep(step: number): number {
  return Math.min(Math.max(step, 0), REVIEW_STEP);
}

function decimalSeparatorOf(language: string): string {
  return language.startsWith('de') ? ',' : '.';
}

function localErrorsOf(errors: readonly InvalidParam[], fields: readonly FieldName[]) {
  return errors.filter((error) => fields.some((field) => field === error.name));
}

interface BriefingFormProps {
  draft: BriefingDraft;
}

export function BriefingForm({ draft }: BriefingFormProps) {
  const { t, i18n } = useTranslation('briefing');
  const format = useFormat();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const notify = useDraftSync();
  const decimalSeparator = decimalSeparatorOf(i18n.language);
  const draftId = draft.id;
  const [raw, setRaw] = useState<RawValues>(() => toRawValues(draft.values, decimalSeparator));
  const [step, setStep] = useState(() => clampStep(draft.currentStep));
  const [maxVisited, setMaxVisited] = useState(() => clampStep(draft.currentStep));
  const [fieldCodes, setFieldCodes] = useState<FieldCodes>({});
  const [summary, setSummary] = useState<InvalidParam[] | null>(null);
  const [summaryFocus, setSummaryFocus] = useState(0);
  const [headingFocus, setHeadingFocus] = useState(0);
  const [focusRequest, setFocusRequest] = useState<{ field: FieldName; count: number } | null>(
    null,
  );
  const [submitState, setSubmitState] = useState<SubmitState>('idle');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const converted = useMemo(() => fromRawValues(raw), [raw]);
  const hasLocalErrors = converted.errors.length > 0;
  const hasLocalErrorsRef = useRef(hasLocalErrors);

  const autosave = useDraftAutosave({
    draft,
    onSaved: (revision) => notify({ draftId, revision }),
  });

  const guard = useLeaveGuard({
    status: autosave.status,
    hasLocalErrors,
    flush: autosave.flush,
  });

  useEffect(() => {
    hasLocalErrorsRef.current = hasLocalErrors;
  }, [hasLocalErrors]);

  useEffect(() => {
    const detailKey = JSON.stringify(draftQuery(draftId).queryKey);
    return queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated' || event.action.type !== 'success') {
        return;
      }
      if (JSON.stringify(event.query.queryKey) !== detailKey) {
        return;
      }
      const next = BriefingDraft.safeParse(event.query.state.data);
      if (
        !next.success ||
        next.data.revision <= autosave.revision() ||
        !autosave.isIdle() ||
        hasLocalErrorsRef.current
      ) {
        return;
      }
      setRaw(toRawValues(next.data.values, decimalSeparator));
      autosave.adopt(next.data);
    });
  }, [autosave, decimalSeparator, draftId, queryClient]);

  useEffect(() => {
    if (headingFocus > 0) {
      headingRef.current?.focus();
    }
  }, [headingFocus]);

  useEffect(() => {
    if (focusRequest === null) {
      return;
    }
    const element = document.getElementById(fieldId(focusRequest.field));
    element?.focus();
  }, [focusRequest]);

  const codeOf = useCallback(
    (field: FieldName): InvalidParamCode | undefined =>
      converted.errors.find((error) => error.name === field)?.code ?? fieldCodes[field],
    [converted.errors, fieldCodes],
  );

  const errorOf = useCallback(
    (field: FieldName): string | undefined => {
      const code = codeOf(field);
      return code === undefined ? undefined : errorMessage(t, format, field, code);
    },
    [codeOf, format, t],
  );

  function payload(nextStep = step, values = converted.values) {
    return { currentStep: nextStep, values };
  }

  function showErrors(params: readonly InvalidParam[], jump: boolean) {
    const codes: FieldCodes = {};
    for (const param of params) {
      const field = fieldOfParam(param.name, converted.values);
      if (field !== undefined) {
        codes[field] ??= param.code;
      }
    }
    setFieldCodes((previous) => ({ ...previous, ...codes }));
    setSummary([...params]);
    setSummaryFocus((count) => count + 1);
    if (!jump) {
      return;
    }
    const firstField = params
      .map((param) => fieldOfParam(param.name, converted.values))
      .find((field) => field !== undefined);
    if (firstField !== undefined) {
      const target = stepOfField(firstField);
      setStep(target);
      setMaxVisited((visited) => Math.max(visited, target));
    }
  }

  function goTo(target: number) {
    setStep(target);
    setMaxVisited((visited) => Math.max(visited, target));
    setSummary(null);
    setHeadingFocus((count) => count + 1);
    void autosave.saveNow(payload(target));
  }

  function errorsOfStep(index: number): InvalidParam[] {
    const fields = fieldsOfStep(index, converted.values);
    const local = localErrorsOf(converted.errors, fields);
    const checked = checkStep(index, converted.values).filter(
      (param) => !local.some((error) => error.name === fieldOfParam(param.name, converted.values)),
    );
    return [...local, ...checked];
  }

  function next() {
    const errors = errorsOfStep(step);
    if (errors.length > 0) {
      showErrors(errors, false);
      return;
    }
    goTo(step + 1);
  }

  async function submit() {
    const errors = ENTRY_STEPS.flatMap((index) => errorsOfStep(index));
    if (errors.length > 0) {
      showErrors(errors, true);
      return;
    }
    setSubmitState('submitting');
    const saved = await autosave.saveNow(payload());
    if (!saved) {
      setSubmitState('failed');
      return;
    }
    try {
      const result = await submitDraft(draftId);
      if (result.kind === 'invalid') {
        setSubmitState('idle');
        showErrors(result.invalidParams, true);
        return;
      }
      notify({ draftId, revision: autosave.revision() });
      showToast({ title: t('form.submitted') });
      await navigate(`/auftraege/${result.orderId}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['orders'] }),
        queryClient.invalidateQueries({ queryKey: ['customers'] }),
        queryClient.invalidateQueries({ queryKey: DRAFTS_KEY }),
      ]);
    } catch (error) {
      setSubmitState('failed');
      if (isNotFound(error)) {
        await queryClient.invalidateQueries({ queryKey: DRAFTS_KEY });
      }
    }
  }

  function change(field: FieldName, value: string) {
    const nextRaw = { ...raw, [field]: value };
    const nextValues = fromRawValues(nextRaw);
    setRaw(nextRaw);
    autosave.schedule(payload(step, nextValues.values));
    if (fieldCodes[field] === undefined && summary === null) {
      return;
    }
    const fieldStep = stepOfField(field);
    const local = nextValues.errors.find((error) => error.name === field);
    const checked = checkStep(fieldStep, nextValues.values).find(
      (param) => fieldOfParam(param.name, nextValues.values) === field,
    );
    const code = local?.code ?? checked?.code;
    setFieldCodes((previous) => {
      const nextCodes = { ...previous };
      Reflect.deleteProperty(nextCodes, field);
      return code === undefined ? nextCodes : { ...nextCodes, [field]: code };
    });
    if (code === undefined) {
      setSummary((previous) => {
        const remaining =
          previous?.filter((param) => fieldOfParam(param.name, nextValues.values) !== field) ??
          null;
        return remaining === null || remaining.length === 0 ? null : remaining;
      });
    }
  }

  function selectSummaryField(field: FieldName) {
    const target = stepOfField(field);
    if (target !== step) {
      setStep(target);
      setMaxVisited((visited) => Math.max(visited, target));
      void autosave.saveNow(payload(target));
    }
    setFocusRequest((previous) => ({ field, count: (previous?.count ?? 0) + 1 }));
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitState === 'submitting') {
      return;
    }
    if (step === REVIEW_STEP) {
      void submit();
    } else {
      next();
    }
  }

  function loadOther() {
    const other = autosave.conflictDraft;
    if (other === null) {
      return;
    }
    setRaw(toRawValues(other.values, decimalSeparator));
    autosave.adopt(other);
  }

  const summaryItems = (summary ?? []).flatMap<SummaryItem>((param, index) => {
    const field = fieldOfParam(param.name, converted.values);
    const message = errorMessage(t, format, field, param.code);
    if (field === undefined) {
      return [{ key: `${param.name}-${String(index)}`, field, text: message }];
    }
    return [
      {
        key: `${field}-${String(index)}`,
        field,
        text: t('summary.item', { label: t(FIELD_LABEL_KEYS[field]), message }),
      },
    ];
  });

  const stepKey = STEPS[step] ?? STEPS[0];
  const fieldsProps: StepFieldsProps = { raw, onChange: change, errorOf };
  const isSubmitting = submitState === 'submitting';

  let saveText = t('save.saved');
  if (autosave.status === 'pending' || autosave.status === 'saving') {
    saveText = t('save.saving');
  } else if (autosave.status !== 'saved' || hasLocalErrors) {
    saveText = t('save.failed');
  }

  let content;
  switch (stepKey) {
    case 'shootType':
      content = <ShootTypeStep {...fieldsProps} />;
      break;
    case 'customer':
      content = <CustomerStep {...fieldsProps} />;
      break;
    case 'schedule':
      content = <ScheduleStep {...fieldsProps} />;
      break;
    case 'details':
      content = <DetailsStep {...fieldsProps} />;
      break;
    default:
      content = <ReviewStep values={converted.values} onEdit={goTo} />;
  }

  return (
    <div className={styles.form} data-testid="briefing-form">
      <div className={styles.formHeader}>
        <h1 className={styles.title}>{t('list.title')}</h1>
        <div className={styles.saveStatus}>
          <p role="status" className={styles.saveText} data-testid="briefing-save-status">
            {saveText}
          </p>
          {autosave.status === 'failed' ? (
            <Button onClick={() => void autosave.flush()} data-testid="briefing-save-retry">
              {t('save.retry')}
            </Button>
          ) : null}
        </div>
      </div>
      <BriefingStepper current={step} maxVisited={maxVisited} onSelect={goTo} />
      {autosave.status === 'conflict' ? (
        <ConflictNotice
          isReady={autosave.conflictDraft !== null}
          onLoad={loadOther}
          onKeep={() => void autosave.keepOwn()}
        />
      ) : null}
      <form className={styles.steps} noValidate onSubmit={onSubmit}>
        {summary === null || summaryItems.length === 0 ? null : (
          <ErrorSummary
            items={summaryItems}
            focusCount={summaryFocus}
            onSelect={selectSummaryField}
          />
        )}
        <h2
          ref={headingRef}
          tabIndex={-1}
          className={styles.stepHeading}
          data-testid="briefing-step-heading"
        >
          {t(STEP_LABEL_KEYS[stepKey])}
        </h2>
        <div className={styles.fields}>{content}</div>
        {submitState === 'failed' ? (
          <p role="alert" className={styles.error} data-testid="briefing-submit-error">
            {t('form.submitFailed')}
          </p>
        ) : null}
        <div className={styles.actions}>
          {step > 0 ? (
            <Button onClick={() => goTo(step - 1)} data-testid="briefing-back">
              {t('form.back')}
            </Button>
          ) : null}
          {step === REVIEW_STEP ? (
            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              data-testid="briefing-submit"
            >
              {t('form.submit')}
            </Button>
          ) : (
            <Button type="submit" variant="primary" data-testid="briefing-next">
              {t('form.next')}
            </Button>
          )}
        </div>
      </form>
      <LeaveDialog open={guard.isAsking} onStay={guard.stay} onLeave={guard.leave} />
    </div>
  );
}
