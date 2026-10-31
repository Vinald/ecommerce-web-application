from unittest.mock import MagicMock, patch

import pytest

from apps.core.sms import send_sms, to_ug_e164


@pytest.mark.parametrize("raw", ["0772 123456", "256772123456", "+256 772 123 456", "772123456"])
def test_normalises_ugandan_numbers(raw):
    assert to_ug_e164(raw) == "+256772123456"


def test_rejects_non_mobile_numbers():
    assert to_ug_e164("0414 123456") is None
    assert send_sms("0414 123456", "hi") is False


@patch("apps.core.sms.requests.post")
def test_logs_only_when_not_configured(mock_post, settings):
    settings.AFRICASTALKING_USERNAME = ""
    settings.AFRICASTALKING_API_KEY = ""

    assert send_sms("0772123456", "hello") is True
    mock_post.assert_not_called()


@patch("apps.core.sms.requests.post")
def test_sends_through_africas_talking(mock_post, settings):
    settings.AFRICASTALKING_USERNAME = "sandbox"
    settings.AFRICASTALKING_API_KEY = "test-key"
    settings.AFRICASTALKING_SENDER_ID = ""
    response = MagicMock()
    response.json.return_value = {"SMSMessageData": {"Recipients": [{"status": "Success"}]}}
    mock_post.return_value = response

    assert send_sms("0772 123456", "Order ready") is True
    url = mock_post.call_args.args[0]
    assert "sandbox" in url
    assert mock_post.call_args.kwargs["data"] == {"username": "sandbox", "to": "+256772123456", "message": "Order ready"}
    assert mock_post.call_args.kwargs["headers"]["apiKey"] == "test-key"


@patch("apps.core.sms.requests.post")
def test_gateway_errors_never_raise(mock_post, settings):
    import requests

    mock_post.side_effect = requests.ConnectionError("down")
    settings.AFRICASTALKING_USERNAME = "live-user"
    settings.AFRICASTALKING_API_KEY = "k"

    assert send_sms("0772123456", "hi") is False
