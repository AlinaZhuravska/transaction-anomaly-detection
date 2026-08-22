package com.hackatonebern.banking.integration.ml;

import com.hackatonebern.banking.integration.ml.MlApiModels.PredictionContext;
import com.hackatonebern.banking.integration.ml.MlApiModels.PredictionLocation;
import com.hackatonebern.banking.integration.ml.MlApiModels.PredictionRequest;
import com.hackatonebern.banking.integration.ml.MlApiModels.PredictionResponse;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

class FastApiMlPredictionClientTest {
    @Test
    void sendsTheTypedContractToFastApiAndReadsThePrediction() throws Exception {
        AtomicReference<String> capturedBody = new AtomicReference<>();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/predict", exchange -> {
            capturedBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] response = """
                    {
                      "transactionId":"apple-store",
                      "score":87,
                      "level":"high",
                      "label":"High anomaly",
                      "explanation":"The amount differs from the usual pattern.",
                      "factors":[{
                        "type":"amount",
                        "result":"6.1× higher",
                        "description":"The amount is higher than usual",
                        "detail":"Typical amount CHF 243.00",
                        "unusual":true
                      }],
                      "modelVersion":"baseline-anomaly-v1",
                      "predictedAt":"2026-08-22T14:32:05Z"
                    }
                    """.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, response.length);
            exchange.getResponseBody().write(response);
            exchange.close();
        });
        server.start();

        try {
            FastApiMlPredictionClient client = new FastApiMlPredictionClient(
                    true,
                    "http://127.0.0.1:" + server.getAddress().getPort(),
                    Duration.ofSeconds(1)
            );
            PredictionRequest request = new PredictionRequest(
                    "apple-store",
                    "everyday",
                    148000,
                    "CHF",
                    "Apple Store",
                    "Electronics",
                    "2026-08-22T14:32:00+02:00",
                    new PredictionLocation("Zürich", "CH", "physical"),
                    new PredictionContext(24300L, null, 3, 0.0, 8.0)
            );

            Optional<PredictionResponse> prediction = client.predict(request);

            assertThat(prediction).isPresent();
            assertThat(prediction.orElseThrow().score()).isEqualTo(87);
            assertThat(prediction.orElseThrow().modelVersion()).isEqualTo("baseline-anomaly-v1");
            assertThat(capturedBody.get()).contains("\"transactionId\":\"apple-store\"");
            assertThat(capturedBody.get()).contains("\"typicalAmountMinor\":24300");
        } finally {
            server.stop(0);
        }
    }
}
