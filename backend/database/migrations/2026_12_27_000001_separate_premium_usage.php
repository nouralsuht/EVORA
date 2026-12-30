<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('beauty_usage', function (Blueprint $table) {
            $table->unsignedInteger('premium_used')->default(0);
        });
        // Legacy rows only recorded totals. Credit up to the free allowance first.
        $free = (int) (DB::table('beauty_settings')->where('key', 'monthly_ai_limit')->value('value') ?? 5);
        DB::table('beauty_usage')->where('period', now('UTC')->format('Y-m'))
            ->where('used', '>', $free)
            ->where(function ($query) {
                $query->whereIn('user_id', DB::table('beauty_stripe_subscriptions')->where('status', 'active')->select('user_id'))
                    ->orWhereIn('user_id', DB::table('beauty_premium_memberships')->where('plan', 'premium')
                        ->where(fn ($q) => $q->whereNull('ends_on')->orWhere('ends_on', '>=', now('UTC')->toDateString()))
                        ->select('user_id'));
            })->update(['premium_used' => DB::raw("used - $free")]);
    }

    public function down(): void
    {
        Schema::table('beauty_usage', fn (Blueprint $table) => $table->dropColumn('premium_used'));
    }
};
