from email.message import EmailMessage

import app.providers.email as email_module
from app.providers.email import ConsoleEmailProvider, SMTPEmailProvider, get_email_provider


def test_console_email_provider(capsys) -> None:
    provider = ConsoleEmailProvider()

    provider.send("user@example.com", "テスト", "本文")

    captured = capsys.readouterr()
    assert "user@example.com" in captured.out
    assert "テスト" in captured.out


def test_smtp_provider_uses_configured_sender(monkeypatch) -> None:
    sent_messages: list[EmailMessage] = []

    class MockSMTP:
        def __init__(self, host: str, port: int, timeout: int) -> None:
            assert host == "smtp.example.com"
            assert port == 587

        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, traceback) -> None:
            return None

        def starttls(self) -> None:
            pass

        def login(self, username: str, password: str) -> None:
            assert username == "user"
            assert password == "password"

        def send_message(self, message: EmailMessage) -> None:
            sent_messages.append(message)

    monkeypatch.setattr(email_module.smtplib, "SMTP", MockSMTP)

    provider = SMTPEmailProvider(
        host="smtp.example.com",
        port=587,
        username="user",
        password="password",
        sender="no-reply@example.com",
        use_tls=True,
        use_ssl=False,
    )
    provider.send("receiver@example.com", "件名", "本文")

    assert len(sent_messages) == 1
    assert sent_messages[0]["From"] == "no-reply@example.com"
    assert sent_messages[0]["To"] == "receiver@example.com"
