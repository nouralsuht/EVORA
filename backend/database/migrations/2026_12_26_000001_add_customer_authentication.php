<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('google_id')->nullable()->unique();
            $table->text('avatar_url')->nullable();
        });

        if (Schema::hasColumn('feedback_messages', 'clerk_user_id')) {
            Schema::table('feedback_messages', fn (Blueprint $table) => $table->renameColumn('clerk_user_id', 'user_id'));
        }
    }

    public function down(): void
    {
        Schema::table('feedback_messages', fn (Blueprint $table) => $table->renameColumn('user_id', 'clerk_user_id'));
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['google_id']);
            $table->dropColumn(['google_id', 'avatar_url']);
        });
    }
};
