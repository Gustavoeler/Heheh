import {
  ClubIdentity,
  FormationId,
  PlayStyleId,
  Player,
  Position,
  ScoutAssignment,
} from '../types/game';
import { uid } from '../utils/formatters';

export interface PlayStyleOption {
  id: PlayStyleId;
  name: string;
  summary: string;
  attackMod: number;
  defenseMod: number;
  staminaCost: number;
}

export const PLAY_STYLES: PlayStyleOption[] = [
  {
    id: 'CONTRA_ATAQUE_RAPIDO',
    name: 'Contra-ataque Rápido',
    summary: 'Recua linhas e dispara em velocidade após recuperar a bola.',
    attackMod: 1.05,
    defenseMod: 1.04,
    staminaCost: 1.0,
  },
  {
    id: 'POSSE_DE_BOLA',
    name: 'Posse de Bola',
    summary: 'Troca passes seguros para controlar o meio-campo e desgastar o rival.',
    attackMod: 1.03,
    defenseMod: 1.03,
    staminaCost: 0.92,
  },
  {
    id: 'PRESSAO_ALTA',
    name: 'Pressão Alta',
    summary: 'Marcação forte na saída de bola adversária, exigindo mais fôlego.',
    attackMod: 1.08,
    defenseMod: 1.02,
    staminaCost: 1.18,
  },
  {
    id: 'TIKI_TAKA',
    name: 'Tiki-Taka',
    summary: 'Triangulações curtas e rápidas com máxima fluidez ofensiva.',
    attackMod: 1.07,
    defenseMod: 1.0,
    staminaCost: 1.05,
  },
  {
    id: 'JOGO_DIRETO',
    name: 'Jogo Direto',
    summary: 'Lançamentos verticais buscando os atacantes em poucos toques.',
    attackMod: 1.04,
    defenseMod: 0.99,
    staminaCost: 0.98,
  },
  {
    id: 'LINHA_BAIXA',
    name: 'Linha Baixa',
    summary: 'Defesa compacta próxima à área protegendo o resultado.',
    attackMod: 0.94,
    defenseMod: 1.11,
    staminaCost: 0.88,
  },
  {
    id: 'ALAS_OFENSIVOS',
    name: 'Alas Ofensivos',
    summary: 'Laterais e pontas sobem juntos para gerar cruzamentos constantes.',
    attackMod: 1.06,
    defenseMod: 0.97,
    staminaCost: 1.1,
  },
  {
    id: 'TRANSICAO_RAPIDA',
    name: 'Transição Rápida',
    summary: 'Equilíbrio agressivo entre recomposição e ataque em blocos.',
    attackMod: 1.04,
    defenseMod: 1.03,
    staminaCost: 1.04,
  },
  {
    id: 'CONTROLE_DE_RITMO',
    name: 'Controle de Ritmo',
    summary: 'Alterna momentos de pressão com cadência para poupar energia.',
    attackMod: 1.01,
    defenseMod: 1.05,
    staminaCost: 0.9,
  },
  {
    id: 'TUDO_OU_NADA',
    name: 'Tudo ou Nada',
    summary: 'Volume máximo no ataque deixando espaços atrás para buscar a virada.',
    attackMod: 1.14,
    defenseMod: 0.88,
    staminaCost: 1.24,
  },
];

export interface FormationSlot {
  label: Position;
  accepted: Position[];
  x: number; // percentage 0..100
  y: number; // percentage 0..100 (top=attack, bottom=gk)
}

export const FORMATIONS: Record<FormationId, FormationSlot[]> = {
  '4-3-3 Ofensivo': [
    { label: 'GOL', accepted: ['GOL'], x: 50, y: 88 },
    { label: 'LE', accepted: ['LE', 'LD'], x: 16, y: 70 },
    { label: 'ZAG', accepted: ['ZAG'], x: 38, y: 73 },
    { label: 'ZAG', accepted: ['ZAG'], x: 62, y: 73 },
    { label: 'LD', accepted: ['LD', 'LE'], x: 84, y: 70 },
    { label: 'VOL', accepted: ['VOL', 'MC'], x: 50, y: 56 },
    { label: 'MEI', accepted: ['MEI', 'MC', 'VOL'], x: 30, y: 45 },
    { label: 'MC', accepted: ['MC', 'MEI', 'VOL'], x: 70, y: 45 },
    { label: 'PE', accepted: ['PE', 'ATA', 'MEI'], x: 20, y: 24 },
    { label: 'ATA', accepted: ['ATA', 'PE', 'PD'], x: 50, y: 17 },
    { label: 'PD', accepted: ['PD', 'ATA', 'MEI'], x: 80, y: 24 },
  ],
  '4-4-2 Clássico': [
    { label: 'GOL', accepted: ['GOL'], x: 50, y: 88 },
    { label: 'LE', accepted: ['LE', 'LD'], x: 16, y: 71 },
    { label: 'ZAG', accepted: ['ZAG'], x: 38, y: 74 },
    { label: 'ZAG', accepted: ['ZAG'], x: 62, y: 74 },
    { label: 'LD', accepted: ['LD', 'LE'], x: 84, y: 71 },
    { label: 'PE', accepted: ['PE', 'MEI', 'LE'], x: 18, y: 46 },
    { label: 'VOL', accepted: ['VOL', 'MC'], x: 39, y: 51 },
    { label: 'MC', accepted: ['MC', 'MEI', 'VOL'], x: 61, y: 51 },
    { label: 'PD', accepted: ['PD', 'MEI', 'LD'], x: 82, y: 46 },
    { label: 'ATA', accepted: ['ATA', 'PE'], x: 37, y: 20 },
    { label: 'ATA', accepted: ['ATA', 'PD'], x: 63, y: 20 },
  ],
  '4-2-3-1': [
    { label: 'GOL', accepted: ['GOL'], x: 50, y: 88 },
    { label: 'LE', accepted: ['LE', 'LD'], x: 16, y: 71 },
    { label: 'ZAG', accepted: ['ZAG'], x: 38, y: 74 },
    { label: 'ZAG', accepted: ['ZAG'], x: 62, y: 74 },
    { label: 'LD', accepted: ['LD', 'LE'], x: 84, y: 71 },
    { label: 'VOL', accepted: ['VOL', 'MC'], x: 37, y: 56 },
    { label: 'MC', accepted: ['MC', 'VOL'], x: 63, y: 56 },
    { label: 'PE', accepted: ['PE', 'MEI'], x: 20, y: 36 },
    { label: 'MEI', accepted: ['MEI', 'MC'], x: 50, y: 36 },
    { label: 'PD', accepted: ['PD', 'MEI'], x: 80, y: 36 },
    { label: 'ATA', accepted: ['ATA', 'PE', 'PD'], x: 50, y: 17 },
  ],
  '3-5-2': [
    { label: 'GOL', accepted: ['GOL'], x: 50, y: 88 },
    { label: 'ZAG', accepted: ['ZAG'], x: 24, y: 72 },
    { label: 'ZAG', accepted: ['ZAG'], x: 50, y: 74 },
    { label: 'ZAG', accepted: ['ZAG'], x: 76, y: 72 },
    { label: 'LE', accepted: ['LE', 'PE'], x: 14, y: 47 },
    { label: 'VOL', accepted: ['VOL', 'MC'], x: 36, y: 53 },
    { label: 'MEI', accepted: ['MEI', 'MC'], x: 50, y: 40 },
    { label: 'MC', accepted: ['MC', 'VOL'], x: 64, y: 53 },
    { label: 'LD', accepted: ['LD', 'PD'], x: 86, y: 47 },
    { label: 'ATA', accepted: ['ATA', 'PE'], x: 37, y: 20 },
    { label: 'ATA', accepted: ['ATA', 'PD'], x: 63, y: 20 },
  ],
  '5-3-2': [
    { label: 'GOL', accepted: ['GOL'], x: 50, y: 88 },
    { label: 'LE', accepted: ['LE', 'LD'], x: 13, y: 67 },
    { label: 'ZAG', accepted: ['ZAG'], x: 32, y: 74 },
    { label: 'ZAG', accepted: ['ZAG'], x: 50, y: 75 },
    { label: 'ZAG', accepted: ['ZAG'], x: 68, y: 74 },
    { label: 'LD', accepted: ['LD', 'LE'], x: 87, y: 67 },
    { label: 'VOL', accepted: ['VOL', 'MC'], x: 32, y: 49 },
    { label: 'MEI', accepted: ['MEI', 'MC'], x: 50, y: 45 },
    { label: 'MC', accepted: ['MC', 'VOL'], x: 68, y: 49 },
    { label: 'ATA', accepted: ['ATA', 'PE'], x: 37, y: 21 },
    { label: 'ATA', accepted: ['ATA', 'PD'], x: 63, y: 21 },
  ],
  '4-1-4-1': [
    { label: 'GOL', accepted: ['GOL'], x: 50, y: 88 },
    { label: 'LE', accepted: ['LE', 'LD'], x: 16, y: 71 },
    { label: 'ZAG', accepted: ['ZAG'], x: 38, y: 74 },
    { label: 'ZAG', accepted: ['ZAG'], x: 62, y: 74 },
    { label: 'LD', accepted: ['LD', 'LE'], x: 84, y: 71 },
    { label: 'VOL', accepted: ['VOL', 'MC'], x: 50, y: 58 },
    { label: 'PE', accepted: ['PE', 'MEI'], x: 17, y: 38 },
    { label: 'MC', accepted: ['MC', 'MEI'], x: 39, y: 42 },
    { label: 'MEI', accepted: ['MEI', 'MC'], x: 61, y: 42 },
    { label: 'PD', accepted: ['PD', 'MEI'], x: 83, y: 38 },
    { label: 'ATA', accepted: ['ATA', 'PE', 'PD'], x: 50, y: 17 },
  ],
  '2-1-1 (4+1)': [
    { label: 'GOL', accepted: ['GOL'], x: 50, y: 88 },
    { label: 'ZAG', accepted: ['ZAG'], x: 30, y: 69 },
    { label: 'ZAG', accepted: ['ZAG'], x: 70, y: 69 },
    { label: 'MEI', accepted: ['MEI', 'MC', 'VOL', 'PE', 'PD'], x: 50, y: 45 },
    { label: 'ATA', accepted: ['ATA', 'PE', 'PD', 'MEI'], x: 50, y: 20 },
  ],
  '1-2-1 (4+1)': [
    { label: 'GOL', accepted: ['GOL'], x: 50, y: 88 },
    { label: 'ZAG', accepted: ['ZAG'], x: 50, y: 71 },
    { label: 'PE', accepted: ['PE', 'LE', 'MEI', 'MC', 'VOL'], x: 22, y: 46 },
    { label: 'PD', accepted: ['PD', 'LD', 'MEI', 'MC', 'VOL'], x: 78, y: 46 },
    { label: 'ATA', accepted: ['ATA', 'MEI', 'PE', 'PD'], x: 50, y: 19 },
  ],
  '2-2 (4+1)': [
    { label: 'GOL', accepted: ['GOL'], x: 50, y: 88 },
    { label: 'ZAG', accepted: ['ZAG'], x: 30, y: 68 },
    { label: 'ZAG', accepted: ['ZAG'], x: 70, y: 68 },
    { label: 'ATA', accepted: ['ATA', 'PE', 'PD', 'MEI'], x: 32, y: 25 },
    { label: 'ATA', accepted: ['ATA', 'PD', 'PE', 'MEI'], x: 68, y: 25 },
  ],
  '1-1-2 (4+1)': [
    { label: 'GOL', accepted: ['GOL'], x: 50, y: 88 },
    { label: 'ZAG', accepted: ['ZAG'], x: 50, y: 72 },
    { label: 'MC', accepted: ['MC', 'MEI', 'VOL'], x: 50, y: 50 },
    { label: 'ATA', accepted: ['ATA', 'PE', 'MEI'], x: 31, y: 22 },
    { label: 'ATA', accepted: ['ATA', 'PD', 'MEI'], x: 69, y: 22 },
  ],
  '3-1 (4+1)': [
    { label: 'GOL', accepted: ['GOL'], x: 50, y: 88 },
    { label: 'LE', accepted: ['LE', 'LD'], x: 20, y: 66 },
    { label: 'ZAG', accepted: ['ZAG'], x: 50, y: 72 },
    { label: 'LD', accepted: ['LD', 'LE'], x: 80, y: 66 },
    { label: 'ATA', accepted: ['ATA', 'PE', 'PD', 'MEI'], x: 50, y: 22 },
  ],
};

export const FORMATIONS_11V11: FormationId[] = [
  '4-3-3 Ofensivo',
  '4-4-2 Clássico',
  '4-2-3-1',
  '3-5-2',
  '5-3-2',
  '4-1-4-1',
];

export const FORMATIONS_5V5: FormationId[] = [
  '2-1-1 (4+1)',
  '1-2-1 (4+1)',
  '2-2 (4+1)',
  '1-1-2 (4+1)',
  '3-1 (4+1)',
];

export function getFormationsForTeamSize(teamSize: 5 | 11 = 11): FormationId[] {
  return teamSize === 5 ? FORMATIONS_5V5 : FORMATIONS_11V11;
}

interface RawPlayerSeed {
  name: string;
  pos: Position;
  alt?: Position[];
  ovr: number;
  age: number;
  nat: string;
  num: number;
}

export interface RealClubSeed {
  clubName: string;
  clubCode: string;
  competition: 'BRASILEIRAO' | 'CHAMPIONS';
  players: RawPlayerSeed[];
}

export function buildPlayerFromSeed(
  seed: RawPlayerSeed,
  clubName: string,
  clubCode: string,
  competition: 'BRASILEIRAO' | 'CHAMPIONS'
): Player {
  const parts = seed.name.trim().split(' ');
  const shortName = parts.length > 1 ? parts[parts.length - 1] : parts[0];
  const base = seed.ovr;
  const isGk = seed.pos === 'GOL';
  const isDef = seed.pos === 'ZAG' || seed.pos === 'LD' || seed.pos === 'LE' || seed.pos === 'VOL';
  const isAtt = seed.pos === 'ATA' || seed.pos === 'PE' || seed.pos === 'PD';

  const clamp = (v: number) => Math.max(45, Math.min(97, v));
  const valueM = Math.max(12, Math.round((base - 62) * 1.9 + (seed.age < 24 ? 8 : 0)));

  return {
    id: uid('pl'),
    name: seed.name,
    shortName,
    number: seed.num,
    nationality: seed.nat,
    realClub: clubName,
    realClubCode: clubCode,
    competition,
    position: seed.pos,
    secondaryPositions: seed.alt?.filter((p) => p !== seed.pos && p !== 'GOL' && p !== 'ZAG'),
    ovr: base,
    age: seed.age,
    energy: 100,
    morale: 88,
    valueM,
    stats: {
      vel: clamp(isGk ? base - 25 : isAtt ? base + 4 : base - 2),
      fin: clamp(isGk ? base - 35 : isAtt ? base + 3 : isDef ? base - 16 : base - 4),
      pas: clamp(isGk ? base - 12 : base + (seed.pos === 'MEI' || seed.pos === 'MC' ? 4 : -3)),
      dri: clamp(isGk ? base - 30 : isAtt || seed.pos === 'MEI' ? base + 3 : base - 6),
      def: clamp(isGk ? base + 2 : isDef ? base + 3 : base - 22),
      fis: clamp(base - 2),
    },
    yellowCards: 0,
    redCards: 0,
    suspendedRounds: 0,
    injuredRounds: 0,
    goalsScored: 0,
    assists: 0,
  };
}

export const REAL_CLUB_SEEDS: RealClubSeed[] = [
  {
    clubName: 'Flamengo',
    clubCode: 'FLA',
    competition: 'BRASILEIRAO',
    players: [
      { name: 'Agustín Rossi', pos: 'GOL', ovr: 82, age: 29, nat: 'ARG', num: 1 },
      { name: 'Matheus Cunha', pos: 'GOL', ovr: 75, age: 23, nat: 'BRA', num: 25 },
      { name: 'Wesley', pos: 'LD', ovr: 79, age: 21, nat: 'BRA', num: 43 },
      { name: 'Léo Ortiz', pos: 'ZAG', ovr: 83, age: 28, nat: 'BRA', num: 3 },
      { name: 'Léo Pereira', pos: 'ZAG', ovr: 81, age: 28, nat: 'BRA', num: 4 },
      { name: 'Fabrício Bruno', pos: 'ZAG', ovr: 80, age: 28, nat: 'BRA', num: 15 },
      { name: 'Alex Sandro', pos: 'LE', ovr: 80, age: 33, nat: 'BRA', num: 26 },
      { name: 'Ayrton Lucas', pos: 'LE', ovr: 79, age: 27, nat: 'BRA', num: 6 },
      { name: 'Erick Pulgar', pos: 'VOL', ovr: 81, age: 30, nat: 'CHI', num: 5 },
      { name: 'Gerson', pos: 'MC', alt: ['MEI', 'VOL', 'PD'], ovr: 85, age: 27, nat: 'BRA', num: 8 },
      { name: 'Nicolás de la Cruz', pos: 'MC', alt: ['MEI', 'VOL'], ovr: 83, age: 27, nat: 'URU', num: 18 },
      { name: 'Giorgian de Arrascaeta', pos: 'MEI', alt: ['PE', 'ATA'], ovr: 86, age: 30, nat: 'URU', num: 14 },
      { name: 'Luiz Araújo', pos: 'PD', alt: ['PE', 'MEI'], ovr: 80, age: 28, nat: 'BRA', num: 7 },
      { name: 'Gonzalo Plata', pos: 'PD', alt: ['PE', 'MEI'], ovr: 79, age: 24, nat: 'EQU', num: 45 },
      { name: 'Bruno Henrique', pos: 'PE', alt: ['ATA', 'PD'], ovr: 81, age: 33, nat: 'BRA', num: 27 },
      { name: 'Everton Cebolinha', pos: 'PE', alt: ['PD'], ovr: 80, age: 28, nat: 'BRA', num: 11 },
      { name: 'Pedro', pos: 'ATA', ovr: 86, age: 27, nat: 'BRA', num: 9 },
      { name: 'Michael', pos: 'PE', alt: ['PD', 'ATA'], ovr: 78, age: 28, nat: 'BRA', num: 30 },
    ],
  },
  {
    clubName: 'Palmeiras',
    clubCode: 'PAL',
    competition: 'BRASILEIRAO',
    players: [
      { name: 'Weverton', pos: 'GOL', ovr: 83, age: 36, nat: 'BRA', num: 21 },
      { name: 'Marcelo Lomba', pos: 'GOL', ovr: 76, age: 37, nat: 'BRA', num: 14 },
      { name: 'Marcos Rocha', pos: 'LD', ovr: 78, age: 35, nat: 'BRA', num: 2 },
      { name: 'Gustavo Gómez', pos: 'ZAG', ovr: 84, age: 31, nat: 'PAR', num: 15 },
      { name: 'Murilo', pos: 'ZAG', ovr: 82, age: 27, nat: 'BRA', num: 26 },
      { name: 'Vitor Reis', pos: 'ZAG', ovr: 78, age: 18, nat: 'BRA', num: 44 },
      { name: 'Joaquín Piquerez', pos: 'LE', ovr: 82, age: 26, nat: 'URU', num: 22 },
      { name: 'Caio Paulista', pos: 'LE', ovr: 76, age: 26, nat: 'BRA', num: 16 },
      { name: 'Aníbal Moreno', pos: 'VOL', ovr: 82, age: 25, nat: 'ARG', num: 5 },
      { name: 'Richard Ríos', pos: 'MC', alt: ['VOL', 'MEI'], ovr: 82, age: 24, nat: 'COL', num: 27 },
      { name: 'Zé Rafael', pos: 'MC', alt: ['VOL'], ovr: 80, age: 31, nat: 'BRA', num: 8 },
      { name: 'Raphael Veiga', pos: 'MEI', alt: ['PD', 'ATA'], ovr: 85, age: 29, nat: 'BRA', num: 23 },
      { name: 'Maurício', pos: 'MEI', alt: ['PD', 'PE'], ovr: 80, age: 23, nat: 'BRA', num: 18 },
      { name: 'Estêvão', pos: 'PD', alt: ['MEI', 'PE'], ovr: 84, age: 17, nat: 'BRA', num: 41 },
      { name: 'Felipe Anderson', pos: 'PE', alt: ['PD', 'MEI'], ovr: 81, age: 31, nat: 'BRA', num: 9 },
      { name: 'Facundo Torres', pos: 'PD', alt: ['PE', 'MEI'], ovr: 80, age: 24, nat: 'URU', num: 17 },
      { name: 'Flaco López', pos: 'ATA', ovr: 81, age: 24, nat: 'ARG', num: 42 },
      { name: 'Paulinho', pos: 'ATA', alt: ['PE', 'PD'], ovr: 83, age: 24, nat: 'BRA', num: 10 },
    ],
  },
  {
    clubName: 'Botafogo',
    clubCode: 'BOT',
    competition: 'BRASILEIRAO',
    players: [
      { name: 'John', pos: 'GOL', ovr: 82, age: 28, nat: 'BRA', num: 12 },
      { name: 'Gatito Fernández', pos: 'GOL', ovr: 76, age: 36, nat: 'PAR', num: 1 },
      { name: 'Vitinho', pos: 'LD', ovr: 79, age: 25, nat: 'BRA', num: 2 },
      { name: 'Bastos', pos: 'ZAG', ovr: 82, age: 33, nat: 'ANG', num: 15 },
      { name: 'Alexander Barboza', pos: 'ZAG', ovr: 82, age: 29, nat: 'ARG', num: 20 },
      { name: 'Lucas Halter', pos: 'ZAG', ovr: 77, age: 24, nat: 'BRA', num: 3 },
      { name: 'Alex Telles', pos: 'LE', ovr: 81, age: 31, nat: 'BRA', num: 13 },
      { name: 'Cuiabano', pos: 'LE', ovr: 78, age: 21, nat: 'BRA', num: 66 },
      { name: 'Gregore', pos: 'VOL', ovr: 81, age: 30, nat: 'BRA', num: 26 },
      { name: 'Marlon Freitas', pos: 'MC', ovr: 82, age: 29, nat: 'BRA', num: 17 },
      { name: 'Danilo Barbosa', pos: 'VOL', ovr: 77, age: 28, nat: 'BRA', num: 5 },
      { name: 'Savarino', pos: 'MEI', alt: ['PE', 'PD', 'ATA'], ovr: 83, age: 28, nat: 'VEN', num: 10 },
      { name: 'Eduardo', pos: 'MEI', alt: ['MC'], ovr: 79, age: 35, nat: 'BRA', num: 33 },
      { name: 'Luiz Henrique', pos: 'PD', alt: ['PE', 'ATA'], ovr: 84, age: 23, nat: 'BRA', num: 7 },
      { name: 'Matheus Martins', pos: 'PE', alt: ['PD'], ovr: 78, age: 21, nat: 'BRA', num: 37 },
      { name: 'Santi Rodríguez', pos: 'MEI', alt: ['PE'], ovr: 80, age: 24, nat: 'URU', num: 23 },
      { name: 'Igor Jesus', pos: 'ATA', ovr: 83, age: 23, nat: 'BRA', num: 99 },
      { name: 'Tiquinho Soares', pos: 'ATA', ovr: 79, age: 33, nat: 'BRA', num: 9 },
    ],
  },
  {
    clubName: 'Atlético-MG',
    clubCode: 'CAM',
    competition: 'BRASILEIRAO',
    players: [
      { name: 'Everson', pos: 'GOL', ovr: 81, age: 34, nat: 'BRA', num: 22 },
      { name: 'Matheus Mendes', pos: 'GOL', ovr: 75, age: 25, nat: 'BRA', num: 31 },
      { name: 'Lyanco', pos: 'LD', ovr: 78, age: 27, nat: 'BRA', num: 2 },
      { name: 'Junior Alonso', pos: 'ZAG', ovr: 81, age: 31, nat: 'PAR', num: 8 },
      { name: 'Rodrigo Battaglia', pos: 'ZAG', ovr: 80, age: 33, nat: 'ARG', num: 21 },
      { name: 'Bruno Fuchs', pos: 'ZAG', ovr: 77, age: 25, nat: 'BRA', num: 3 },
      { name: 'Guilherme Arana', pos: 'LE', ovr: 83, age: 27, nat: 'BRA', num: 13 },
      { name: 'Rubens', pos: 'LE', alt: ['MC', 'PE'], ovr: 76, age: 23, nat: 'BRA', num: 44 },
      { name: 'Alan Franco', pos: 'VOL', alt: ['MC'], ovr: 80, age: 26, nat: 'EQU', num: 23 },
      { name: 'Fausto Vera', pos: 'MC', alt: ['VOL'], ovr: 78, age: 24, nat: 'ARG', num: 18 },
      { name: 'Otávio', pos: 'VOL', ovr: 78, age: 30, nat: 'BRA', num: 5 },
      { name: 'Gustavo Scarpa', pos: 'MEI', alt: ['PD', 'PE'], ovr: 83, age: 30, nat: 'BRA', num: 6 },
      { name: 'Igor Gomes', pos: 'MEI', alt: ['MC'], ovr: 77, age: 25, nat: 'BRA', num: 17 },
      { name: 'Alisson', pos: 'PD', alt: ['MEI'], ovr: 77, age: 19, nat: 'BRA', num: 45 },
      { name: 'Bernard', pos: 'PE', alt: ['MEI'], ovr: 78, age: 32, nat: 'BRA', num: 20 },
      { name: 'Rony', pos: 'PE', alt: ['ATA', 'PD'], ovr: 79, age: 29, nat: 'BRA', num: 33 },
      { name: 'Hulk', pos: 'ATA', alt: ['PD', 'MEI'], ovr: 85, age: 38, nat: 'BRA', num: 7 },
      { name: 'Deyverson', pos: 'ATA', ovr: 78, age: 33, nat: 'BRA', num: 9 },
    ],
  },
  {
    clubName: 'São Paulo',
    clubCode: 'SAO',
    competition: 'BRASILEIRAO',
    players: [
      { name: 'Rafael', pos: 'GOL', ovr: 81, age: 35, nat: 'BRA', num: 23 },
      { name: 'Jandrei', pos: 'GOL', ovr: 74, age: 31, nat: 'BRA', num: 93 },
      { name: 'Igor Vinícius', pos: 'LD', ovr: 77, age: 27, nat: 'BRA', num: 2 },
      { name: 'Arboleda', pos: 'ZAG', ovr: 82, age: 33, nat: 'EQU', num: 5 },
      { name: 'Alan Franco', pos: 'ZAG', ovr: 80, age: 28, nat: 'ARG', num: 28 },
      { name: 'Sabino', pos: 'ZAG', ovr: 77, age: 28, nat: 'BRA', num: 35 },
      { name: 'Enzo Díaz', pos: 'LE', ovr: 78, age: 29, nat: 'ARG', num: 13 },
      { name: 'Wendell', pos: 'LE', ovr: 79, age: 31, nat: 'BRA', num: 18 },
      { name: 'Pablo Maia', pos: 'VOL', alt: ['MC'], ovr: 81, age: 22, nat: 'BRA', num: 29 },
      { name: 'Alisson', pos: 'MC', alt: ['VOL', 'MEI'], ovr: 81, age: 31, nat: 'BRA', num: 25 },
      { name: 'Luiz Gustavo', pos: 'VOL', ovr: 78, age: 37, nat: 'BRA', num: 16 },
      { name: 'Oscar', pos: 'MEI', alt: ['PE', 'MC'], ovr: 83, age: 33, nat: 'BRA', num: 8 },
      { name: 'Luciano', pos: 'MEI', alt: ['ATA', 'PD'], ovr: 81, age: 31, nat: 'BRA', num: 10 },
      { name: 'Lucas Moura', pos: 'PD', alt: ['MEI', 'ATA', 'PE'], ovr: 84, age: 32, nat: 'BRA', num: 7 },
      { name: 'Ferreirinha', pos: 'PE', alt: ['PD'], ovr: 79, age: 26, nat: 'BRA', num: 47 },
      { name: 'Erick', pos: 'PD', alt: ['PE'], ovr: 76, age: 26, nat: 'BRA', num: 33 },
      { name: 'Jonathan Calleri', pos: 'ATA', ovr: 82, age: 31, nat: 'ARG', num: 9 },
      { name: 'André Silva', pos: 'ATA', alt: ['PD'], ovr: 78, age: 27, nat: 'BRA', num: 17 },
    ],
  },
  {
    clubName: 'Internacional',
    clubCode: 'INT',
    competition: 'BRASILEIRAO',
    players: [
      { name: 'Sergio Rochet', pos: 'GOL', ovr: 82, age: 31, nat: 'URU', num: 1 },
      { name: 'Anthoni', pos: 'GOL', ovr: 75, age: 22, nat: 'BRA', num: 24 },
      { name: 'Bruno Gomes', pos: 'LD', ovr: 78, age: 23, nat: 'BRA', num: 15 },
      { name: 'Vitão', pos: 'ZAG', ovr: 82, age: 24, nat: 'BRA', num: 4 },
      { name: 'Agustín Rogel', pos: 'ZAG', ovr: 78, age: 27, nat: 'URU', num: 18 },
      { name: 'Clayton Sampaio', pos: 'ZAG', ovr: 76, age: 24, nat: 'BRA', num: 20 },
      { name: 'Alexandro Bernabei', pos: 'LE', ovr: 81, age: 24, nat: 'ARG', num: 26 },
      { name: 'Renê', pos: 'LE', ovr: 75, age: 32, nat: 'BRA', num: 6 },
      { name: 'Fernando', pos: 'VOL', ovr: 80, age: 37, nat: 'BRA', num: 5 },
      { name: 'Thiago Maia', pos: 'MC', ovr: 79, age: 27, nat: 'BRA', num: 29 },
      { name: 'Bruno Henrique', pos: 'MC', ovr: 78, age: 35, nat: 'BRA', num: 8 },
      { name: 'Alan Patrick', pos: 'MEI', alt: ['PE', 'ATA'], ovr: 84, age: 33, nat: 'BRA', num: 10 },
      { name: 'Gabriel Carvalho', pos: 'MEI', alt: ['PD'], ovr: 78, age: 17, nat: 'BRA', num: 34 },
      { name: 'Wesley', pos: 'PE', alt: ['PD', 'ATA'], ovr: 80, age: 25, nat: 'BRA', num: 21 },
      { name: 'Tabata', pos: 'PD', alt: ['MEI'], ovr: 78, age: 27, nat: 'BRA', num: 17 },
      { name: 'Wanderson', pos: 'PE', alt: ['PD'], ovr: 77, age: 30, nat: 'BRA', num: 11 },
      { name: 'Rafael Borré', pos: 'ATA', alt: ['PD'], ovr: 82, age: 29, nat: 'COL', num: 19 },
      { name: 'Enner Valencia', pos: 'ATA', alt: ['PE'], ovr: 81, age: 35, nat: 'EQU', num: 13 },
    ],
  },
  {
    clubName: 'Fortaleza',
    clubCode: 'FOR',
    competition: 'BRASILEIRAO',
    players: [
      { name: 'João Ricardo', pos: 'GOL', ovr: 81, age: 36, nat: 'BRA', num: 1 },
      { name: 'Brenno', pos: 'GOL', ovr: 75, age: 25, nat: 'BRA', num: 12 },
      { name: 'Tinga', pos: 'LD', ovr: 78, age: 31, nat: 'BRA', num: 2 },
      { name: 'Emanuel Brítez', pos: 'ZAG', ovr: 79, age: 32, nat: 'ARG', num: 19 },
      { name: 'Titi', pos: 'ZAG', ovr: 78, age: 36, nat: 'BRA', num: 4 },
      { name: 'Kuscevic', pos: 'ZAG', ovr: 79, age: 28, nat: 'CHI', num: 13 },
      { name: 'Bruno Pacheco', pos: 'LE', ovr: 78, age: 32, nat: 'BRA', num: 6 },
      { name: 'Diogo Barbosa', pos: 'LE', ovr: 76, age: 32, nat: 'BRA', num: 16 },
      { name: 'Hércules', pos: 'VOL', alt: ['MC'], ovr: 80, age: 24, nat: 'BRA', num: 35 },
      { name: 'Lucas Sasha', pos: 'VOL', ovr: 78, age: 34, nat: 'BRA', num: 88 },
      { name: 'Matheus Rossetto', pos: 'MC', alt: ['VOL'], ovr: 77, age: 28, nat: 'BRA', num: 5 },
      { name: 'Tomás Pochettino', pos: 'MEI', alt: ['MC', 'PD'], ovr: 80, age: 28, nat: 'ARG', num: 7 },
      { name: 'Yago Pikachu', pos: 'PD', alt: ['LD', 'MEI'], ovr: 79, age: 32, nat: 'BRA', num: 22 },
      { name: 'Marinho', pos: 'PD', alt: ['PE'], ovr: 78, age: 34, nat: 'BRA', num: 11 },
      { name: 'Moisés', pos: 'PE', alt: ['ATA'], ovr: 80, age: 28, nat: 'BRA', num: 21 },
      { name: 'Breno Lopes', pos: 'PE', alt: ['PD'], ovr: 77, age: 28, nat: 'BRA', num: 26 },
      { name: 'Juan Lucero', pos: 'ATA', ovr: 82, age: 33, nat: 'ARG', num: 9 },
      { name: 'Renato Kayzer', pos: 'ATA', ovr: 76, age: 28, nat: 'BRA', num: 79 },
    ],
  },
  {
    clubName: 'Cruzeiro',
    clubCode: 'CRU',
    competition: 'BRASILEIRAO',
    players: [
      { name: 'Cássio', pos: 'GOL', ovr: 81, age: 37, nat: 'BRA', num: 1 },
      { name: 'Léo Aragão', pos: 'GOL', ovr: 74, age: 22, nat: 'BRA', num: 41 },
      { name: 'William', pos: 'LD', ovr: 80, age: 29, nat: 'BRA', num: 12 },
      { name: 'João Marcelo', pos: 'ZAG', ovr: 79, age: 24, nat: 'BRA', num: 43 },
      { name: 'Lucas Villalba', pos: 'ZAG', ovr: 78, age: 30, nat: 'ARG', num: 25 },
      { name: 'Jonathan Jesus', pos: 'ZAG', ovr: 76, age: 20, nat: 'BRA', num: 34 },
      { name: 'Marlon', pos: 'LE', ovr: 79, age: 27, nat: 'BRA', num: 3 },
      { name: 'Kaiki', pos: 'LE', ovr: 76, age: 21, nat: 'BRA', num: 6 },
      { name: 'Lucas Romero', pos: 'VOL', alt: ['MC'], ovr: 79, age: 30, nat: 'ARG', num: 29 },
      { name: 'Matheus Henrique', pos: 'MC', alt: ['VOL', 'MEI'], ovr: 81, age: 26, nat: 'BRA', num: 97 },
      { name: 'Walace', pos: 'VOL', ovr: 79, age: 29, nat: 'BRA', num: 20 },
      { name: 'Matheus Pereira', pos: 'MEI', alt: ['PD', 'PE', 'ATA'], ovr: 84, age: 28, nat: 'BRA', num: 10 },
      { name: 'Eduardo', pos: 'MEI', alt: ['MC'], ovr: 78, age: 35, nat: 'BRA', num: 21 },
      { name: 'Dudu', pos: 'PE', alt: ['PD', 'MEI'], ovr: 80, age: 32, nat: 'BRA', num: 7 },
      { name: 'Gabriel Veron', pos: 'PD', alt: ['PE', 'ATA'], ovr: 78, age: 22, nat: 'BRA', num: 30 },
      { name: 'Marquinhos', pos: 'PD', alt: ['PE'], ovr: 77, age: 21, nat: 'BRA', num: 17 },
      { name: 'Kaio Jorge', pos: 'ATA', ovr: 80, age: 22, nat: 'BRA', num: 19 },
      { name: 'Gabigol', pos: 'ATA', alt: ['PD'], ovr: 82, age: 28, nat: 'BRA', num: 9 },
    ],
  },
  {
    clubName: 'Corinthians',
    clubCode: 'COR',
    competition: 'BRASILEIRAO',
    players: [
      { name: 'Hugo Souza', pos: 'GOL', ovr: 81, age: 25, nat: 'BRA', num: 1 },
      { name: 'Matheus Donelli', pos: 'GOL', ovr: 74, age: 22, nat: 'BRA', num: 32 },
      { name: 'Matheuzinho', pos: 'LD', ovr: 78, age: 24, nat: 'BRA', num: 2 },
      { name: 'André Ramalho', pos: 'ZAG', ovr: 79, age: 32, nat: 'BRA', num: 5 },
      { name: 'Gustavo Henrique', pos: 'ZAG', ovr: 78, age: 31, nat: 'BRA', num: 13 },
      { name: 'Cacá', pos: 'ZAG', ovr: 77, age: 25, nat: 'BRA', num: 25 },
      { name: 'Matheus Bidu', pos: 'LE', ovr: 78, age: 25, nat: 'BRA', num: 21 },
      { name: 'Diego Palacios', pos: 'LE', ovr: 76, age: 25, nat: 'EQU', num: 6 },
      { name: 'José Martínez', pos: 'VOL', alt: ['MC'], ovr: 79, age: 30, nat: 'VEN', num: 70 },
      { name: 'André Carrillo', pos: 'MC', alt: ['PD', 'MEI'], ovr: 80, age: 33, nat: 'PER', num: 19 },
      { name: 'Breno Bidon', pos: 'MC', alt: ['VOL', 'MEI'], ovr: 79, age: 19, nat: 'BRA', num: 27 },
      { name: 'Rodrigo Garro', pos: 'MEI', alt: ['PE', 'PD'], ovr: 84, age: 26, nat: 'ARG', num: 8 },
      { name: 'Igor Coronado', pos: 'MEI', alt: ['PE'], ovr: 79, age: 32, nat: 'BRA', num: 77 },
      { name: 'Talles Magno', pos: 'PE', alt: ['ATA'], ovr: 78, age: 22, nat: 'BRA', num: 43 },
      { name: 'Ángel Romero', pos: 'PD', alt: ['PE', 'ATA'], ovr: 78, age: 32, nat: 'PAR', num: 11 },
      { name: 'Memphis Depay', pos: 'PE', alt: ['ATA', 'MEI'], ovr: 84, age: 30, nat: 'HOL', num: 94 },
      { name: 'Yuri Alberto', pos: 'ATA', ovr: 83, age: 23, nat: 'BRA', num: 9 },
      { name: 'Héctor Hernández', pos: 'ATA', ovr: 76, age: 29, nat: 'ESP', num: 22 },
    ],
  },
  {
    clubName: 'Bahia',
    clubCode: 'BAH',
    competition: 'BRASILEIRAO',
    players: [
      { name: 'Marcos Felipe', pos: 'GOL', ovr: 78, age: 28, nat: 'BRA', num: 22 },
      { name: 'Danilo Fernandes', pos: 'GOL', ovr: 74, age: 36, nat: 'BRA', num: 1 },
      { name: 'Santiago Arias', pos: 'LD', ovr: 79, age: 32, nat: 'COL', num: 13 },
      { name: 'Gabriel Xavier', pos: 'ZAG', ovr: 78, age: 23, nat: 'BRA', num: 3 },
      { name: 'Kanu', pos: 'ZAG', ovr: 78, age: 27, nat: 'BRA', num: 4 },
      { name: 'Victor Cuesta', pos: 'ZAG', ovr: 77, age: 36, nat: 'ARG', num: 14 },
      { name: 'Luciano Juba', pos: 'LE', alt: ['PE', 'MEI'], ovr: 79, age: 25, nat: 'BRA', num: 46 },
      { name: 'Iago Borduchi', pos: 'LE', ovr: 76, age: 27, nat: 'BRA', num: 25 },
      { name: 'Caio Alexandre', pos: 'VOL', alt: ['MC'], ovr: 80, age: 25, nat: 'BRA', num: 19 },
      { name: 'Jean Lucas', pos: 'MC', alt: ['VOL', 'MEI'], ovr: 80, age: 26, nat: 'BRA', num: 6 },
      { name: 'Everton Ribeiro', pos: 'MEI', alt: ['PD', 'MC'], ovr: 81, age: 35, nat: 'BRA', num: 10 },
      { name: 'Cauly', pos: 'MEI', alt: ['PE', 'PD'], ovr: 81, age: 29, nat: 'BRA', num: 8 },
      { name: 'Erick Pulga', pos: 'PE', alt: ['PD', 'ATA'], ovr: 79, age: 24, nat: 'BRA', num: 16 },
      { name: 'Ademir', pos: 'PD', alt: ['PE'], ovr: 77, age: 29, nat: 'BRA', num: 7 },
      { name: 'Biel', pos: 'PE', alt: ['PD'], ovr: 78, age: 23, nat: 'BRA', num: 11 },
      { name: 'Thaciano', pos: 'MEI', alt: ['ATA', 'MC'], ovr: 78, age: 29, nat: 'BRA', num: 16 },
      { name: 'Everaldo', pos: 'ATA', ovr: 78, age: 33, nat: 'BRA', num: 9 },
      { name: 'Lucho Rodríguez', pos: 'ATA', alt: ['PD'], ovr: 79, age: 21, nat: 'URU', num: 17 },
    ],
  },
  // Champions League Clubs
  {
    clubName: 'Real Madrid',
    clubCode: 'RMA',
    competition: 'CHAMPIONS',
    players: [
      { name: 'Thibaut Courtois', pos: 'GOL', ovr: 89, age: 32, nat: 'BEL', num: 1 },
      { name: 'Andriy Lunin', pos: 'GOL', ovr: 81, age: 25, nat: 'UCR', num: 13 },
      { name: 'Dani Carvajal', pos: 'LD', ovr: 86, age: 32, nat: 'ESP', num: 2 },
      { name: 'Antonio Rüdiger', pos: 'ZAG', ovr: 88, age: 31, nat: 'ALE', num: 22 },
      { name: 'Éder Militão', pos: 'ZAG', ovr: 86, age: 26, nat: 'BRA', num: 3 },
      { name: 'Raúl Asencio', pos: 'ZAG', ovr: 80, age: 21, nat: 'ESP', num: 35 },
      { name: 'Ferland Mendy', pos: 'LE', ovr: 84, age: 29, nat: 'FRA', num: 23 },
      { name: 'Fran García', pos: 'LE', ovr: 79, age: 25, nat: 'ESP', num: 20 },
      { name: 'Aurélien Tchouaméni', pos: 'VOL', alt: ['MC'], ovr: 86, age: 24, nat: 'FRA', num: 14 },
      { name: 'Federico Valverde', pos: 'MC', alt: ['VOL', 'MEI', 'PD'], ovr: 89, age: 26, nat: 'URU', num: 8 },
      { name: 'Eduardo Camavinga', pos: 'MC', alt: ['VOL', 'LE'], ovr: 85, age: 22, nat: 'FRA', num: 6 },
      { name: 'Jude Bellingham', pos: 'MEI', alt: ['MC', 'ATA'], ovr: 90, age: 21, nat: 'ING', num: 5 },
      { name: 'Arda Güler', pos: 'MEI', alt: ['PD'], ovr: 81, age: 19, nat: 'TUR', num: 15 },
      { name: 'Rodrygo', pos: 'PD', alt: ['PE', 'ATA', 'MEI'], ovr: 87, age: 23, nat: 'BRA', num: 11 },
      { name: 'Brahim Díaz', pos: 'PD', alt: ['MEI', 'PE'], ovr: 83, age: 25, nat: 'MAR', num: 21 },
      { name: 'Vinícius Júnior', pos: 'PE', alt: ['ATA', 'PD'], ovr: 91, age: 24, nat: 'BRA', num: 7 },
      { name: 'Kylian Mbappé', pos: 'ATA', alt: ['PE', 'PD'], ovr: 91, age: 25, nat: 'FRA', num: 9 },
      { name: 'Endrick', pos: 'ATA', alt: ['PD'], ovr: 80, age: 18, nat: 'BRA', num: 16 },
    ],
  },
  {
    clubName: 'Manchester City',
    clubCode: 'MCI',
    competition: 'CHAMPIONS',
    players: [
      { name: 'Ederson', pos: 'GOL', ovr: 88, age: 31, nat: 'BRA', num: 31 },
      { name: 'Stefan Ortega', pos: 'GOL', ovr: 81, age: 32, nat: 'ALE', num: 18 },
      { name: 'Kyle Walker', pos: 'LD', ovr: 84, age: 34, nat: 'ING', num: 2 },
      { name: 'Rúben Dias', pos: 'ZAG', ovr: 88, age: 27, nat: 'POR', num: 3 },
      { name: 'Manuel Akanji', pos: 'ZAG', ovr: 84, age: 29, nat: 'SUI', num: 25 },
      { name: 'John Stones', pos: 'ZAG', ovr: 85, age: 30, nat: 'ING', num: 5 },
      { name: 'Joško Gvardiol', pos: 'LE', ovr: 85, age: 22, nat: 'CRO', num: 24 },
      { name: 'Nathan Aké', pos: 'LE', ovr: 84, age: 29, nat: 'HOL', num: 6 },
      { name: 'Rodri', pos: 'VOL', alt: ['MC'], ovr: 91, age: 28, nat: 'ESP', num: 16 },
      { name: 'Mateo Kovačić', pos: 'MC', alt: ['VOL'], ovr: 83, age: 30, nat: 'CRO', num: 8 },
      { name: 'Bernardo Silva', pos: 'MC', alt: ['MEI', 'PD'], ovr: 88, age: 30, nat: 'POR', num: 20 },
      { name: 'Kevin De Bruyne', pos: 'MEI', alt: ['MC'], ovr: 89, age: 33, nat: 'BEL', num: 17 },
      { name: 'Phil Foden', pos: 'PD', alt: ['MEI', 'PE', 'ATA'], ovr: 88, age: 24, nat: 'ING', num: 47 },
      { name: 'Savinho', pos: 'PD', alt: ['PE'], ovr: 83, age: 20, nat: 'BRA', num: 26 },
      { name: 'Jérémy Doku', pos: 'PE', alt: ['PD'], ovr: 83, age: 22, nat: 'BEL', num: 11 },
      { name: 'Jack Grealish', pos: 'PE', alt: ['MEI'], ovr: 83, age: 29, nat: 'ING', num: 10 },
      { name: 'Erling Haaland', pos: 'ATA', ovr: 91, age: 24, nat: 'NOR', num: 9 },
      { name: 'Omar Marmoush', pos: 'ATA', alt: ['PE', 'PD'], ovr: 83, age: 25, nat: 'EGI', num: 7 },
    ],
  },
  {
    clubName: 'Barcelona',
    clubCode: 'BAR',
    competition: 'CHAMPIONS',
    players: [
      { name: 'Ter Stegen', pos: 'GOL', ovr: 88, age: 32, nat: 'ALE', num: 1 },
      { name: 'Iñaki Peña', pos: 'GOL', ovr: 79, age: 25, nat: 'ESP', num: 13 },
      { name: 'Jules Koundé', pos: 'LD', ovr: 86, age: 26, nat: 'FRA', num: 23 },
      { name: 'Ronald Araújo', pos: 'ZAG', ovr: 86, age: 25, nat: 'URU', num: 4 },
      { name: 'Pau Cubarsí', pos: 'ZAG', ovr: 83, age: 17, nat: 'ESP', num: 2 },
      { name: 'Iñigo Martínez', pos: 'ZAG', ovr: 83, age: 33, nat: 'ESP', num: 5 },
      { name: 'Alejandro Balde', pos: 'LE', ovr: 83, age: 21, nat: 'ESP', num: 3 },
      { name: 'Gerard Martín', pos: 'LE', ovr: 76, age: 22, nat: 'ESP', num: 35 },
      { name: 'Marc Casadó', pos: 'VOL', alt: ['MC'], ovr: 81, age: 21, nat: 'ESP', num: 17 },
      { name: 'Pedri', pos: 'MC', alt: ['MEI', 'VOL'], ovr: 88, age: 22, nat: 'ESP', num: 8 },
      { name: 'Gavi', pos: 'MC', alt: ['MEI', 'VOL'], ovr: 84, age: 20, nat: 'ESP', num: 6 },
      { name: 'Dani Olmo', pos: 'MEI', alt: ['PE', 'ATA'], ovr: 85, age: 26, nat: 'ESP', num: 20 },
      { name: 'Fermín López', pos: 'MEI', alt: ['MC', 'PE'], ovr: 81, age: 21, nat: 'ESP', num: 16 },
      { name: 'Lamine Yamal', pos: 'PD', alt: ['PE', 'MEI'], ovr: 87, age: 17, nat: 'ESP', num: 19 },
      { name: 'Raphinha', pos: 'PE', alt: ['PD', 'MEI', 'ATA'], ovr: 88, age: 27, nat: 'BRA', num: 11 },
      { name: 'Ferran Torres', pos: 'PE', alt: ['ATA', 'PD'], ovr: 81, age: 24, nat: 'ESP', num: 7 },
      { name: 'Robert Lewandowski', pos: 'ATA', ovr: 89, age: 36, nat: 'POL', num: 9 },
      { name: 'Pau Víctor', pos: 'ATA', alt: ['PE'], ovr: 76, age: 23, nat: 'ESP', num: 18 },
    ],
  },
  {
    clubName: 'Liverpool',
    clubCode: 'LIV',
    competition: 'CHAMPIONS',
    players: [
      { name: 'Alisson Becker', pos: 'GOL', ovr: 89, age: 32, nat: 'BRA', num: 1 },
      { name: 'Caoimhin Kelleher', pos: 'GOL', ovr: 80, age: 26, nat: 'IRL', num: 62 },
      { name: 'Trent Alexander-Arnold', pos: 'LD', alt: ['MC'], ovr: 87, age: 26, nat: 'ING', num: 66 },
      { name: 'Virgil van Dijk', pos: 'ZAG', ovr: 90, age: 33, nat: 'HOL', num: 4 },
      { name: 'Ibrahima Konaté', pos: 'ZAG', ovr: 85, age: 25, nat: 'FRA', num: 5 },
      { name: 'Jarell Quansah', pos: 'ZAG', ovr: 78, age: 21, nat: 'ING', num: 78 },
      { name: 'Andrew Robertson', pos: 'LE', ovr: 85, age: 30, nat: 'ESC', num: 26 },
      { name: 'Kostas Tsimikas', pos: 'LE', ovr: 79, age: 28, nat: 'GRE', num: 21 },
      { name: 'Ryan Gravenberch', pos: 'VOL', alt: ['MC'], ovr: 84, age: 22, nat: 'HOL', num: 38 },
      { name: 'Alexis Mac Allister', pos: 'MC', alt: ['VOL', 'MEI'], ovr: 87, age: 25, nat: 'ARG', num: 10 },
      { name: 'Dominik Szoboszlai', pos: 'MEI', alt: ['MC', 'PD'], ovr: 84, age: 24, nat: 'HUN', num: 8 },
      { name: 'Curtis Jones', pos: 'MC', alt: ['MEI'], ovr: 81, age: 23, nat: 'ING', num: 17 },
      { name: 'Mohamed Salah', pos: 'PD', alt: ['ATA', 'MEI'], ovr: 90, age: 32, nat: 'EGI', num: 11 },
      { name: 'Luis Díaz', pos: 'PE', alt: ['ATA', 'PD'], ovr: 86, age: 27, nat: 'COL', num: 7 },
      { name: 'Cody Gakpo', pos: 'PE', alt: ['ATA', 'MEI'], ovr: 84, age: 25, nat: 'HOL', num: 18 },
      { name: 'Federico Chiesa', pos: 'PD', alt: ['PE', 'ATA'], ovr: 82, age: 27, nat: 'ITA', num: 14 },
      { name: 'Diogo Jota', pos: 'ATA', alt: ['PE', 'PD'], ovr: 85, age: 28, nat: 'POR', num: 20 },
      { name: 'Darwin Núñez', pos: 'ATA', alt: ['PE'], ovr: 82, age: 25, nat: 'URU', num: 9 },
    ],
  },
];

const SEED_SECONDARY_MAP: Record<string, Position[]> = Object.fromEntries(
  REAL_CLUB_SEEDS.flatMap((club) =>
    club.players
      .filter((p) => p.alt && p.alt.length > 0)
      .map((p) => [p.name.trim().toLowerCase(), p.alt!])
  )
);

function getDefaultSecondaryPositions(pos: Position): Position[] {
  switch (pos) {
    case 'GOL':
    case 'ZAG':
    case 'ATA':
    case 'LE':
    case 'LD':
      return [];
    case 'VOL':
      return ['MC'];
    case 'MC':
      return ['VOL', 'MEI'];
    case 'MEI':
      return ['MC'];
    case 'PE':
      return ['PD'];
    case 'PD':
      return ['PE'];
  }
}

export function getPlayerPlayablePositions(player: Player): Position[] {
  // Goleiro só joga de Goleiro; Zagueiro só joga de Zagueiro.
  if (player.position === 'GOL') return ['GOL'];
  if (player.position === 'ZAG') return ['ZAG'];

  const extra =
    player.secondaryPositions ??
    SEED_SECONDARY_MAP[player.name.trim().toLowerCase()] ??
    getDefaultSecondaryPositions(player.position);

  const list: Position[] = [player.position];
  for (const pos of extra) {
    if (pos !== 'GOL' && pos !== 'ZAG' && !list.includes(pos)) {
      list.push(pos);
    }
  }
  return list;
}

export function canPlayerPlaySlot(
  player: Player,
  slot: FormationSlot,
  slotIndex: number
): boolean {
  const isGkSlot = slotIndex === 0 || slot.label === 'GOL';
  if (isGkSlot) return player.position === 'GOL';
  if (player.position === 'GOL') return false;

  // Regra estrita: Zagueiro só joga de Zagueiro e vaga de Zagueiro só aceita Zagueiro.
  if (slot.label === 'ZAG' || player.position === 'ZAG') {
    return slot.label === 'ZAG' && player.position === 'ZAG';
  }

  const playable = getPlayerPlayablePositions(player);
  return playable.some((pos) => slot.accepted.includes(pos));
}

export function createSquadFromClubSeed(seed: RealClubSeed): Player[] {
  return seed.players.map((p) =>
    buildPlayerFromSeed(p, seed.clubName, seed.clubCode, seed.competition)
  );
}

export function createGenericRoster(
  clubCode: string,
  clubName: string,
  competition: 'BRASILEIRAO' | 'CHAMPIONS',
  ovrOffset = 0
): Player[] {
  const templates: RawPlayerSeed[] = [
    { name: `Lucas ${clubCode}`, pos: 'GOL', ovr: 78 + ovrOffset, age: 27, nat: 'BRA', num: 1 },
    { name: `Rafael Silva`, pos: 'GOL', ovr: 72 + ovrOffset, age: 22, nat: 'BRA', num: 12 },
    { name: `Mateus Costa`, pos: 'LD', ovr: 76 + ovrOffset, age: 24, nat: 'BRA', num: 2 },
    { name: `Thiago Rocha`, pos: 'ZAG', ovr: 79 + ovrOffset, age: 28, nat: 'BRA', num: 3 },
    { name: `Danilo Lima`, pos: 'ZAG', ovr: 78 + ovrOffset, age: 26, nat: 'BRA', num: 4 },
    { name: `Eduardo Pires`, pos: 'ZAG', ovr: 75 + ovrOffset, age: 23, nat: 'ARG', num: 14 },
    { name: `Gabriel Nogueira`, pos: 'LE', ovr: 77 + ovrOffset, age: 25, nat: 'BRA', num: 6 },
    { name: `Caio Teixeira`, pos: 'LE', ovr: 74 + ovrOffset, age: 21, nat: 'BRA', num: 16 },
    { name: `Bruno Campos`, pos: 'VOL', ovr: 78 + ovrOffset, age: 26, nat: 'BRA', num: 5 },
    { name: `Rodrigo Alves`, pos: 'MC', ovr: 79 + ovrOffset, age: 27, nat: 'URU', num: 8 },
    { name: `Felipe Martins`, pos: 'MC', ovr: 77 + ovrOffset, age: 24, nat: 'BRA', num: 15 },
    { name: `Gustavo Ferraz`, pos: 'MEI', ovr: 81 + ovrOffset, age: 25, nat: 'BRA', num: 10 },
    { name: `Igor Tavares`, pos: 'MEI', ovr: 76 + ovrOffset, age: 21, nat: 'COL', num: 20 },
    { name: `Vinícius Lopes`, pos: 'PD', ovr: 78 + ovrOffset, age: 23, nat: 'BRA', num: 7 },
    { name: `Pedro Henrique`, pos: 'PE', ovr: 79 + ovrOffset, age: 24, nat: 'BRA', num: 11 },
    { name: `Cauã Barbosa`, pos: 'PE', ovr: 75 + ovrOffset, age: 20, nat: 'BRA', num: 27 },
    { name: `Matheus França`, pos: 'ATA', ovr: 81 + ovrOffset, age: 25, nat: 'BRA', num: 9 },
    { name: `Diego Cardozo`, pos: 'ATA', ovr: 77 + ovrOffset, age: 29, nat: 'ARG', num: 19 },
  ];
  return templates.map((t) => buildPlayerFromSeed(t, clubName, clubCode, competition));
}

export function getPoolPlayersByCompetition(
  competition: 'BRASILEIRAO' | 'CHAMPIONS'
): Player[] {
  return REAL_CLUB_SEEDS.filter((s) => s.competition === competition).flatMap((s) =>
    createSquadFromClubSeed(s)
  );
}

const YOUTH_FIRST_NAMES = [
  'Kauã', 'Ryan', 'Enzo', 'Vitor', 'Luan', 'Yago', 'Davi', 'Thales', 'Breno', 'Murilo', 'Rikelme', 'Heitor',
];
const YOUTH_LAST_NAMES = [
  'Menezes', 'Farias', 'Sampaio', 'Rezende', 'Duarte', 'Cordeiro', 'Bittencourt', 'Queiroz', 'Rangel', 'Fontes',
];

export function createYouthProspect(
  tier: ScoutAssignment['tier'],
  targetPos: ScoutAssignment['targetPosition'],
  competition: 'BRASILEIRAO' | 'CHAMPIONS'
): Player {
  const first = YOUTH_FIRST_NAMES[Math.floor(Math.random() * YOUTH_FIRST_NAMES.length)];
  const last = YOUTH_LAST_NAMES[Math.floor(Math.random() * YOUTH_LAST_NAMES.length)];
  const posList: Position[] =
    targetPos === 'GOL'
      ? ['GOL']
      : targetPos === 'DEF'
      ? ['ZAG', 'LD', 'LE']
      : targetPos === 'MEI'
      ? ['VOL', 'MC', 'MEI']
      : targetPos === 'ATA'
      ? ['PE', 'PD', 'ATA']
      : ['ZAG', 'MC', 'MEI', 'PE', 'ATA'];
  const pos = posList[Math.floor(Math.random() * posList.length)];
  const startOvr = tier === 'INTERNACIONAL' ? 73 : tier === 'NACIONAL' ? 70 : 67;
  const targetOvr = tier === 'INTERNACIONAL' ? 88 : tier === 'NACIONAL' ? 84 : 80;
  const totalRounds = 15 + Math.floor(Math.random() * 6); // 15 to 20 rounds

  const player = buildPlayerFromSeed(
    {
      name: `${first} ${last}`,
      pos,
      ovr: startOvr,
      age: 16 + Math.floor(Math.random() * 4),
      nat: competition === 'BRASILEIRAO' ? 'BRA' : 'ESP',
      num: 30 + Math.floor(Math.random() * 60),
    },
    'Base / Olheiro',
    'BAS',
    competition
  );

  return {
    ...player,
    isYouthProspect: true,
    prospectRoundsLeft: totalRounds,
    prospectTotalRounds: totalRounds,
    prospectTargetOvr: targetOvr,
    valueM: Math.round((targetOvr - 58) * 1.4),
  };
}

export const BOT_CLUB_PRESETS: {
  fullName: string;
  shortName: string;
  sigla: string;
  identity: Omit<ClubIdentity, 'fullName' | 'shortName' | 'sigla'>;
}[] = [
  {
    fullName: 'Atlético Paulista FC',
    shortName: 'ATL PAULISTA',
    sigla: 'ATP',
    identity: {
      crest: { shape: 'classic', icon: 'star', primaryColor: '#DC2626', secondaryColor: '#111827', accentColor: '#FACC15' },
      homeKit: { shirtPrimary: '#DC2626', shirtSecondary: '#111827', shortsColor: '#111827', pattern: 'vertical_stripes' },
      awayKit: { shirtPrimary: '#FFFFFF', shirtSecondary: '#DC2626', shortsColor: '#111827', pattern: 'diagonal' },
    },
  },
  {
    fullName: 'União Mineira EC',
    shortName: 'UNIÃO MIN',
    sigla: 'UNI',
    identity: {
      crest: { shape: 'crest', icon: 'shield_cross', primaryColor: '#0F172A', secondaryColor: '#FFFFFF', accentColor: '#10B981' },
      homeKit: { shirtPrimary: '#0F172A', shirtSecondary: '#FFFFFF', shortsColor: '#0F172A', pattern: 'hoops' },
      awayKit: { shirtPrimary: '#FFFFFF', shirtSecondary: '#0F172A', shortsColor: '#FFFFFF', pattern: 'solid' },
    },
  },
  {
    fullName: 'Guanabara Atlético',
    shortName: 'GUANABARA',
    sigla: 'GUA',
    identity: {
      crest: { shape: 'classic', icon: 'star', primaryColor: '#0284C7', secondaryColor: '#0F172A', accentColor: '#F59E0B' },
      homeKit: { shirtPrimary: '#0284C7', shirtSecondary: '#0F172A', shortsColor: '#0F172A', pattern: 'shoulders' },
      awayKit: { shirtPrimary: '#FFFFFF', shirtSecondary: '#0284C7', shortsColor: '#0284C7', pattern: 'diagonal' },
    },
  },
  {
    fullName: 'Horizonte Esporte Clube',
    shortName: 'HORIZONTE',
    sigla: 'HOR',
    identity: {
      crest: { shape: 'round', icon: 'crown', primaryColor: '#059669', secondaryColor: '#FACC15', accentColor: '#0F172A' },
      homeKit: { shirtPrimary: '#059669', shirtSecondary: '#FACC15', shortsColor: '#0F172A', pattern: 'solid' },
      awayKit: { shirtPrimary: '#FACC15', shirtSecondary: '#059669', shortsColor: '#059669', pattern: 'shoulders' },
    },
  },
  {
    fullName: 'Pampa Real Futebol',
    shortName: 'PAMPA REAL',
    sigla: 'PAM',
    identity: {
      crest: { shape: 'crown_shield', icon: 'crown', primaryColor: '#1D4ED8', secondaryColor: '#FACC15', accentColor: '#FFFFFF' },
      homeKit: { shirtPrimary: '#1D4ED8', shirtSecondary: '#FFFFFF', shortsColor: '#111827', pattern: 'vertical_stripes' },
      awayKit: { shirtPrimary: '#FFFFFF', shirtSecondary: '#1D4ED8', shortsColor: '#1D4ED8', pattern: 'solid' },
    },
  },
  {
    fullName: 'Serrano Futebol Clube',
    shortName: 'SERRANO',
    sigla: 'SER',
    identity: {
      crest: { shape: 'classic', icon: 'ball', primaryColor: '#0D9488', secondaryColor: '#FACC15', accentColor: '#0F172A' },
      homeKit: { shirtPrimary: '#0D9488', shirtSecondary: '#FFFFFF', shortsColor: '#0F172A', pattern: 'diagonal' },
      awayKit: { shirtPrimary: '#FFFFFF', shirtSecondary: '#0D9488', shortsColor: '#0D9488', pattern: 'hoops' },
    },
  },
  {
    fullName: 'Amazônia Esporte',
    shortName: 'AMAZÔNIA',
    sigla: 'AMA',
    identity: {
      crest: { shape: 'crest', icon: 'trophy', primaryColor: '#16A34A', secondaryColor: '#EAB308', accentColor: '#064E3B' },
      homeKit: { shirtPrimary: '#16A34A', shirtSecondary: '#EAB308', shortsColor: '#064E3B', pattern: 'shoulders' },
      awayKit: { shirtPrimary: '#FFFFFF', shirtSecondary: '#16A34A', shortsColor: '#16A34A', pattern: 'solid' },
    },
  },
  {
    fullName: 'Cerrado Atlético',
    shortName: 'CERRADO',
    sigla: 'CER',
    identity: {
      crest: { shape: 'crown_shield', icon: 'crown', primaryColor: '#D97706', secondaryColor: '#1E293B', accentColor: '#FEF3C7' },
      homeKit: { shirtPrimary: '#D97706', shirtSecondary: '#1E293B', shortsColor: '#1E293B', pattern: 'hoops' },
      awayKit: { shirtPrimary: '#FFFFFF', shirtSecondary: '#D97706', shortsColor: '#1E293B', pattern: 'diagonal' },
    },
  },
  {
    fullName: 'Estrela do Sul FC',
    shortName: 'ESTRELA SUL',
    sigla: 'EST',
    identity: {
      crest: { shape: 'diamond', icon: 'star', primaryColor: '#4F46E5', secondaryColor: '#FBBF24', accentColor: '#FFFFFF' },
      homeKit: { shirtPrimary: '#4F46E5', shirtSecondary: '#FBBF24', shortsColor: '#1E1B4B', pattern: 'diagonal' },
      awayKit: { shirtPrimary: '#FFFFFF', shirtSecondary: '#4F46E5', shortsColor: '#4F46E5', pattern: 'solid' },
    },
  },
  {
    fullName: 'Nordeste Forte FC',
    shortName: 'NORDESTE',
    sigla: 'NOR',
    identity: {
      crest: { shape: 'diamond', icon: 'bolt', primaryColor: '#EA580C', secondaryColor: '#0F172A', accentColor: '#FDE047' },
      homeKit: { shirtPrimary: '#EA580C', shirtSecondary: '#0F172A', shortsColor: '#0F172A', pattern: 'vertical_stripes' },
      awayKit: { shirtPrimary: '#FFFFFF', shirtSecondary: '#EA580C', shortsColor: '#EA580C', pattern: 'shoulders' },
    },
  },
  {
    fullName: 'Vanguarda SC',
    shortName: 'VANGUARDA',
    sigla: 'VAN',
    identity: {
      crest: { shape: 'classic', icon: 'bolt', primaryColor: '#2563EB', secondaryColor: '#E11D48', accentColor: '#FFFFFF' },
      homeKit: { shirtPrimary: '#2563EB', shirtSecondary: '#E11D48', shortsColor: '#0F172A', pattern: 'vertical_stripes' },
      awayKit: { shirtPrimary: '#FFFFFF', shirtSecondary: '#2563EB', shortsColor: '#2563EB', pattern: 'diagonal' },
    },
  },
];
