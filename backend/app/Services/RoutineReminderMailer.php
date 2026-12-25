<?php

namespace App\Services;

use App\Models\BeautyProfile;
use App\Models\BeautyReminder;
use App\Models\BeautyRoutine;

use Illuminate\Support\Facades\Cache;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class RoutineReminderMailer
{
    public function sendDue(): int
    {

        $now = now('UTC');
        $sent = 0;
        $url = rtrim(config('beauty.public_url'), '/');
        foreach (BeautyReminder::query()->lazyById(100, 'user_id') as $row) {
            $settings = json_decode($row->data, true);
            if (empty($settings['enabled']) || empty($settings['emailEnabled'])) continue;

            $local = $now->copy()->setTimezone($settings['timezone']);
            if (!in_array($local->isoWeekday(), $settings['days'] ?? range(1, 7), true)) continue;
            foreach (['Morning' => 'morningTime', 'Evening' => 'eveningTime'] as $label => $field) {
                $time = $settings[$field];
                $due = $local->copy()->setTime((int) substr($time, 0, 2), (int) substr($time, 3, 2));
                if ($local->lt($due) || $local->gte($due->copy()->addMinutes(5))) continue;

                $key = 'routine-email:'.hash('sha256', $row->user_id).':'.$local->toDateString().':'.$field;
                if (!Cache::add($key, true, now()->addDays(2))) continue;

                try {
                    $recipient = $this->verifiedRecipient($row->user_id);
                    if ($recipient === null) continue;

                    $profile = app(BeautyStore::class)->data(BeautyProfile::class, $row->user_id);
                    $content = $this->content($recipient['name'], $label, $time, $url, ($profile['language'] ?? 'en') === 'ar');
                    $period = $label === 'Morning' ? 'morning' : 'evening';
                    $routine = app(BeautyStore::class)->latest(BeautyRoutine::class, $row->user_id);
                    $steps = $routine[$period] ?? [];
                    usort($steps, fn ($a, $b) => ($a['order'] ?? 0) <=> ($b['order'] ?? 0));
                    $content['products'] = array_values(array_unique(array_filter(array_map(
                        fn ($step) => trim((string) ($step['product'] ?? '')),
                        $steps,
                    ))));
                    $content['productsLabel'] = $content['language'] === 'ar' ? 'منتجات روتينك' : 'Products in your routine';
                    $content['routineUrl'] .= '#'.$period;
                    Mail::send(
                        ['html' => 'emails.routine-reminder', 'text' => 'emails.routine-reminder-text'],
                        $content,
                        fn ($mail) => $mail->to($recipient['email'])->subject($content['heading'].' | LUMÉRA'),
                    );
                    $sent++;
                } catch (\Throwable $failure) {
                    Cache::forget($key);
                    Log::warning('Routine reminder delivery failed', ['exception' => $failure::class]);
                }
            }
        }

        return $sent;
    }

    private function verifiedRecipient(string $user): ?array
    {
        $account = User::where('role', 'user')->whereNotNull('email_verified_at')->find($user);
        return $account ? ['email' => $account->email, 'name' => $account->name] : null;
    }

    private function content(string $name, string $label, string $time, string $url, bool $arabic): array
    {
        $morning = $label === 'Morning';

        return [
            'language' => $arabic ? 'ar' : 'en',
            'greeting' => $arabic ? ($name === '' ? 'مرحبًا!' : "مرحبًا {$name}!") : ($name === '' ? 'Hi there!' : "Hi {$name}!"),
            'heading' => $arabic
                ? ($morning ? 'حان وقت روتين الصباح' : 'حان وقت روتين المساء')
                : ($morning ? 'Time for your morning routine' : 'Time for your evening routine'),
            'intro' => $arabic
                ? ($morning ? 'ابدئي يومك بخطوات العناية التي اخترتِها.' : 'اختمي يومك بخطوات العناية التي اخترتِها.')
                : ($morning ? 'Start the day with the skincare steps you picked.' : 'Wind down with the skincare steps you picked.'),
            'timeLabel' => $arabic ? 'وقت التذكير' : 'Reminder time',
            'time' => $time,
            'button' => $arabic ? 'افتحي روتينك' : 'Open my routine',
            'manage' => $arabic ? 'إدارة تذكيرات البريد أو إيقافها' : 'Manage or turn off email reminders',
            'routineUrl' => $url.'/routine',
            'settingsUrl' => $url.'/settings',
        ];
    }
}
