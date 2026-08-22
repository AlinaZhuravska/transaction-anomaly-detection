export type TransactionLevel = 'high' | 'medium' | 'low';
export type TransactionIcon = 'bag' | 'car' | 'music';
export type FactorId = 'amount' | 'merchant' | 'location' | 'time';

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

export const ATTENTION_TRANSACTIONS: readonly AttentionTransaction[] = [
  {
    id: 'apple-store',
    merchant: 'Apple Store',
    category: 'Electronics',
    amount: 'CHF 1,480.00',
    day: 'Today',
    date: '21 Aug',
    time: '14:32',
    location: 'Zürich, Switzerland',
    reason: 'Unusually high amount',
    score: 87,
    level: 'high',
    icon: 'bag',
    anomalyLabel: 'High anomaly',
    anomalyDescription: 'This transaction is very different from your normal spending pattern.',
    factors: [
      { id: 'amount', label: 'Amount', description: '6.1× higher than your usual electronics purchases', result: '6.1× higher', detail: 'Your typical electronics purchase is around CHF 243.', tone: 'risk' },
      { id: 'merchant', label: 'Merchant', description: 'You’ve purchased here before', result: 'Familiar', detail: 'You made three verified Apple Store purchases in the last year.', tone: 'safe' },
      { id: 'location', label: 'Location', description: 'Location is consistent with your normal activity', result: 'Normal', detail: 'Zürich matches your usual card activity area.', tone: 'safe' },
      { id: 'time', label: 'Time', description: 'Transaction time is normal for you', result: 'Normal', detail: 'Afternoon purchases are common in your activity history.', tone: 'safe' },
    ],
  },
  {
    id: 'uber',
    merchant: 'Uber',
    category: 'Transport',
    amount: 'CHF 58.40',
    day: 'Today',
    date: '21 Aug',
    time: '11:05',
    location: 'Winterthur, Switzerland',
    reason: 'Unusual location',
    score: 62,
    level: 'medium',
    icon: 'car',
    anomalyLabel: 'Unusual activity',
    anomalyDescription: 'The location differs from where you usually book rides.',
    factors: [
      { id: 'amount', label: 'Amount', description: 'Similar to your usual transport spending', result: 'Normal', detail: 'Your average ride payment is CHF 52.10.', tone: 'safe' },
      { id: 'merchant', label: 'Merchant', description: 'You use this merchant regularly', result: 'Familiar', detail: 'You have 18 verified Uber payments in the last six months.', tone: 'safe' },
      { id: 'location', label: 'Location', description: 'Booking started outside your usual area', result: '28 km away', detail: 'Most of your rides begin within 8 km of central Zürich.', tone: 'risk' },
      { id: 'time', label: 'Time', description: 'Transaction time is normal for you', result: 'Normal', detail: 'Late-morning rides match your usual activity.', tone: 'safe' },
    ],
  },
  {
    id: 'spotify',
    merchant: 'Spotify',
    category: 'Subscriptions',
    amount: 'CHF 9.90',
    day: 'Yesterday',
    date: '20 Aug',
    time: '08:15',
    location: 'Online transaction',
    reason: 'Subscription changed',
    score: 51,
    level: 'low',
    icon: 'music',
    anomalyLabel: 'Unusual activity',
    anomalyDescription: 'This recurring payment changed from its usual amount.',
    factors: [
      { id: 'amount', label: 'Amount', description: 'CHF 2.00 higher than your previous payment', result: '25% higher', detail: 'Your previous monthly Spotify payment was CHF 7.90.', tone: 'risk' },
      { id: 'merchant', label: 'Merchant', description: 'This is a recurring subscription', result: 'Familiar', detail: 'Spotify has billed this account monthly for over a year.', tone: 'safe' },
      { id: 'location', label: 'Location', description: 'Processed as an online payment', result: 'Normal', detail: 'This matches the payment channel used for prior renewals.', tone: 'safe' },
      { id: 'time', label: 'Time', description: 'Renewal date matches your billing cycle', result: 'Normal', detail: 'The subscription renews around the 20th of each month.', tone: 'safe' },
    ],
  },
];

export function findAttentionTransaction(id: string | null): AttentionTransaction {
  return ATTENTION_TRANSACTIONS.find((transaction) => transaction.id === id) ?? ATTENTION_TRANSACTIONS[0];
}
