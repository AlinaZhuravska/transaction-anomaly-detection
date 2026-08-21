from datetime import date
from pathlib import Path

from app.services.loader import load_paths
from app.services.recurring import (
    detect_expense_increases,
    detect_recurring_patterns,
    missing_expected_incomes,
)


SAMPLE_CSV = Path(__file__).resolve().parents[1] / "data" / "sample_transactions.csv"


def test_missing_bergmann_income_is_detected() -> None:
    frame = load_paths([SAMPLE_CSV])
    patterns = detect_recurring_patterns(frame)
    missing = missing_expected_incomes(patterns, date(2026, 8, 21))

    bergmann = next(item for item in missing if item.counterparty == "Bergmann AG")
    assert bergmann.occurrences == 6
    assert bergmann.confidence == 91
    assert 27_900 <= bergmann.median_amount <= 28_400


def test_printwerk_cost_increase_is_detected() -> None:
    frame = load_paths([SAMPLE_CSV])
    increases = detect_expense_increases(frame)

    printwerk = next(
        item for item in increases if item["counterparty"] == "Printwerk AG"
    )
    assert printwerk["baseline"] == 8_200
    assert printwerk["latest"] == 9_680
    assert printwerk["increase_percent"] == 18
    assert printwerk["confidence"] == 96

