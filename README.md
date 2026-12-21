# TheVillage

Stock, returns and branch sync for TheVillage's Quantum POS branches.

* `config/` - the TheVillage web API (Django). App: `config/thevillage`.
* `POSViewer/` - the TheVillage POS Windows app that runs on each branch PC.

## Run the web API locally

```
python -m venv venv
venv\Scripts\pip install -r requirements.txt
set ADMIN_PASSWORD=choose-a-strong-password
venv\Scripts\python config\manage.py migrate
venv\Scripts\python config\manage.py ensure_admin
START_API.bat
```

## Server settings (environment variables)

* `SECRET_KEY` - a long random value.
* `ADMIN_PASSWORD` - password for the `Admin` web login.
* `ALLOWED_HOSTS` / `CSRF_TRUSTED_ORIGINS` - the site address.
* `DATABASE_URL` - optional; SQLite is used when it is not set.

## Windows app installer

```
powershell -File POSViewer\publish-installer.ps1 -Version 1.0
```

The installer is written to `installer-output\TheVillagePOS-Setup-1.0.exe`.
Set the API address in the app's connection screen
(default `https://thevillage.167-86-111-15.sslip.io`).
