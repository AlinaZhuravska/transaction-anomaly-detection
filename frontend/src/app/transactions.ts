import {
  MoneyDto,
  TransactionDetailDto,
  TransactionFactorDto,
  TransactionListItemDto,
} from './core/api/banking-api.models';

export type TransactionLevel = 'high' | 'medium' | 'low';
export type TransactionIcon = 'bag' | 'car' | 'music' | 'transfer' | 'travel' | 'generic';
export type FactorId = TransactionFactorDto['type'];

export interface AnalysisFactor {
  readonly id: FactorId;
  readonly label: string;
  readonly description: string;
  readonly result: string;
  readonly detail: string;
  readonly tone: 'risk' | 'safe';
}

export interface AttentionTransaction {
  readonly id: string;
  readonly merchant: string;
  readonly category: string;
  readonly amount: string;
  readonly day: string;
  readonly date: string;
  readonly time: string;
  readonly location: string;
  readonly reason: string;
  readonly score: number;
  readonly level: TransactionLevel;
  readonly icon: TransactionIcon;
  readonly anomalyLabel: string;
  readonly anomalyDescription: string;
  readonly factors: readonly AnalysisFactor[];
}

const moneyFormatter = new Intl.NumberFormat('en-CH', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const integerMoneyFormatter = new Intl.NumberFormat('en-CH', {
  maximumFractionDigits: 0,
});

export function formatMoney(money: MoneyDto, showDecimals = true): string {
  const formatter = showDecimals ? moneyFormatter : integerMoneyFormatter;
  return `${money.currency} ${formatter.format(money.valueMinor / 100)}`;
}

export function formatSignedMoney(
  money: MoneyDto,
  direction: TransactionListItemDto['direction'],
): string {
  return `${direction === 'credit' ? '+' : '−'} ${formatMoney(money)}`;
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' }).format(new Date(value));
}

export function formatLongDate(value: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(value));
}

export function formatTime(value: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(value));
}

export function formatDay(value: string): string {
  const date = new Date(value);
  const today = new Date();
  const dayDifference = Math.round(
    (startOfDay(today).getTime() - startOfDay(date).getTime()) / 86_400_000,
  );
  if (dayDifference === 0) return 'Today';
  if (dayDifference === 1) return 'Yesterday';
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(date);
}

export function transactionLevel(transaction: TransactionListItemDto): TransactionLevel {
  if (transaction.attention?.level === 'high') return 'high';
  return (transaction.attention?.score ?? 0) >= 60 ? 'medium' : 'low';
}

export function toAttentionTransaction(transaction: TransactionListItemDto): AttentionTransaction {
  const detail = isTransactionDetail(transaction) ? transaction : null;
  return {
    id: transaction.id,
    merchant: transaction.merchantName,
    category: transaction.category,
    amount: formatMoney(transaction.amount),
    day: formatDay(transaction.bookedAt),
    date: formatDate(transaction.bookedAt),
    time: formatTime(transaction.bookedAt),
    location: detail ? formatLocation(detail) : '',
    reason: transaction.attention?.reason ?? '',
    score: transaction.attention?.score ?? detail?.anomaly.score ?? 0,
    level: transactionLevel(transaction),
    icon: transaction.iconKey,
    anomalyLabel: detail?.anomaly.label ?? '',
    anomalyDescription: detail?.anomaly.explanation ?? '',
    factors: detail?.anomaly.factors.map(toAnalysisFactor) ?? [],
  };
}

function toAnalysisFactor(factor: TransactionFactorDto): AnalysisFactor {
  return {
    id: factor.type,
    label: `${factor.type.charAt(0).toUpperCase()}${factor.type.slice(1)}`,
    description: factor.description,
    result: factor.result,
    detail: factor.detail,
    tone: factor.unusual ? 'risk' : 'safe',
  };
}

function isTransactionDetail(
  transaction: TransactionListItemDto,
): transaction is TransactionDetailDto {
  return 'anomaly' in transaction && transaction.anomaly !== null;
}

function formatLocation(transaction: TransactionDetailDto): string {
  if (transaction.location.channel === 'online') return 'Online transaction';
  const country = transaction.location.countryCode === 'CH'
    ? 'Switzerland'
    : transaction.location.countryCode;
  return [transaction.location.city, country].filter(Boolean).join(', ');
}

function startOfDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}
