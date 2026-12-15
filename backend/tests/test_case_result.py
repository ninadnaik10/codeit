import base64

from app.judge0 import build_case_result


def b64(s: str) -> str:
    return base64.b64encode(s.encode()).decode()


def test_run_without_expected_output_is_not_labeled_accepted():
    res = build_case_result({"status": {"id": 3, "description": "Accepted"}, "stdout": b64("x")}, None)
    assert res["status"] == "Ran successfully"
    assert res["passed"] is True


def test_wrong_output_with_expected_is_wrong_answer():
    res = build_case_result({"status": {"id": 3, "description": "Accepted"}, "stdout": b64("4")}, "3")
    assert res["status"] == "Wrong Answer"
    assert res["passed"] is False


def test_correct_output_with_expected_is_accepted():
    res = build_case_result({"status": {"id": 3, "description": "Accepted"}, "stdout": b64("3\n")}, "3")
    assert res["status"] == "Accepted"
    assert res["passed"] is True
