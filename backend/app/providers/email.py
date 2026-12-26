import os
import smtplib
from abc import ABC, abstractmethod
from email.message import EmailMessage


class EmailProvider(ABC):
    @abstractmethod
    def send(self, recipient: str, subject: str, body: str) -> None:
        pass


class ConsoleEmailProvider(EmailProvider):
    def send(self, recipient: str, subject: str, body: str) -> None:
        print(f"[EMAIL] To={recipient} Subject={subject}\n{body}")


class SMTPEmailProvider(EmailProvider):
    def __init__(
        self,
        host: str,
        port: int,
        username: str,
        password: str,
        sender: str,
        use_tls: bool,
        use_ssl: bool,
    ) -> None:
        self.host = host
        self.port = port
        self.username = username
        self.password = password
        self.sender = sender
        self.use_tls = use_tls
        self.use_ssl = use_ssl

    def send(self, recipient: str, subject: str, body: str) -> None:
        message = EmailMessage()
        message["From"] = self.sender
        message["To"] = recipient
        message["Subject"] = subject
        message.set_content(body)

        if self.use_ssl:
            server = smtplib.SMTP_SSL(
                self.host,
                self.port,
                timeout=10,
            )
        else:
            server = smtplib.SMTP(
                self.host,
                self.port,
                timeout=10,
            )

        with server:
            if self.use_tls and not self.use_ssl:
                server.starttls()
            if self.username:
                server.login(self.username, self.password)
            server.send_message(message)


def get_email_provider() -> EmailProvider:
    provider = os.getenv("EMAIL_PROVIDER", "console").lower()
    if provider == "smtp":
        host = os.getenv("SMTP_HOST", "")
        if not host:
            raise RuntimeError("SMTP_HOST must be set when EMAIL_PROVIDER=smtp")
        return SMTPEmailProvider(
            host=host,
            port=int(os.getenv("SMTP_PORT", "587")),
            username=os.getenv("SMTP_USERNAME", ""),
            password=os.getenv("SMTP_PASSWORD", ""),
            sender=os.getenv("SMTP_SENDER", "no-reply@peak-haunt.local"),
            use_tls=os.getenv("SMTP_USE_TLS", "true").lower() == "true",
            use_ssl=os.getenv("SMTP_USE_SSL", "false").lower() == "true",
        )
    return ConsoleEmailProvider()
