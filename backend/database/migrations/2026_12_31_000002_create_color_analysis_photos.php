<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('color_analysis_photos', function (Blueprint $table) {
            $table->foreignId('analysis_id')->primary()->constrained('color_analyses')->cascadeOnDelete();
            $table->longText('image');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('color_analysis_photos');
    }
};
