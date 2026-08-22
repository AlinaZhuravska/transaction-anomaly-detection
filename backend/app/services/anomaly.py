"""Reference transaction anomaly inference pipeline.

The scoring functions are deliberately isolated here so a trained model can
replace them without changing the FastAPI or Java contracts.
"""

from datetime import UTC, datetime

from app.prediction_models import (
    PredictionFactor,
    PredictionRequest,
    PredictionResponse,
)


MODEL_VERSION = "baseline-anomaly-v1"


def predict_anomaly(request: PredictionRequest) -> PredictionResponse:
    amount_factor, amount_score = _amount_factor(request)
    merchant_factor, merchant_score = _merchant_factor(request)
    location_factor, location_score = _location_factor(request)
    time_factor, time_score = _time_factor(request)
    factors = [amount_factor, merchant_factor, location_factor, time_factor]
    scores = [amount_score, merchant_score, location_score, time_score]
    score = max(scores)

    if score >= 75:
        level = "high"
        label = "High anomaly"
    elif score >= 45:
        level = "unusual"
        label = "Unusual activity"
    else:
        level = "normal"
        label = "Normal activity"

    leading_factor = factors[scores.index(score)]
    explanation = (
        f"This transaction stands out because {leading_factor.description.lower()}."
        if leading_factor.unusual
        else "This transaction is consistent with the available account history."
    )

    return PredictionResponse(
        transactionId=request.transactionId,
        score=score,
        level=level,
        label=label,
        explanation=explanation,
        factors=factors,
        modelVersion=MODEL_VERSION,
        predictedAt=datetime.now(UTC),
    )


def _amount_factor(request: PredictionRequest) -> tuple[PredictionFactor, int]:
    context = request.context
    typical = context.typicalAmountMinor
    previous = context.previousRecurringAmountMinor

    if previous and previous > 0:
        change = (request.amountMinor - previous) / previous
        unusual = abs(change) >= 0.10
        percentage = round(abs(change) * 100)
        score = min(99, round(39 + abs(change) * 48)) if unusual else 20
        direction = "higher" if change >= 0 else "lower"
        return PredictionFactor(
            type="amount",
            result=f"{percentage}% {direction}",
            description=(
                f"The recurring amount is {percentage}% {direction} than the previous payment"
            ),
            detail=(
                f"The previous charge was {_money(previous, request.currency)} and the new charge "
                f"is {_money(request.amountMinor, request.currency)}."
            ),
            unusual=unusual,
        ), score

    if typical and typical > 0:
        ratio = request.amountMinor / typical
        unusual = ratio >= 1.5
        score = min(99, round(50 + ratio * 6)) if unusual else 20
        return PredictionFactor(
            type="amount",
            result=f"{ratio:.1f}× higher" if unusual else "Normal",
            description=(
                f"The amount is {ratio:.1f}× the usual {request.category.lower()} purchase"
                if unusual
                else f"The amount is similar to usual {request.category.lower()} spending"
            ),
            detail=f"The typical amount is {_money(typical, request.currency)}.",
            unusual=unusual,
        ), score

    return PredictionFactor(
        type="amount",
        result="Not enough history",
        description="There is not enough amount history for comparison",
        detail="More transactions are required to establish a typical amount.",
        unusual=False,
    ), 15


def _merchant_factor(request: PredictionRequest) -> tuple[PredictionFactor, int]:
    count = request.context.verifiedMerchantCount
    familiar = count > 0
    return PredictionFactor(
        type="merchant",
        result="Familiar" if familiar else "New merchant",
        description=(
            "You have paid this merchant before"
            if familiar
            else "No previous verified payment to this merchant was found"
        ),
        detail=(
            f"{count} previous verified payment{'s' if count != 1 else ''} were detected."
            if familiar
            else "This is the first detected payment to this merchant."
        ),
        unusual=not familiar,
    ), 20 if familiar else 55


def _location_factor(request: PredictionRequest) -> tuple[PredictionFactor, int]:
    if request.location.channel == "online":
        return PredictionFactor(
            type="location",
            result="Normal",
            description="This was processed through the usual online channel",
            detail="Online payments do not use a physical distance comparison.",
            unusual=False,
        ), 15

    distance = request.context.locationDistanceKm
    radius = request.context.usualLocationRadiusKm
    if distance is not None and radius and radius > 0:
        ratio = distance / radius
        unusual = ratio > 1
        score = min(99, round(45 + ratio * 5)) if unusual else 15
        return PredictionFactor(
            type="location",
            result=f"{distance:g} km away" if unusual else "Normal",
            description=(
                "The payment location is outside your usual activity area"
                if unusual
                else "The payment location is within your usual activity area"
            ),
            detail=f"The usual activity radius is {radius:g} km.",
            unusual=unusual,
        ), score

    return PredictionFactor(
        type="location",
        result="Normal",
        description="No unusual location signal was detected",
        detail="The available location information matches prior activity.",
        unusual=False,
    ), 15


def _time_factor(request: PredictionRequest) -> tuple[PredictionFactor, int]:
    hour = request.bookedAt.hour
    unusual = hour < 6 or hour >= 23
    return PredictionFactor(
        type="time",
        result="Unusual time" if unusual else "Normal",
        description=(
            "The transaction occurred outside your usual daytime activity"
            if unusual
            else "The transaction time is normal for you"
        ),
        detail=f"The payment was recorded at {request.bookedAt:%H:%M}.",
        unusual=unusual,
    ), 50 if unusual else 15


def _money(value_minor: int, currency: str) -> str:
    return f"{currency} {value_minor / 100:,.2f}"
