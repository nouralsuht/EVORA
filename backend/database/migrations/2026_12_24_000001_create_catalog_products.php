<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $entries = [];
        $byName = [];
        foreach (['jordan-products', 'routine-products'] as $file) {
            foreach (json_decode(file_get_contents(resource_path("$file.json")), true, flags: JSON_THROW_ON_ERROR) as $p) {
                $entries[] = [
                    'id' => $p['id'], 'brand' => $p['brand'], 'name' => $p['name'],
                    'category' => $p['category'], 'skin' => $p['skin'],
                    'priceJod' => $p['priceJod'] ?? null, 'imageUrl' => $p['imageUrl'],
                    'sourceUrl' => $p['sourceUrl'], 'tags' => json_encode($p['tags'] ?? []),
                    'created_at' => now(), 'updated_at' => now(),
                ];
                $byName[$p['brand']][$p['name']] = $p['id'];
            }
        }

        Schema::create('catalog_products', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('brand', 150);
            $table->string('name', 200);
            $table->string('category', 40)->index();
            $table->string('skin', 32);
            $table->json('tags');
            $table->decimal('priceJod', 10, 3)->nullable();
            $table->text('sourceUrl');
            $table->text('imageUrl')->nullable();
            $table->mediumText('image_data')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });
        DB::table('catalog_products')->insert($entries);
        Schema::table('beauty_products', function (Blueprint $table) {
            $table->string('catalog_id', 64)->nullable()->index();
        });
        DB::table('beauty_products')->select('id', 'data')->chunkById(200, function ($rows) use ($byName) {
            foreach ($rows as $row) {
                $data = json_decode($row->data, true);
                $id = $byName[$data['brand'] ?? ''][$data['name'] ?? ''] ?? null;
                if ($id) DB::table('beauty_products')->where('id', $row->id)->update(['catalog_id' => $id]);
            }
        });
    }

    public function down(): void
    {
        Schema::table('beauty_products', fn (Blueprint $table) => $table->dropColumn('catalog_id'));
        Schema::dropIfExists('catalog_products');
    }
};
