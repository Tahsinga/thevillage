from django.core.management import call_command
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = 'Seed the Admin web login (uses ADMIN_PASSWORD). Add other users on the Users page.'

    def handle(self, *args, **options):
        call_command('ensure_admin')
