package com.hackatonebern.banking.integration.ml;

import com.hackatonebern.banking.integration.ml.MlApiModels.PredictionRequest;
import com.hackatonebern.banking.integration.ml.MlApiModels.PredictionResponse;

import java.util.Optional;

public interface MlPredictionClient {
    Optional<PredictionResponse> predict(PredictionRequest request);
}
