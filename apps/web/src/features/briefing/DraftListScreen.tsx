import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import type { BriefingDraft, Page } from '@studio-cockpit/schema';
import { createId } from '../../api/id.ts';
import { useFormat } from '../../i18n/format.ts';
import { Button, buttonClassName } from '../../ui/Button.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { ErrorState } from '../../ui/ErrorState.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';
import { showToast } from '../../ui/toast.ts';
import styles from './Briefing.module.css';
import { STEPS } from './briefingSteps.ts';
import {
  DRAFT_LIST_QUERY,
  draftListQuery,
  DRAFTS_KEY,
  isNotFound,
  putDraft,
  removeDraft,
} from './draftQueries.ts';
import { SHOOT_TYPE_LABEL_KEYS } from './fieldMessages.ts';
import { useDraftSync } from './useDraftSync.ts';

type DraftPage = Page<BriefingDraft>;

const LIST_KEY = draftListQuery(DRAFT_LIST_QUERY).queryKey;

function compareDrafts(left: BriefingDraft, right: BriefingDraft): number {
  return Date.parse(right.updatedAt) - Date.parse(left.updatedAt) || (left.id < right.id ? -1 : 1);
}

function withDraft(page: DraftPage | undefined, draft: BriefingDraft): DraftPage | undefined {
  if (page === undefined || page.items.some((item) => item.id === draft.id)) {
    return page;
  }
  return {
    ...page,
    items: [...page.items, draft].sort(compareDrafts),
    totalItems: page.totalItems + 1,
  };
}

function withoutDraft(page: DraftPage | undefined, draftId: string): DraftPage | undefined {
  if (page === undefined || !page.items.some((item) => item.id === draftId)) {
    return page;
  }
  return {
    ...page,
    items: page.items.filter((item) => item.id !== draftId),
    totalItems: page.totalItems - 1,
  };
}

export function DraftListScreen() {
  const { t } = useTranslation('briefing');
  const format = useFormat();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const notify = useDraftSync();
  const query = useQuery(draftListQuery(DRAFT_LIST_QUERY));

  const invalidate = () => queryClient.invalidateQueries({ queryKey: DRAFTS_KEY });

  const create = useMutation({
    mutationFn: async () => {
      const draftId = createId();
      await putDraft(draftId, { revision: 0, currentStep: 0, values: {} });
      return draftId;
    },
    onSuccess: async (draftId) => {
      notify({ draftId, revision: 1 });
      await navigate(`/briefing/${draftId}`);
      await invalidate();
    },
    onError: () => {
      showToast({ title: t('list.newFailed') });
    },
  });

  const restore = useMutation({
    scope: { id: 'briefing-drafts-list' },
    mutationFn: (draft: BriefingDraft) =>
      putDraft(draft.id, { revision: 0, currentStep: draft.currentStep, values: draft.values }),
    onMutate: (draft) => {
      queryClient.setQueryData<DraftPage>(LIST_KEY, (page) => withDraft(page, draft));
    },
    onSuccess: (_result, draft) => {
      notify({ draftId: draft.id, revision: 1 });
    },
    onError: (_error, draft) => {
      queryClient.setQueryData<DraftPage>(LIST_KEY, (page) => withoutDraft(page, draft.id));
      showToast({ title: t('list.restoreFailed') });
    },
    onSettled: invalidate,
  });

  const remove = useMutation({
    scope: { id: 'briefing-drafts-list' },
    mutationFn: async (draft: BriefingDraft) => {
      try {
        await removeDraft(draft.id);
      } catch (error) {
        if (!isNotFound(error)) {
          throw error;
        }
      }
    },
    onMutate: async (draft) => {
      await queryClient.cancelQueries({ queryKey: DRAFTS_KEY });
      queryClient.setQueryData<DraftPage>(LIST_KEY, (page) => withoutDraft(page, draft.id));
    },
    onSuccess: (_result, draft) => {
      notify({ draftId: draft.id, revision: draft.revision });
      showToast({ title: t('list.removed'), undo: () => restore.mutate(draft) });
    },
    onError: (_error, draft) => {
      queryClient.setQueryData<DraftPage>(LIST_KEY, (page) => withDraft(page, draft));
      showToast({ title: t('list.removeFailed') });
    },
    onSettled: invalidate,
  });

  let content;
  if (query.isPending) {
    content = <Skeleton label={t('list.loading')} lines={4} testId="briefing-list-loading" />;
  } else if (query.isError) {
    content = (
      <ErrorState
        title={t('list.errorTitle')}
        text={t('list.errorText')}
        onRetry={() => query.refetch()}
        testId="briefing-list-error"
        retryTestId="briefing-list-retry"
      />
    );
  } else if (query.data.items.length === 0) {
    content = (
      <EmptyState
        title={t('list.emptyTitle')}
        text={t('list.emptyText')}
        testId="briefing-list-empty"
      />
    );
  } else {
    const page = query.data;
    content = (
      <>
        <ul className={styles.draftList} data-testid="briefing-list">
          {page.items.map((draft) => {
            const title =
              draft.values.title === undefined || draft.values.title.trim() === ''
                ? t('list.untitled')
                : draft.values.title;
            const shootType = draft.values.shootType;
            return (
              <li
                key={draft.id}
                className={styles.draftItem}
                data-testid="briefing-draft-item"
                data-draft-id={draft.id}
              >
                <div className={styles.draftText}>
                  <p className={styles.draftTitle} data-testid="briefing-draft-title">
                    {title}
                  </p>
                  <p className={styles.description}>
                    {shootType === undefined
                      ? t('list.noShootType')
                      : t(SHOOT_TYPE_LABEL_KEYS[shootType])}
                  </p>
                  <p className={styles.description} data-testid="briefing-draft-step">
                    {t('list.step', {
                      step: Math.min(draft.currentStep, STEPS.length - 1) + 1,
                      total: STEPS.length,
                    })}
                  </p>
                  <p className={styles.description} data-testid="briefing-draft-updated">
                    {t('list.updated', { time: format.formatDateTime(draft.updatedAt) })}
                  </p>
                </div>
                <div className={styles.actions}>
                  <Link
                    to={`/briefing/${draft.id}`}
                    className={buttonClassName('primary')}
                    aria-label={t('list.continueLabel', { title })}
                    data-testid="briefing-draft-continue"
                  >
                    {t('list.continue')}
                  </Link>
                  <Button
                    onClick={() => remove.mutate(draft)}
                    aria-label={t('list.removeLabel', { title })}
                    data-testid="briefing-draft-remove"
                  >
                    {t('list.remove')}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
        {page.totalItems > page.items.length ? (
          <p className={styles.description} data-testid="briefing-list-more">
            {t('list.more', {
              formattedCount: format.formatNumber(page.totalItems),
              formattedShown: format.formatNumber(page.items.length),
            })}
          </p>
        ) : null}
      </>
    );
  }

  return (
    <div className={styles.screen}>
      <div className={styles.formHeader}>
        <h1 className={styles.title}>{t('list.title')}</h1>
        <Button
          variant="primary"
          disabled={create.isPending}
          onClick={() => create.mutate()}
          data-testid="briefing-new"
        >
          {t('list.new')}
        </Button>
      </div>
      {content}
    </div>
  );
}
