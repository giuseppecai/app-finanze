// Icone Lucide (lucide-react, l'unica dipendenza UI ammessa), tratto 2 e currentColor come nel redesign.
// I nomi Icon* restano quelli di prima, così i componenti non cambiano.
import {
  ArrowLeftRight, ArrowRight, Calendar, ChartColumn, Check, ChevronDown, ChevronLeft, ChevronRight, Sparkles, Delete, Download,
  House, Info, Lightbulb, List, Minus, Pencil, Plus, Settings, Share, Trash2, TriangleAlert, X, type LucideIcon, type LucideProps,
} from 'lucide-react';

type IconProps = Omit<LucideProps, 'ref'>;

function make(Icon: LucideIcon, defaults: { size?: number; strokeWidth?: number } = {}) {
  const Wrapped = ({ size = defaults.size ?? 22, strokeWidth = defaults.strokeWidth ?? 2, ...rest }: IconProps) => (
    <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" focusable="false" {...rest} />
  );
  return Wrapped;
}

export const IconHouse = make(House);
export const IconList = make(List);
export const IconChart = make(ChartColumn);
export const IconSettings = make(Settings);
export const IconPlus = make(Plus);
export const IconClose = make(X);
export const IconCalendar = make(Calendar, { size: 20 });
export const IconBack = make(ChevronLeft, { size: 24, strokeWidth: 2.4 });
export const IconChevronRight = make(ChevronRight, { size: 18 });
export const IconChevronDown = make(ChevronDown, { size: 18 });
export const IconBackspace = make(Delete, { size: 24 });
export const IconCheck = make(Check, { size: 18, strokeWidth: 3 });
export const IconMinus = make(Minus);
export const IconAlert = make(TriangleAlert, { size: 18 });
export const IconShare = make(Share, { size: 20 });
export const IconCompare = make(ArrowLeftRight, { size: 20 });
export const IconPencil = make(Pencil, { size: 15 });
export const IconArrowRight = make(ArrowRight, { size: 18 });
export const IconDownload = make(Download, { size: 20 });
export const IconInfo = make(Info, { size: 18 });
export const IconLightbulb = make(Lightbulb, { size: 18 });
export const IconTrash = make(Trash2, { size: 18 });
export const IconSparkles = make(Sparkles, { size: 15 });
