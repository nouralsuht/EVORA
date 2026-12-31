<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('beauty_stripe_subscriptions', function (Blueprint $table) {
            // All subscriptions created before Plus checkout were Premium.
            $table->string('plan', 16)->default('premium');
        });
    }

    public function down(): void
    {
        Schema::table('beauty_stripe_subscriptions', fn (Blueprint $table) => $table->dropColumn('plan'));
    }
};
