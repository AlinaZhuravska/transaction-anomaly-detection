package com.hackatonebern.banking.api;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.util.List;

public final class ApiModels {
    private ApiModels() {
    }

    public record Money(String currency, long valueMinor) {
    }

    public record UserSummary(String id, String firstName, String timezone, String locale) {
    }

    public record PulseDistribution(int normal, int unusual, int high) {
    }

    public record Pulse(int score, String status, String updatedAt, PulseDistribution distribution) {
    }

    public record Attention(int score, String level, String reason) {
    }

    public record TransactionListItem(
            String id,
            String accountId,
            String merchantName,
            String category,
            String iconKey,
            Money amount,
            String direction,
            String bookedAt,
            String status,
            Attention attention
    ) {
    }

    public record Dashboard(
            UserSummary user,
            String period,
            Money totalBalance,
            Pulse pulse,
            List<TransactionListItem> attentionTransactions
    ) {
    }

    public record Account(
            String id,
            String name,
            String type,
            String maskedIban,
            String primaryCurrency,
            Money currentBalance,
            Money availableBalance,
            String description,
            Double interestRatePercent,
            List<String> supportedCurrencies
    ) {
    }

    public record CashFlow(
            String accountId,
            String period,
            Money income,
            Money spending,
            Money retained,
            int retainedPercentage
    ) {
    }

    public record TransactionLocation(String city, String countryCode, String channel) {
    }

    public record TransactionFactor(
            String type,
            String result,
            String description,
            String detail,
            boolean unusual
    ) {
    }

    public record Anomaly(
            int score,
            String level,
            String label,
            String explanation,
            List<TransactionFactor> factors
    ) {
    }

    public record TransactionDetail(
            String id,
            String accountId,
            String merchantName,
            String category,
            String iconKey,
            Money amount,
            String direction,
            String bookedAt,
            String status,
            Attention attention,
            TransactionLocation location,
            Anomaly anomaly,
            String userDecision
    ) {
        public TransactionListItem asListItem() {
            return new TransactionListItem(
                    id, accountId, merchantName, category, iconKey, amount,
                    direction, bookedAt, status, attention
            );
        }

        public TransactionDetail withDecision(String decision) {
            return new TransactionDetail(
                    id, accountId, merchantName, category, iconKey, amount,
                    direction, bookedAt, status, attention, location, anomaly, decision
            );
        }

        public TransactionDetail withAnalysis(Attention newAttention, Anomaly newAnomaly) {
            return new TransactionDetail(
                    id, accountId, merchantName, category, iconKey, amount,
                    direction, bookedAt, status, newAttention, location, newAnomaly, userDecision
            );
        }
    }

    public record TopCategory(String name, Money amount) {
    }

    public record ActivityInsight(String type, String title, String description, String subscriptionId) {
    }

    public record DailyActivitySummary(
            String date,
            String userId,
            String headline,
            String narrative,
            Pulse pulse,
            Money reviewedSpending,
            List<String> highlightedTransactionIds,
            TopCategory topCategory,
            ActivityInsight insight
    ) {
    }

    public record Subscription(
            String id,
            String merchantName,
            String planName,
            String iconKey,
            Money currentAmount,
            Money previousAmount,
            String billingCycle,
            String nextRenewalAt,
            String status,
            String paymentAccountId,
            Integer detectedPriceChangePercentage,
            int detectedPaymentCountLast12Months
    ) {
    }

    public record SubscriptionSummary(
            Money monthlyTotal,
            Money monthlyChange,
            int activeCount,
            int priceChangeCount,
            String nextRenewalSubscriptionId,
            List<Subscription> subscriptions
    ) {
    }

    public record RecommendationEvidence(String label, String value, String detail) {
    }

    public record SavingsOption(
            String type,
            String label,
            Money monthlySaving,
            Money yearlySaving,
            Money projectedMonthlySubscriptionTotal
    ) {
    }

    public record SubscriptionRecommendation(
            String id,
            String subscriptionId,
            String generatedAt,
            String source,
            int confidencePercentage,
            String reason,
            List<RecommendationEvidence> evidence,
            List<SavingsOption> options
    ) {
    }

    public record TransactionDecisionRequest(
            @NotNull
            @Pattern(regexp = "recognized|unrecognized")
            String decision
    ) {
    }

    public record TransactionDecisionResponse(
            String transactionId,
            String decision,
            String recordedAt,
            String caseId,
            String cardStatus,
            String reviewStatus
    ) {
    }

    public record ApiError(String code, String message, String timestamp) {
    }
}
