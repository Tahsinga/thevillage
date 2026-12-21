from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

from thevillage.state_store import admin_password


class Command(BaseCommand):
    help = 'Create or update the Admin login using the ADMIN_PASSWORD setting.'

    def handle(self, *args, **options):
        password = admin_password()
        if not password:
            raise CommandError('Set ADMIN_PASSWORD on the server first.')
        user, created = get_user_model().objects.get_or_create(username='Admin')
        user.set_password(password)
        user.is_staff = True
        user.is_superuser = True
        user.save()
        self.stdout.write(self.style.SUCCESS(('Created' if created else 'Updated') + ' user: Admin'))
