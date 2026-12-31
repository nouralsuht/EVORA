<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('color_analyses', function (Blueprint $table) {
            $table->id();
            $table->string('user_id')->collation('utf8mb4_bin')->index();
            $table->json('data');
            $table->dateTime('created_at', 3)->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('color_analyses');
    }
};
