import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../../../i18n/format.ts';
import styles from './NetworkSimulatorWidget.module.css';
import { ResetDemoDialog } from './ResetDemoDialog.tsx';
import { ERROR_RATE_STEPS_PERCENT, LATENCY_STEPS_MS, settingOptions } from './settingOptions.ts';
import { useNetworkSettings } from './useNetworkSettings.ts';

export default function NetworkSimulatorWidget() {
  const { t } = useTranslation('widgets/network-simulator');
  const { formatNumber } = useFormat();
  const { settings, update } = useNetworkSettings();
  const latencyId = useId();
  const errorRateId = useId();
  const offlineId = useId();

  return (
    <div className={styles.panel} data-testid="widget-network-simulator-panel">
      <div className={styles.field}>
        <label htmlFor={latencyId} className={styles.label}>
          {t('latency.label')}
        </label>
        <select
          id={latencyId}
          className={styles.select}
          value={settings.latencyMs}
          data-testid="widget-network-simulator-latency"
          onChange={(event) => update({ latencyMs: Number(event.target.value) })}
        >
          {settingOptions(LATENCY_STEPS_MS, settings.latencyMs).map((value) => (
            <option key={value} value={value}>
              {t('latency.value', { value: formatNumber(value) })}
            </option>
          ))}
        </select>
      </div>
      <div className={styles.field}>
        <label htmlFor={errorRateId} className={styles.label}>
          {t('errorRate.label')}
        </label>
        <select
          id={errorRateId}
          className={styles.select}
          value={settings.errorRatePercent}
          data-testid="widget-network-simulator-error-rate"
          onChange={(event) => update({ errorRatePercent: Number(event.target.value) })}
        >
          {settingOptions(ERROR_RATE_STEPS_PERCENT, settings.errorRatePercent).map((value) => (
            <option key={value} value={value}>
              {t('errorRate.value', { value: formatNumber(value) })}
            </option>
          ))}
        </select>
      </div>
      <div className={styles.switchField}>
        <input
          id={offlineId}
          type="checkbox"
          role="switch"
          className={styles.switch}
          checked={settings.offline}
          aria-checked={settings.offline}
          data-testid="widget-network-simulator-offline"
          onChange={(event) => update({ offline: event.target.checked })}
        />
        <label htmlFor={offlineId} className={styles.label}>
          {t('offline.label')}
        </label>
      </div>
      <div className={styles.actions}>
        <ResetDemoDialog />
      </div>
    </div>
  );
}
