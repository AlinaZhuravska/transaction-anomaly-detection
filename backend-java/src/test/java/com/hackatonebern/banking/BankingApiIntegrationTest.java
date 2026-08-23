package com.hackatonebern.banking;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "banking.ml.enabled=false"
)
class BankingApiIntegrationTest {
    @LocalServerPort
    private int port;

    private final HttpClient client = HttpClient.newHttpClient();

    @Test
    void exposesEveryAngularGetEndpoint() throws Exception {
        assertOk("/health", "\"status\":\"ok\"");
        assertOk("/api/v1/dashboard?period=30d", "\"period\":\"30d\"");
        assertOk("/api/v1/dashboard?period=90d", "\"period\":\"90d\"");
        assertOk("/api/v1/accounts", "\"id\":\"everyday\"");
        assertOk("/api/v1/accounts/everyday/transactions", "\"merchantName\":\"Apple Store\"");
        assertOk("/api/v1/accounts/everyday/cash-flow?period=2026-08", "\"retainedPercentage\":28");
        assertOk("/api/v1/activity-summary?date=2026-08-22", "\"headline\"");
        assertOk("/api/v1/transactions/apple-store", "\"score\":87");
        assertOk("/api/v1/subscriptions", "\"monthlyTotal\"");
        assertOk("/api/v1/subscriptions/spotify/recommendation", "\"source\":\"transaction_history\"");
        assertOk("/api/v1/accounts/everyday/statements/2026-08", "merchant");
    }

    @Test
    void recordsRecognizedAndUnrecognizedDecisions() throws Exception {
        HttpResponse<String> recognized = postJson(
                "/api/v1/transactions/apple-store/decision",
                "{\"decision\":\"recognized\"}"
        );
        assertThat(recognized.statusCode()).isEqualTo(200);
        assertThat(recognized.body()).contains("\"decision\":\"recognized\"");
        assertThat(recognized.body()).contains("\"cardStatus\":\"active\"");

        HttpResponse<String> unrecognized = postJson(
                "/api/v1/transactions/uber/decision",
                "{\"decision\":\"unrecognized\"}"
        );
        assertThat(unrecognized.statusCode()).isEqualTo(200);
        assertThat(unrecognized.body()).contains("\"cardStatus\":\"temporarily_frozen\"");
        assertThat(unrecognized.body()).contains("\"reviewStatus\":\"in_progress\"");
    }

    @Test
    void rejectsInvalidInputAndUnknownResources() throws Exception {
        assertThat(get("/api/v1/dashboard?period=year").statusCode()).isEqualTo(400);
        assertThat(get("/api/v1/transactions/missing").statusCode()).isEqualTo(404);
        assertThat(get("/api/v1/accounts/everyday/cash-flow?period=August").statusCode()).isEqualTo(400);

        HttpResponse<String> invalidDecision = postJson(
                "/api/v1/transactions/apple-store/decision",
                "{\"decision\":\"maybe\"}"
        );
        assertThat(invalidDecision.statusCode()).isEqualTo(400);
    }

    private void assertOk(String path, String expectedBodyPart) throws Exception {
        HttpResponse<String> response = get(path);
        assertThat(response.statusCode()).as(path).isEqualTo(200);
        assertThat(response.body()).as(path).contains(expectedBodyPart);
    }

    private HttpResponse<String> get(String path) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(uri(path)).GET().build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> postJson(String path, String body) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(uri(path))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private URI uri(String path) {
        return URI.create("http://127.0.0.1:" + port + path);
    }
}
