from pathlib import Path

from app.services.loader import load_paths


SAMPLE_CSV = Path(__file__).resolve().parents[1] / "data" / "sample_transactions.csv"


def test_normalizer_creates_analysis_columns() -> None:
    frame = load_paths([SAMPLE_CSV])

    expected = {
        "account_id",
        "counterparty",
        "counterparty_normalized",
        "direction",
        "signed_amount",
        "is_internal_transfer",
    }
    assert expected.issubset(frame.columns)
    assert not frame.empty


def test_internal_transfer_is_neutral_for_consolidated_forecast() -> None:
    frame = load_paths([SAMPLE_CSV])
    transfers = frame[frame["is_internal_transfer"]]

    assert not transfers.empty
    assert transfers["signed_amount"].eq(0).all()

