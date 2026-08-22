package com.hackatonebern.banking.service;

import com.hackatonebern.banking.api.ApiModels.TransactionDetail;
import com.hackatonebern.banking.integration.ml.MlApiModels.PredictionFactor;
import com.hackatonebern.banking.integration.ml.MlApiModels.PredictionResponse;
import com.hackatonebern.banking.integration.ml.MlPredictionClient;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

class BankingDataServicePredictionTest {
    @Test
    void mapsPythonPredictionIntoTheAngularTransactionContract() {
        MlPredictionClient client = request -> Optional.of(new PredictionResponse(
                request.transactionId(),
                91,
                "high",
                "ML high anomaly",
                "Prediction produced by the Python model.",
                List.of(new PredictionFactor(
                        "amount",
                        "7.0× higher",
                        "Model-detected amount difference",
                        "Derived from the account history.",
                        true
                )),
                "test-model-v2",
                "2026-08-22T14:32:05Z"
        ));
        BankingDataService service = new BankingDataService(client);

        TransactionDetail transaction = service.transaction("apple-store");

        assertThat(transaction.anomaly().score()).isEqualTo(91);
        assertThat(transaction.anomaly().label()).isEqualTo("ML high anomaly");
        assertThat(transaction.anomaly().factors()).hasSize(1);
        assertThat(transaction.attention().reason()).isEqualTo("Model-detected amount difference");
    }
}
