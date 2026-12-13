const BLOCKED_TERMS = [
  'porra',
  'caralho',
  'puta',
  'puto',
  'merda',
  'buceta',
  'xoxota',
  'pau',
  'piroca',
  'rola',
  'cuzao',
  'cuzão',
  'arrombado',
  'arrombada',
  'viado',
  'bicha',
  'boiola',
  'fdp',
  'vsf',
  'pqp',
  'desgraca',
  'desgraça',
  'desgracado',
  'corno',
  'vagabundo',
  'vagabunda',
  'otario',
  'otário',
  'babaca',
  'idiota',
  'imbecil',
  'retardado',
  'macaco',
  'nazi',
  'nazista',
  'hitler',
  'estupro',
  'estuprador',
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'dick',
  'cock',
  'pussy',
  'whore',
  'slut',
  'bastard',
  'cunt',
  'nigger',
  'nigga',
  'faggot',
];

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's');
}

export function validateCleanName(
  value: string,
  fieldLabel = 'Nome'
): { valid: boolean; reason?: string } {
  const trimmed = value.trim();
  if (!trimmed) {
    return { valid: false, reason: `${fieldLabel} não pode ficar vazio.` };
  }

  const normalized = normalizeText(trimmed);
  const compact = normalized.replace(/[^a-z0-9]/g, '');
  const words = normalized.split(/[^a-z0-9]+/).filter(Boolean);

  for (const term of BLOCKED_TERMS) {
    const cleanTerm = normalizeText(term).replace(/[^a-z0-9]/g, '');
    if (cleanTerm.length <= 3) {
      if (words.includes(cleanTerm)) {
        return {
          valid: false,
          reason: `${fieldLabel} contém termo impróprio ou ofensivo ("${term}"). Escolha outro nome.`,
        };
      }
    } else if (words.includes(cleanTerm) || compact.includes(cleanTerm)) {
      return {
        valid: false,
        reason: `${fieldLabel} contém termo impróprio ou ofensivo. Escolha outro nome.`,
      };
    }
  }

  return { valid: true };
}
