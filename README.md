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
* `SALES_PRICES_INCLUDE_TAX` - `True` by default. Set to `False` if Quantum adds tax on top of
  the selling price at the till, so the Daily sales page adds it too.

## Windows app installer

```
powershell -File POSViewer\publish-installer.ps1 -Version 1.1
```

The installer is written to `installer-output\TheVillagePOS-Setup-1.1.exe`.
Set the API address in the app's connection screen
(default `https://thevillage.77-216-200-15.sslip.io`).

## Live site

* First install on the VPS: `server/setup-vps.sh`.
* Updates: push to `main`, then `ssh tash@77.216.200.15 "sudo deploy.sh thevillage"`.
* Own domain (thevillage.co.zw): add DNS A records for `thevillage.co.zw` and `www.thevillage.co.zw`
  pointing to `77.216.200.15`, then on the VPS run `sudo bash server/add-domain.sh`.
  The sslip.io address keeps working, so branch POS apps need no change.
