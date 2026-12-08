import { createToaster } from '@ui-sdk/react/toast';

export const TOAST_DURATION = 6000;

export const toaster = createToaster({ duration: TOAST_DURATION });

export interface ToastInput {
  title: string;
  description?: string;
  undo?: () => void;
}

export function showToast({ title, description, undo }: ToastInput): string {
  return toaster({
    title,
    ...(description === undefined ? {} : { description }),
    ...(undo === undefined ? {} : { action: { label: '', onAction: () => undo() } }),
  });
}
