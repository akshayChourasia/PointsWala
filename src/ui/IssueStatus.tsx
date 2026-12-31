import type { Issue } from '@/domain/types';
import { useI18n } from '@/i18n';
import { cx } from './kit';

export function IssueStatus({ issue }: { issue: Issue }) {
  const { t } = useI18n();
  return (
    <span className={cx('shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold text-white', issue.resolvedAt ? 'bg-[#4c6e3c]' : 'bg-wait')}>
      {issue.resolvedAt ? t.support.resolved : t.support.open}
    </span>
  );
}
