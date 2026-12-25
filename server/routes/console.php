<?php

use App\Services\RoutineReminderMailer;
use Illuminate\Foundation\Console\ServeCommand;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

// Keep terminal overrides available when the development server reloads .env.
foreach (['PHPRC', 'DB_PORT', 'DB_PASSWORD'] as $variable) {
    if (getenv($variable) !== false) {
        ServeCommand::$passthroughVariables[] = $variable;
    }
}

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('reminders:send-email', function () {
    $count = app(RoutineReminderMailer::class)->sendDue();
    $this->info("Processed {$count} routine reminder email(s).");
})->purpose('Send due email reminders for morning and evening routines')
    ->everyMinute()->withoutOverlapping(5);
