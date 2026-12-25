<h1 align="center">LUMERA · AI Beauty &amp; Skincare</h1>

<p align="center">
  <img src="frontend/public/images/hero-after-wide.webp" alt="LUMERA virtual makeup and skincare preview" width="850">
</p>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-75485D?style=flat-square&amp;logo=react&amp;logoColor=FFFFFF">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-5B3B50?style=flat-square&amp;logo=javascript&amp;logoColor=FFFFFF">
  <img alt="Laravel" src="https://img.shields.io/badge/Laravel-75485D?style=flat-square&amp;logo=laravel&amp;logoColor=FFFFFF">
  <img alt="MySQL" src="https://img.shields.io/badge/MySQL-EACDD5?style=flat-square&amp;logo=mysql&amp;logoColor=392637">
  <img alt="MediaPipe" src="https://img.shields.io/badge/MediaPipe-EACDD5?style=flat-square&amp;logo=mediapipe&amp;logoColor=392637">
</p>

<p align="center">
  <a href="#features">Features</a> · <a href="#tech-stack">Tech stack</a> · <a href="#run-locally">Run locally</a>
</p>

LUMERA is a full-stack beauty application that combines photo-based skincare insights, virtual makeup, and a personal product shelf. Its skin analysis describes visible cosmetic features and offers general skincare guidance.

## Features

- **Skin analysis** — Upload a face photo and get observations and skincare suggestions.
- **Virtual makeup studio** — Try makeup in the browser using MediaPipe face landmarks and Canvas rendering. Save and reopen looks.
- **My Shelf** — Manage skincare products, read product labels from photos, and generate a routine.
- **Product catalog** — Browse skincare products and receive recommendations.
- **Administration** — Manage customers and review feedback and AI usage. Stripe integration supports premium subscriptions when configured.

## Tech stack

| Area | Technologies |
| --- | --- |
| Frontend | React, JavaScript (JSX), Vite, Tailwind CSS, Axios, TanStack Query |
| Backend | Laravel 13, PHP, Eloquent ORM, REST API |
| Database | MySQL |
| Authentication | Laravel Sanctum for customers and admins, Laravel Socialite for Google sign-in |
| Image processing | MediaPipe and Canvas for makeup, a configured vision model for AI analysis |

The customer and admin interfaces use React in `frontend/`. Laravel lives in `backend/` and serves the admin entry page and APIs.

Both interfaces share the Axios client in [frontend/src/Api.js](frontend/src/Api.js). Customer requests use a first-party session cookie and CSRF protection through Sanctum. Admin requests attach the Sanctum bearer token only to admin API calls. Logout revokes the current token.

[Eloquent models](backend/app/Models) map the existing tables. Customers and admins share the Laravel users table with separate roles. Customer records use the account ID. The monthly usage counter is scoped by both `user_id` and `period`.

## Run locally

These steps use **Windows PowerShell** and a fresh GitHub checkout. The project has two apps. Laravel runs from `backend/` and Vite runs from `frontend/`. Keep both terminals open while developing.

| Service | Fresh checkout |
| --- | --- |
| Customer app | [http://127.0.0.1:5181](http://127.0.0.1:5181) |
| API health | [http://127.0.0.1:8027/api/healthz](http://127.0.0.1:8027/api/healthz) |
| Admin login | [http://127.0.0.1:8027/admin/login](http://127.0.0.1:8027/admin/login) |

Already set up? Skip to [daily startup](#daily-startup).

### 1. Install the prerequisites

- Git, PHP **8.4.1+** within PHP 8.x, Composer 2 and MySQL. If you use XAMPP, start MySQL. Apache is optional. Check the PHP version in your terminal because XAMPP may bundle an older PHP.
- Node.js **22.12+** and pnpm **10.34.9**. The frontend uses pnpm workspaces and a shared dependency catalog.
- For Google sign-in, create a Web application client in [Google Auth Platform](https://console.cloud.google.com/auth/clients). Register the exact backend callback URL shown below. Email registration works independently.

Check your tools. Run the npm install line once if you need the pinned pnpm version.

```powershell
git --version
php -v
php --ini
composer --version
node -v
npm.cmd install --global pnpm@10.34.9
pnpm.cmd --version
```

Ensure the PHP configuration shown by `php --ini` enables PDO MySQL, mbstring, OpenSSL, cURL and fileinfo. Run `php -m` to check loaded extensions. Composer reports other missing requirements during installation.

### 2. Download the project

```powershell
git clone https://github.com/nouralsuht/LUMERA-AI-Beauty-and-Skincare.git
cd LUMERA-AI-Beauty-and-Skincare
```

If you downloaded a ZIP, extract it first. Open the folder containing `frontend`, `backend` and this README in VS Code. This is the repository root for all new terminals below.

### 3. Create an empty database

Start MySQL. Run this SQL in the **SQL** tab of phpMyAdmin or in a MySQL client.

```sql
CREATE DATABASE lumera CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Use a local MySQL account with access to this database. Laravel migrations create the tables and load the bundled product catalog. No SQL dump or demo seeder is required.

### 4. Configure Laravel

In **terminal 1**, from the repository root, run the following once on a fresh checkout. Preserve any existing `.env` and application key when updating an existing installation.

```powershell
cd backend
Copy-Item .env.example .env
composer install
php artisan key:generate
```

Edit **`backend/.env`**. Keep the generated `APP_KEY`. Replace the SQLite setting, uncomment the database fields and add any missing lines below. Replace the database and Google placeholders with your own values. Use `DB_PASSWORD=` only if the local account actually has an empty password.

```dotenv
APP_URL=http://127.0.0.1:8027
SERVER_PORT=8027
LUMERA_PUBLIC_URL=http://127.0.0.1:5181
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=lumera
DB_USERNAME=your_mysql_username
DB_PASSWORD="your_mysql_password"
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://127.0.0.1:8027/auth/google/callback
```

Save the file, then run these commands from `backend/`.

```powershell
php artisan config:clear
php artisan migrate
php artisan serve
```

Check [API health](http://127.0.0.1:8027/api/healthz). Expect `{"status":"ok"}`. Leave this terminal running.

### 5. Configure React and build the admin interface

In **terminal 2**, from the repository root, run the following.

```powershell
cd frontend
pnpm.cmd install --frozen-lockfile
```

Create **`frontend/.env.local`** with the origin of your Laravel server.

```dotenv
VITE_API_ORIGIN=http://127.0.0.1:8027
```

Keep secret keys in `backend/.env`. Values prefixed with `VITE_` are visible to browsers. Keep both local environment files out of Git.

From `frontend/`, run the following.

```powershell
pnpm.cmd run build:admin
npm.cmd run dev
```

Open the [customer app](http://127.0.0.1:5181) and sign up with Google or email. Email registration and password reset use a six-digit code valid for ten minutes. Set up SMTP for delivery. With the default log mailer, use the local Laravel log during development. Keep the Google secret in the backend only. Check [API health through Vite](http://127.0.0.1:5181/api/healthz) to verify the proxy. Rebuild the admin interface after changing its source. Laravel loads the generated files from `backend/public/admin-assets/`.

### Daily startup

Start MySQL and open two terminals at the repository root.

**Terminal 1 — Laravel**

```powershell
cd backend
php artisan serve
```

**Terminal 2 — React**

```powershell
cd frontend
npm run dev
```

If PowerShell blocks `npm.ps1`, use `npm.cmd run dev`. Stop each server with Ctrl+C. After pulling new migrations, run `php artisan migrate` in `backend/`.

### Frontend checks

From `frontend/`, run `npm test` for the JavaScript tests and `npm run build` to build both React interfaces.

### Backend checks

The database tests **recreate tables**. Use a disposable MySQL instance with a dedicated `lumera` account limited to the `lumera_test` database. On Windows the test guard requires loopback port 33971. With that instance running, set the test account password in `DB_PASSWORD` for a separate PowerShell terminal and run the following from the repository root.

```powershell
cd backend
$env:DB_HOST = '127.0.0.1'
$env:DB_PORT = '33971'
$env:DB_SOCKET = '(empty)'
$env:DB_DATABASE = 'lumera_test'
$env:DB_USERNAME = 'lumera'
php vendor/bin/phpunit
```

Socialite tests use a simulated Google response. To verify live OAuth, use the same host for both apps (127.0.0.1) and register the exact callback in Google Cloud. If Laravel runs on port 8026, use 8026 in APP_URL, SERVER_PORT, GOOGLE_REDIRECT_URI, VITE_API_ORIGIN and the Vite proxy target.

### Optional admin access

The [admin dashboard](http://127.0.0.1:8027/admin/login) uses a Laravel user with the `admin` role. Customer registration cannot create an administrator. To create a new local admin, open a third terminal at the repository root.

```powershell
cd backend
php artisan tinker
```

Paste these PHP lines into Tinker. Choose an unused local email and save the generated password when it appears.

```php
$admin = new App\Models\User();
$admin->name = 'Local Admin';
$admin->email = 'admin@example.test';
$password = Illuminate\Support\Str::password(24);
$admin->password = $password;
$admin->role = 'admin';
$admin->save();
exit
```

The User model hashes the password on assignment. Use the email and generated password on the admin login page. The optional `AdminDemoSeeder` adds sample customer activity and does not create an administrator.

### Optional integrations

Configure these in `backend/.env` and restart Laravel after changes.

| Feature | Configuration |
| --- | --- |
| AI label reading, routines and skin analysis | Set `NVIDIA_API_KEY` or both `AI_INTEGRATIONS_OPENAI_API_KEY` and `AI_INTEGRATIONS_OPENAI_BASE_URL`. NVIDIA takes priority when both are configured. |
| Gemini skin analysis | Setting `GEMINI_API_KEY` sends submitted skin photos and questionnaires to Google for this feature. A failed request is not retried with a different provider. Other AI features still use the provider above. |
| Premium subscriptions | Configure Stripe test values in `STRIPE_SECRET`, `STRIPE_WEBHOOK_SECRET` and `STRIPE_PREMIUM_PRICE`. |
| Routine reminder emails | Configure a mail provider and run `php artisan schedule:work` in another terminal under `backend/`. The default log mailer writes locally. |

### Troubleshooting

| Symptom | What to check |
| --- | --- |
| API works directly but fails through Vite | The default Vite target is port 8027. If Laravel uses 8026, set `$env:LUMERA_LOCAL_API_URL = 'http://127.0.0.1:8026'` in the frontend PowerShell terminal **before** starting Vite. Match `APP_URL` and `SERVER_PORT` to Laravel. Existing VS Code workspaces may already set both port overrides. |
| Composer reports an old PHP version | Run `where.exe php` and `php -v`. Put PHP 8.4.1+ first on PATH and reopen the terminal. |
| Database driver missing or access denied | Check `php -m` for `pdo_mysql`, the running MySQL port and the account in `backend/.env`. Run `php artisan config:clear` and retry migrations. |
| Google sign-in fails | Match the backend origin and callback port to Google Cloud. Use the same hostname throughout. Restart both servers after editing the environment files. |
| Admin Vite manifest missing | Run `pnpm.cmd run build:admin` in `frontend/`, then open `/admin/login` on the Laravel port. |
