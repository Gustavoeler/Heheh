import { Position, PositionGroup } from '../types/game';

export function formatMoneyM(valueM: number): string {
  return `R$ ${Math.round(valueM)}M`;
}

export function formatTimerSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getPositionGroup(pos: Position): PositionGroup {
  if (pos === 'GOL') return 'GOL';
  if (pos === 'ZAG' || pos === 'LD' || pos === 'LE') return 'DEF';
  if (pos === 'VOL' || pos === 'MC' || pos === 'MEI') return 'MEI';
  return 'ATA';
}

export function getPositionBadgeColor(pos: Position): string {
  const group = getPositionGroup(pos);
  switch (group) {
    case 'GOL':
      return 'bg-amber-600 text-white';
    case 'DEF':
      return 'bg-slate-900 text-white';
    case 'MEI':
      return 'bg-emerald-800 text-white';
    case 'ATA':
      return 'bg-rose-700 text-white';
  }
}

export function generateUserCode(seedName?: string): string {
  const clean = (seedName || 'CM')
    .replace(/[^A-Za-z]/g, '')
    .toUpperCase()
    .slice(0, 2)
    .padEnd(2, 'X');
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${clean}-${num}-BR`;
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36).slice(-4)}`;
}

export function getGoalDiff(gf: number, ga: number): string {
  const diff = gf - ga;
  return diff >= 0 ? `+${diff}` : `${diff}`;
}
