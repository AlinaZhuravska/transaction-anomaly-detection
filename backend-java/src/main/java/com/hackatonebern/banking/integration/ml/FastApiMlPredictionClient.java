package com.hackatonebern.banking.integration.ml;

import com.hackatonebern.banking.integration.ml.MlApiModels.PredictionRequest;
import com.hackatonebern.banking.integration.ml.MlApiModels.PredictionResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Optional;

@Service
public class FastApiMlPredictionClient implements MlPredictionClient {
    private static final Logger LOGGER = LoggerFactory.getLogger(FastApiMlPredictionClient.class);

    private final RestClient restClient;
    private final boolean enabled;

    public FastApiMlPredictionClient(
            @Value("${banking.ml.enabled:true}") boolean enabled,
            @Value("${banking.ml.base-url:http://localhost:8000}") String baseUrl,
            @Value("${banking.ml.timeout:2s}") Duration timeout
    ) {
        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(timeout)
                .version(HttpClient.Version.HTTP_1_1)
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(timeout);
        this.restClient = RestClient.builder()
                .baseUrl(stripTrailingSlash(baseUrl))
                .requestFactory(requestFactory)
                .build();
        this.enabled = enabled;
    }

    @Override
    public Optional<PredictionResponse> predict(PredictionRequest request) {
        if (!enabled) {
            return Optional.empty();
        }
        try {
            PredictionResponse response = restClient.post()
                    .uri("/predict")
                    .body(request)
                    .retrieve()
                    .body(PredictionResponse.class);
            if (response == null || !request.transactionId().equals(response.transactionId())) {
                LOGGER.warn("Python ML API returned an invalid prediction for {}", request.transactionId());
                return Optional.empty();
            }
            return Optional.of(response);
        } catch (RestClientResponseException exception) {
            LOGGER.warn(
                    "Python ML API rejected transaction {} with status {}: {}",
                    request.transactionId(),
                    exception.getStatusCode(),
                    exception.getResponseBodyAsString()
            );
            return Optional.empty();
        } catch (RestClientException exception) {
            LOGGER.warn(
                    "Python ML API unavailable for transaction {}; using the Java fallback analysis",
                    request.transactionId()
            );
            LOGGER.debug("ML API request failed", exception);
            return Optional.empty();
        }
    }

    private static String stripTrailingSlash(String value) {
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }
}
