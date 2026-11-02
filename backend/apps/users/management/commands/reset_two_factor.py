from django.core.management.base import BaseCommand, CommandError

from apps.users import two_factor
from apps.users.models import User


class Command(BaseCommand):
    help = "Turn off two-step login for an account whose phone and recovery codes are lost."

    def add_arguments(self, parser):
        parser.add_argument("email")

    def handle(self, *args, email, **options):
        user = User.objects.filter(email__iexact=email).first()
        if user is None:
            raise CommandError(f"No account with the email {email}.")
        if not user.two_factor_enabled:
            self.stdout.write(f"Two-step login is already off for {user.email}.")
            return
        two_factor.disable(user)
        self.stdout.write(self.style.SUCCESS(
            f"Two-step login is off for {user.email}. They can set it up again under Account > Two-step login."
        ))
