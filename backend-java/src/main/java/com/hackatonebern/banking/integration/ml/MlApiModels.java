package com.hackatonebern.banking.integration.ml;

import com.hackatonebern.banking.api.ApiModels.TransactionDetail;

import java.util.List;

public final class MlApiModels {
    private MlApiModels() {
    }

    public record PredictionLocation(String city, String countryCode, String channel) {
    }

    public record PredictionContext(
            Long typicalAmountMinor,
            Long previousRecurringAmountMinor,
            int verifiedMerchantCount,
            Double locationDistanceKm,
            Double usualLocationRadiusKm
    ) {
        public static PredictionContext empty() {
            return new PredictionContext(null, null, 0, null, null);
        }
    }

    public record PredictionRequest(
            String transactionId,
            String accountId,
            long amountMinor,
            String currency,
            String merchantName,
            String category,
            String bookedAt,
            PredictionLocation location,
            PredictionContext context
    ) {
        public static PredictionRequest from(
                TransactionDetail transaction,
                PredictionContext context
        ) {
            return new PredictionRequest(
                    transaction.id(),
                    transaction.accountId(),
                    transaction.amount().valueMinor(),
                    transaction.amount().currency(),
                    transaction.merchantName(),
                    transaction.category(),
                    transaction.bookedAt(),
                    new PredictionLocation(
                            transaction.location().city(),
                            transaction.location().countryCode(),
                            transaction.location().channel()
                    ),
                    context
            );
        }
    }

    public record PredictionFactor(
            String type,
            String result,
            String description,
            String detail,
            boolean unusual
    ) {
    }

    public record PredictionResponse(
            String transactionId,
            int score,
            String level,
            String label,
            String explanation,
            List<PredictionFactor> factors,
            String modelVersion,
            String predictedAt
    ) {
    }
}
