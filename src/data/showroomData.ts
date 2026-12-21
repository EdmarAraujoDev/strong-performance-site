export type TabId =
  | 'inicio'
  | 'motor'
  | 'suspensao'
  | 'eletrica'
  | 'oficina'
  | 'contato';

export interface NavTab {
  id: TabId;
  path: string;
  label: string;
  shortLabel: string;
  indexLabel: string;
  seoTitle: string;
  seoDescription: string;
}

export const SITE_ORIGIN = 'https://www.strongperformance.com.br';

export const WHATSAPP_URL =
  'https://wa.me/5521979985459?text=Ol%C3%A1%2C%20gostaria%20de%20agendar%20uma%20revis%C3%A3o%20na%20Strong%20Performance.';

export const NAV_TABS: NavTab[] = [
  {
    id: 'inicio',
    path: '/',
    label: 'INÍCIO',
    shortLabel: 'INÍCIO',
    indexLabel: '01',
    seoTitle:
      'Strong Performance Centro Automotivo | Mecânica Especializada na Ilha do Governador, RJ',
    seoDescription:
      'Oficina mecânica especializada em motor, suspensão, elétrica automotiva, diagnóstico scanner e revisão preventiva nos Bancários, Ilha do Governador — RJ. Agende pelo WhatsApp.',
  },
  {
    id: 'motor',
    path: '/motor',
    label: 'MOTOR',
    shortLabel: 'MOTOR',
    indexLabel: '02',
    seoTitle:
      'Retífica e Manutenção de Motor na Ilha do Governador | Strong Performance',
    seoDescription:
      'Retífica completa, cabeçote, válvulas, injeção eletrônica, troca de correia e revisão de motor na Ilha do Governador, RJ. Precisão de fábrica na Strong Performance.',
  },
  {
    id: 'suspensao',
    path: '/suspensao',
    label: 'SUSPENSÃO',
    shortLabel: 'SUSPENSÃO',
    indexLabel: '03',
    seoTitle:
      'Suspensão, Amortecedores e Alinhamento 3D na Ilha do Governador | Strong Performance',
    seoDescription:
      'Manutenção de suspensão automotiva, amortecedores, molas, braço de controle, barra estabilizadora e alinhamento 3D nos Bancários, Ilha do Governador — RJ.',
  },
  {
    id: 'eletrica',
    path: '/eletrica',
    label: 'ELÉTRICA',
    shortLabel: 'ELÉTRICA',
    indexLabel: '04',
    seoTitle:
      'Elétrica Automotiva e Diagnóstico Scanner na Ilha do Governador | Strong Performance',
    seoDescription:
      'Diagnóstico computadorizado por scanner, módulos ECU e BCM, rede CAN-BUS, painel digital, bateria AGM e iluminação LED na Ilha do Governador, RJ.',
  },
  {
    id: 'oficina',
    path: '/oficina',
    label: 'OFICINA',
    shortLabel: 'OFICINA',
    indexLabel: '05',
    seoTitle:
      'Estrutura da Oficina Mecânica na Ilha do Governador | Strong Performance',
    seoDescription:
      'Conheça a estrutura da Strong Performance Centro Automotivo nos Bancários, Ilha do Governador: boxes equipados, elevadores e diagnóstico computadorizado.',
  },
  {
    id: 'contato',
    path: '/contato',
    label: 'CONTATO',
    shortLabel: 'CONTATO',
    indexLabel: '06',
    seoTitle:
      'Contato e Agendamento na Ilha do Governador, RJ | Strong Performance',
    seoDescription:
      'Agende sua revisão na Strong Performance: Rua Costa Dória, 43 — Bancários, Ilha do Governador, RJ. Telefone e WhatsApp (21) 97998-5459.',
  },
];

export interface HotspotItem {
  id: string;
  title: string;
  description: string;
  /** Percentage coordinates on the image (0-100) */
  x: number;
  y: number;
  /** Preferred desktop card placement relative to dot */
  cardSide?: 'left' | 'right' | 'top' | 'bottom';
}

export interface ServiceViewData {
  id: 'motor' | 'suspensao' | 'eletrica';
  eyebrow: string;
  title: string;
  subtitle: string;
  tags: string[];
  imageSrc: string;
  imageAlt: string;
  /** Whether the image sits in a rounded framed card (used in Elétrica) */
  framedImage?: boolean;
  statusLabel: string;
  statusValue: string;
  hotspots: HotspotItem[];
}

export const SERVICE_VIEWS: Record<'motor' | 'suspensao' | 'eletrica', ServiceViewData> = {
  motor: {
    id: 'motor',
    eyebrow: 'SERVIÇOS ESPECIALIZADOS',
    title: 'MOTOR & TRANSMISSÃO',
    subtitle:
      'Retífica, preparação, manutenção preventiva e performance com precisão de fábrica.',
    tags: [
      'Retífica Completa',
      'Injeção Eletrônica',
      'Troca de Correia',
      'Cabeçote & Válvulas',
      'Troca de Óleo & Filtros',
    ],
    imageSrc: '/assets/motor.jpg',
    imageAlt: 'Motor BMW TwinPower Turbo em estúdio automotivo',
    statusLabel: 'PRECISÃO DE FÁBRICA',
    statusValue: '100% CALIBRADO',
    hotspots: [
      {
        id: 'cabecote',
        title: 'CABEÇOTE / VÁLVULAS',
        description: 'Retífica e ajuste de fluxo',
        x: 64,
        y: 26,
        cardSide: 'right',
      },
      {
        id: 'injecao',
        title: 'INJEÇÃO / ADMISSÃO',
        description: 'Calibração e bicos injetores',
        x: 42,
        y: 44,
        cardSide: 'left',
      },
      {
        id: 'bloco',
        title: 'BLOCO / PISTÕES',
        description: 'Brunimento, bielas e torque de fábrica',
        x: 56,
        y: 62,
        cardSide: 'right',
      },
      {
        id: 'correias',
        title: 'CORREIAS / POLIAS',
        description: 'Sincronismo e substituição preventiva',
        x: 34,
        y: 68,
        cardSide: 'left',
      },
    ],
  },
  suspensao: {
    id: 'suspensao',
    eyebrow: 'SERVIÇOS ESPECIALIZADOS',
    title: 'SUSPENSÃO',
    subtitle:
      'Tecnologia e precisão para estabilidade, segurança e dirigibilidade.',
    tags: [
      'Amortecedores',
      'Molas Helicoidais',
      'Bucha e Pivô',
      'Braço de Controle',
      'Alinhamento 3D',
    ],
    imageSrc: '/assets/suspensao.jpg',
    imageAlt: 'Conjunto de suspensão coilover, braço de controle e disco de freio',
    statusLabel: 'GEOMETRIA & ESTABILIDADE',
    statusValue: 'ALINHAMENTO 3D',
    hotspots: [
      {
        id: 'amortecedor',
        title: 'AMORTECEDOR & MOLA',
        description: 'Absorção de impactos e estabilidade',
        x: 46,
        y: 28,
        cardSide: 'right',
      },
      {
        id: 'braco',
        title: 'BRAÇO DE CONTROLE',
        description: 'Alinhamento e cambagem precisos',
        x: 60,
        y: 43,
        cardSide: 'right',
      },
      {
        id: 'barra',
        title: 'BARRA ESTABILIZADORA',
        description: 'Redução de inclinação em curvas',
        x: 35,
        y: 58,
        cardSide: 'left',
      },
      {
        id: 'cubo',
        title: 'CUBO & DISCO DE FREIO',
        description: 'Segurança e resposta de frenagem',
        x: 72,
        y: 74,
        cardSide: 'right',
      },
    ],
  },
  eletrica: {
    id: 'eletrica',
    eyebrow: 'SISTEMAS ELÉTRICOS • DIAGNÓSTICO AVANÇADO',
    title: 'ELÉTRICA & ELETRÔNICA',
    subtitle:
      'Diagnóstico avançado, módulos, fiação, painel de instrumentos e injeção eletrônica.',
    tags: [
      'Diagnóstico Scanner',
      'Painel & Multimídia',
      'Módulos & ECU',
      'Fiação & Sensores',
      'Bateria & Alternador',
      'Iluminação LED',
    ],
    imageSrc: '/assets/eletrica.jpg',
    imageAlt: 'Interior automotivo BMW com painel digital e multimídia',
    framedImage: true,
    statusLabel: 'DIAGNÓSTICO ELETRÔNICO',
    statusValue: '100% OK',
    hotspots: [
      {
        id: 'painel',
        title: 'PAINEL & MULTIMÍDIA',
        description: 'Diagnóstico, reparo e codificação',
        x: 36,
        y: 46,
        cardSide: 'top',
      },
      {
        id: 'ecu',
        title: 'MÓDULO CENTRAL (ECU & BCM)',
        description: 'Reprogramação e leitura de falhas',
        x: 64,
        y: 48,
        cardSide: 'right',
      },
      {
        id: 'canbus',
        title: 'REDE CAN-BUS & SENSORES',
        description: 'Inspeção de comunicação e chicotes',
        x: 34,
        y: 76,
        cardSide: 'bottom',
      },
      {
        id: 'bateria',
        title: 'CARGA & BATERIA AGM',
        description: 'Alternador e controle de energia',
        x: 67,
        y: 74,
        cardSide: 'bottom',
      },
      {
        id: 'led',
        title: 'ILUMINAÇÃO ADAPTATIVA LED',
        description: 'Calibração de faróis e módulos',
        x: 16,
        y: 52,
        cardSide: 'left',
      },
    ],
  },
};

export interface WorkshopPhoto {
  id: string;
  title: string;
  subtitle: string;
  src: string;
}

export const WORKSHOP_PHOTOS: WorkshopPhoto[] = [
  {
    id: 'box-elevadores',
    title: 'Boxes de Manutenção & Elevadores',
    subtitle: 'Área ampla com iluminação LED e elevadores automotivos.',
    src: '/assets/oficina-2.jpg',
  },
  {
    id: 'diagnostico',
    title: 'Diagnóstico Computadorizado',
    subtitle: 'Leitura eletrônica avançada com scanner e osciloscópio automotivo.',
    src: '/assets/oficina-diagnostico.jpg',
  },
  {
    id: 'cabine-pintura',
    title: 'Cabine de Pintura & Estufa Pressurizada',
    subtitle: 'Ambiente climatizado com filtragem e secagem controlada de alta precisão.',
    src: '/assets/oficina-4.jpg',
  },
  {
    id: 'lavagem-detalhamento',
    title: 'Lavagem e Detalhamento Técnico',
    subtitle: 'Box isolado para lavagem técnica e detalhamento automotivo.',
    src: '/assets/oficina-1.jpg',
  },
  {
    id: 'estrutura',
    title: 'Estrutura Strong Performance',
    subtitle: 'Instalações preparadas para veículos nacionais e importados.',
    src: '/assets/oficina-3.jpg',
  },
];
