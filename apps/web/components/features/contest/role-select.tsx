import { TEAM_ROLES } from '@voyage/shared';
import { useTranslations } from 'next-intl';

export function RoleSelect({ value = 'SPEAKER' }: { value?: string }) {
  const t = useTranslations('contest');
  return (
    <label className="grid gap-1 text-sm font-medium">
      <span>{t('yourRole')}</span>
      <select name="role" defaultValue={value} className="field">
        {TEAM_ROLES.map((role) => (
          <option key={role} value={role}>
            {t(`role.${role}`)}
          </option>
        ))}
      </select>
    </label>
  );
}
