import { format as fnsFormat, formatDistanceToNow, formatDistanceToNowStrict, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

export function formatDateShort(date) {
  if (!date) return '—';
  const d = typeof date === 'string' ? parseISO(date) : new Date(date);
  return fnsFormat(d, 'dd/MM/yyyy', { locale: fr });
}

export function formatDateLong(date) {
  if (!date) return '—';
  const d = typeof date === 'string' ? parseISO(date) : new Date(date);
  return fnsFormat(d, 'EEEE d MMMM yyyy', { locale: fr });
}

export function formatDateRelative(date) {
  if (!date) return '—';
  const d = typeof date === 'string' ? parseISO(date) : new Date(date);
  return formatDistanceToNow(d, { addSuffix: true, locale: fr });
}

export function formatRelativeTime(dateInput) {
  if (!dateInput) return '—';
  try {
    const d = typeof dateInput === 'string' ? parseISO(dateInput) : dateInput;
    return formatDistanceToNowStrict(d, {
      locale: fr,
      addSuffix: true,
    });
  } catch (e) {
    return '—';
  }
}
