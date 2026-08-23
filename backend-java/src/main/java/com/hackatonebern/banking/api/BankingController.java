package com.hackatonebern.banking.api;

import com.hackatonebern.banking.api.ApiModels.*;
import com.hackatonebern.banking.service.BankingDataService;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/v1")
public class BankingController {
    private static final Set<String> PULSE_PERIODS = Set.of("month", "30d", "90d");
    private final BankingDataService dataService;

    public BankingController(BankingDataService dataService) {
        this.dataService = dataService;
    }

    @GetMapping("/dashboard")
    public Dashboard dashboard(@RequestParam(defaultValue = "month") String period) {
        if (!PULSE_PERIODS.contains(period)) {
            throw new IllegalArgumentException("period must be one of: month, 30d, 90d");
        }
        return dataService.dashboard(period);
    }

    @GetMapping("/accounts")
    public List<Account> accounts() {
        return dataService.accounts();
    }

    @GetMapping("/accounts/{accountId}/transactions")
    public List<TransactionListItem> accountTransactions(@PathVariable String accountId) {
        return dataService.accountTransactions(accountId);
    }

    @GetMapping("/accounts/{accountId}/cash-flow")
    public CashFlow accountCashFlow(
            @PathVariable String accountId,
            @RequestParam String period
    ) {
        parseMonth(period);
        return dataService.cashFlow(accountId, period);
    }

    @GetMapping("/activity-summary")
    public DailyActivitySummary activitySummary(@RequestParam LocalDate date) {
        return dataService.activitySummary(date.toString());
    }

    @GetMapping("/transactions/{transactionId}")
    public TransactionDetail transaction(@PathVariable String transactionId) {
        return dataService.transaction(transactionId);
    }

    @PostMapping("/transactions/{transactionId}/decision")
    public TransactionDecisionResponse submitDecision(
            @PathVariable String transactionId,
            @Valid @RequestBody TransactionDecisionRequest request
    ) {
        return dataService.recordDecision(transactionId, request.decision());
    }

    @GetMapping("/subscriptions")
    public SubscriptionSummary subscriptions() {
        return dataService.subscriptionSummary();
    }

    @GetMapping("/subscriptions/{subscriptionId}/recommendation")
    public SubscriptionRecommendation subscriptionRecommendation(@PathVariable String subscriptionId) {
        return dataService.subscriptionRecommendation(subscriptionId);
    }

    @GetMapping(value = "/accounts/{accountId}/statements/{month}", produces = "text/csv")
    public ResponseEntity<String> statement(
            @PathVariable String accountId,
            @PathVariable String month
    ) {
        parseMonth(month);
        String filename = "statement-%s-%s.csv".formatted(accountId, month);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("text/csv"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .body(dataService.statementCsv(accountId, month));
    }

    private void parseMonth(String value) {
        try {
            YearMonth.parse(value);
        } catch (DateTimeParseException exception) {
            throw new IllegalArgumentException("period must use YYYY-MM format", exception);
        }
    }
}
