package com.hackatonebern.banking.service;

import com.hackatonebern.banking.api.ApiModels.*;
import com.hackatonebern.banking.integration.ml.MlApiModels.PredictionContext;
import com.hackatonebern.banking.integration.ml.MlApiModels.PredictionRequest;
import com.hackatonebern.banking.integration.ml.MlApiModels.PredictionResponse;
import com.hackatonebern.banking.integration.ml.MlPredictionClient;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class BankingDataService {
    private static final String CHF = "CHF";
    private static final String UPDATED_AT = "2026-08-22T14:32:00+02:00";

    private final UserSummary user = new UserSummary(
            "usr_mira_001", "Mira", "Europe/Zurich", "en-CH"
    );

    private final MlPredictionClient mlPredictionClient;
    private final Map<String, TransactionDetail> transactions = new ConcurrentHashMap<>();
    private final Map<String, PredictionResponse> predictionCache = new ConcurrentHashMap<>();
    private final Map<String, PredictionContext> predictionContexts;
    private final List<Account> accounts;
    private final List<Subscription> subscriptions;

    public BankingDataService(MlPredictionClient mlPredictionClient) {
        this.mlPredictionClient = mlPredictionClient;
        transactions.put("apple-store", appleStoreTransaction());
        transactions.put("uber", uberTransaction());
        transactions.put("spotify", spotifyTransaction());
        transactions.put("salary", salaryTransaction());

        predictionContexts = Map.of(
                "apple-store", new PredictionContext(24300L, null, 3, 0.0, 8.0),
                "uber", new PredictionContext(5210L, null, 18, 28.0, 8.0),
                "spotify", new PredictionContext(null, 790L, 12, null, null)
        );

        accounts = List.of(
                new Account(
                        "everyday", "Everyday account", "current", "CH93 ···· 4821", CHF,
                        money(592050), money(592050), "Main spending account", null, null
                ),
                new Account(
                        "savings", "Savings goal", "savings", "CH62 ···· 1904", CHF,
                        money(215000), money(215000), "Savings account", 1.25, null
                ),
                new Account(
                        "travel", "Travel wallet", "multi_currency", "CH28 ···· 7740", CHF,
                        money(35000), money(35000), "Multi-currency travel account", null,
                        List.of("CHF", "EUR")
                )
        );

        subscriptions = List.of(
                new Subscription(
                        "spotify", "Spotify", "Individual plan", "spotify", money(990), money(790),
                        "monthly", "2026-09-20", "changed", "everyday", 25, 12
                ),
                new Subscription(
                        "netflix", "Netflix", "Standard plan", "netflix", money(1890), null,
                        "monthly", "2026-08-28", "upcoming", "everyday", null, 12
                ),
                new Subscription(
                        "adobe", "Adobe Creative Cloud", "Photography plan", "adobe", money(2000), null,
                        "monthly", "2026-09-04", "active", "everyday", null, 12
                ),
                new Subscription(
                        "icloud", "iCloud+", "200 GB storage", "icloud", money(290), null,
                        "monthly", "2026-09-12", "active", "everyday", null, 12
                )
        );
    }

    public Dashboard dashboard(String period) {
        Pulse pulse = switch (period) {
            case "30d" -> pulse(93, 93, 5, 2);
            case "90d" -> pulse(91, 91, 7, 2);
            default -> pulse(94, 94, 4, 2);
        };
        return new Dashboard(
                user,
                period,
                money(842050),
                pulse,
                List.of(
                        transaction("apple-store").asListItem(),
                        transaction("uber").asListItem(),
                        transaction("spotify").asListItem()
                )
        );
    }

    public List<Account> accounts() {
        return accounts;
    }

    public List<TransactionListItem> accountTransactions(String accountId) {
        requireAccount(accountId);
        if (accountId.equals("everyday")) {
            return List.of(
                    transaction("apple-store").asListItem(),
                    transaction("uber").asListItem(),
                    transaction("salary").asListItem(),
                    transaction("spotify").asListItem()
            );
        }
        if (accountId.equals("savings")) {
            return List.of(
                    genericTransaction("savings-transfer-aug", "savings", "Monthly transfer", "Savings", "transfer", 35000, "credit", "2026-08-18T09:00:00+02:00"),
                    genericTransaction("savings-interest-jul", "savings", "Interest payment", "Interest", "transfer", 218, "credit", "2026-07-31T23:59:00+02:00")
            );
        }
        return List.of(
                genericTransaction("travel-sbb", "travel", "SBB Mobile", "Transport", "travel", 4200, "debit", "2026-08-19T17:24:00+02:00"),
                genericTransaction("travel-topup", "travel", "Account top up", "Transfer", "transfer", 25000, "credit", "2026-08-15T10:12:00+02:00"),
                genericTransaction("travel-hotel", "travel", "Hotel Alpenblick", "Travel", "travel", 18400, "debit", "2026-08-12T19:41:00+02:00")
        );
    }

    public CashFlow cashFlow(String accountId, String period) {
        requireAccount(accountId);
        if (accountId.equals("everyday")) {
            return new CashFlow(accountId, period, money(685000), money(490985), money(194015), 28);
        }
        if (accountId.equals("savings")) {
            return new CashFlow(accountId, period, money(35218), money(0), money(35218), 100);
        }
        return new CashFlow(accountId, period, money(25000), money(22600), money(2400), 10);
    }

    public TransactionDetail transaction(String transactionId) {
        TransactionDetail transaction = requireTransaction(transactionId);
        if (transaction.anomaly() == null) {
            return transaction;
        }

        PredictionResponse cached = predictionCache.get(transactionId);
        if (cached != null) {
            return withPrediction(transaction, cached);
        }

        PredictionContext context = predictionContexts.getOrDefault(
                transactionId,
                PredictionContext.empty()
        );
        return mlPredictionClient.predict(PredictionRequest.from(transaction, context))
                .map(prediction -> {
                    predictionCache.put(transactionId, prediction);
                    return withPrediction(transaction, prediction);
                })
                .orElse(transaction);
    }

    public DailyActivitySummary activitySummary(String date) {
        return new DailyActivitySummary(
                date,
                user.id(),
                "A mostly familiar day, with one larger purchase.",
                "Your Apple Store payment accounts for most of today's spending. Your Uber ride began outside your usual area, while Spotify renewed at a slightly higher price. Everything else matches your normal pattern.",
                pulse(94, 94, 4, 2),
                money(154830),
                List.of("apple-store", "uber", "spotify"),
                new TopCategory("Electronics", money(148000)),
                new ActivityInsight(
                        "subscription_price_change",
                        "Your recurring payments are changing.",
                        "Spotify is the first subscription price increase detected this month.",
                        "spotify"
                )
        );
    }

    public SubscriptionSummary subscriptionSummary() {
        return new SubscriptionSummary(
                money(5170), money(200), 4, 1, "netflix", subscriptions
        );
    }

    public SubscriptionRecommendation subscriptionRecommendation(String subscriptionId) {
        requireSubscription(subscriptionId);
        if (!subscriptionId.equals("spotify")) {
            return new SubscriptionRecommendation(
                    "rec_" + subscriptionId,
                    subscriptionId,
                    UPDATED_AT,
                    "transaction_history",
                    60,
                    "This recurring payment is included in your monthly subscription total.",
                    List.of(new RecommendationEvidence("Payment frequency", "Monthly", "Detected from recurring account transactions")),
                    List.of(new SavingsOption("keep", "Keep my plan", money(0), money(0), money(5170)))
            );
        }
        return new SubscriptionRecommendation(
                "rec_spotify_001",
                "spotify",
                UPDATED_AT,
                "transaction_history",
                86,
                "The recurring monthly charge increased from CHF 7.90 to CHF 9.90.",
                List.of(
                        new RecommendationEvidence("Previous charge", "CHF 7.90", "Detected in the previous monthly payment"),
                        new RecommendationEvidence("Payments detected", "12 months", "CHF 96.80 paid in the last 12 payments"),
                        new RecommendationEvidence("Price change", "+25%", "The monthly charge is now CHF 9.90")
                ),
                List.of(
                        new SavingsOption("cancel", "Cancel Spotify", money(990), money(11880), money(4180)),
                        new SavingsOption("pause", "Pause for 3 months", money(990), money(2970), money(4180)),
                        new SavingsOption("keep", "Keep my plan", money(0), money(0), money(5170))
                )
        );
    }

    public TransactionDecisionResponse recordDecision(String transactionId, String decision) {
        TransactionDetail current = requireTransaction(transactionId);
        transactions.put(transactionId, current.withDecision(decision));
        boolean unrecognized = decision.equals("unrecognized");
        return new TransactionDecisionResponse(
                transactionId,
                decision,
                OffsetDateTime.now(ZoneOffset.UTC).toString(),
                unrecognized ? "fraud-" + transactionId : null,
                unrecognized ? "temporarily_frozen" : "active",
                unrecognized ? "in_progress" : "not_required"
        );
    }

    public String statementCsv(String accountId, String month) {
        List<TransactionListItem> items = accountTransactions(accountId);
        StringBuilder csv = new StringBuilder("id,merchant,category,bookedAt,direction,amountMinor,currency,status\n");
        items.forEach(item -> csv.append(String.join(",",
                item.id(),
                csvValue(item.merchantName()),
                csvValue(item.category()),
                item.bookedAt(),
                item.direction(),
                Long.toString(item.amount().valueMinor()),
                item.amount().currency(),
                item.status()
        )).append('\n'));
        return csv.toString();
    }

    private String csvValue(String value) {
        return '"' + value.replace("\"", "\"\"") + '"';
    }

    private Account requireAccount(String accountId) {
        return accounts.stream()
                .filter(account -> account.id().equals(accountId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Account not found: " + accountId));
    }

    private TransactionDetail requireTransaction(String transactionId) {
        TransactionDetail transaction = transactions.get(transactionId);
        if (transaction == null) {
            throw new ResourceNotFoundException("Transaction not found: " + transactionId);
        }
        return transaction;
    }

    private TransactionDetail withPrediction(
            TransactionDetail transaction,
            PredictionResponse prediction
    ) {
        List<TransactionFactor> factors = prediction.factors().stream()
                .map(factor -> new TransactionFactor(
                        factor.type(),
                        factor.result(),
                        factor.description(),
                        factor.detail(),
                        factor.unusual()
                ))
                .toList();
        Attention attention = prediction.level().equals("normal")
                ? null
                : new Attention(
                        prediction.score(),
                        prediction.level(),
                        factors.stream()
                                .filter(TransactionFactor::unusual)
                                .findFirst()
                                .map(TransactionFactor::description)
                                .orElse(prediction.label())
                );
        Anomaly anomaly = new Anomaly(
                prediction.score(),
                prediction.level(),
                prediction.label(),
                prediction.explanation(),
                factors
        );
        return transaction.withAnalysis(attention, anomaly);
    }

    private Subscription requireSubscription(String subscriptionId) {
        return subscriptions.stream()
                .filter(subscription -> subscription.id().equals(subscriptionId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Subscription not found: " + subscriptionId));
    }

    private Money money(long valueMinor) {
        return new Money(CHF, valueMinor);
    }

    private Pulse pulse(int score, int normal, int unusual, int high) {
        return new Pulse(score, "normal", UPDATED_AT, new PulseDistribution(normal, unusual, high));
    }

    private TransactionListItem genericTransaction(
            String id,
            String accountId,
            String merchant,
            String category,
            String iconKey,
            long amountMinor,
            String direction,
            String bookedAt
    ) {
        return new TransactionListItem(
                id, accountId, merchant, category, iconKey, money(amountMinor),
                direction, bookedAt, "completed", null
        );
    }

    private TransactionDetail appleStoreTransaction() {
        Attention attention = new Attention(87, "high", "Unusually high amount");
        return new TransactionDetail(
                "apple-store", "everyday", "Apple Store", "Electronics", "bag", money(148000),
                "debit", "2026-08-22T14:32:00+02:00", "completed", attention,
                new TransactionLocation("Zürich", "CH", "physical"),
                new Anomaly(
                        87, "high", "High anomaly",
                        "This transaction is very different from your normal spending pattern.",
                        List.of(
                                new TransactionFactor("amount", "6.1× higher", "6.1× higher than your usual electronics purchases", "Your typical electronics purchase is around CHF 243.", true),
                                new TransactionFactor("merchant", "Familiar", "You have purchased here before", "Three verified Apple Store purchases were detected in the last year.", false),
                                new TransactionFactor("location", "Normal", "Location is consistent with your normal activity", "Zürich matches your usual card activity area.", false),
                                new TransactionFactor("time", "Normal", "Transaction time is normal for you", "Afternoon purchases are common in your activity history.", false)
                        )
                ),
                "pending"
        );
    }

    private TransactionDetail uberTransaction() {
        Attention attention = new Attention(62, "unusual", "Unusual location");
        return new TransactionDetail(
                "uber", "everyday", "Uber", "Transport", "car", money(5840),
                "debit", "2026-08-22T11:05:00+02:00", "completed", attention,
                new TransactionLocation("Winterthur", "CH", "physical"),
                new Anomaly(
                        62, "unusual", "Unusual activity",
                        "The location differs from where you usually book rides.",
                        List.of(
                                new TransactionFactor("amount", "Normal", "Similar to your usual transport spending", "Your average ride payment is CHF 52.10.", false),
                                new TransactionFactor("merchant", "Familiar", "You use this merchant regularly", "Eighteen verified Uber payments were detected in the last six months.", false),
                                new TransactionFactor("location", "28 km away", "Booking started outside your usual area", "Most rides begin within 8 km of central Zürich.", true),
                                new TransactionFactor("time", "Normal", "Transaction time is normal for you", "Late-morning rides match your usual activity.", false)
                        )
                ),
                "pending"
        );
    }

    private TransactionDetail spotifyTransaction() {
        Attention attention = new Attention(51, "unusual", "Subscription changed");
        return new TransactionDetail(
                "spotify", "everyday", "Spotify", "Subscriptions", "music", money(990),
                "debit", "2026-08-21T08:15:00+02:00", "completed", attention,
                new TransactionLocation(null, null, "online"),
                new Anomaly(
                        51, "unusual", "Unusual activity",
                        "This recurring payment changed from its usual amount.",
                        List.of(
                                new TransactionFactor("amount", "25% higher", "CHF 2.00 higher than your previous payment", "Your previous monthly Spotify payment was CHF 7.90.", true),
                                new TransactionFactor("merchant", "Familiar", "This is a recurring subscription", "Monthly Spotify payments were detected for more than a year.", false),
                                new TransactionFactor("location", "Normal", "Processed as an online payment", "This matches the payment channel used for prior renewals.", false),
                                new TransactionFactor("time", "Normal", "Renewal date matches your billing cycle", "The subscription renews around the 20th of each month.", false)
                        )
                ),
                "pending"
        );
    }

    private TransactionDetail salaryTransaction() {
        return new TransactionDetail(
                "salary", "everyday", "Salary", "Income", "transfer", money(685000),
                "credit", "2026-08-22T08:00:00+02:00", "completed", null,
                new TransactionLocation(null, null, "online"), null, "recognized"
        );
    }
}
