<?php

namespace Tests\Feature;

use App\Models\BeautyProfile;
use App\Models\BeautyUsage;
use App\Models\CatalogProduct;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

class ModelIntegrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_dashboard_uses_revocable_sanctum_tokens(): void
    {
        $credentials = ['email' => 'admin@example.test', 'password' => 'test-only-password'];
        $user = User::factory()->create([...$credentials, 'role' => 'admin']);
        $this->getJson('/api/admin/overview')->assertUnauthorized();
        $token = $this->postJson('/api/admin/login', $credentials)->assertOk()->json('token');
        $this->assertSame(1, $user->tokens()->count());

        $this->withToken($token);
        foreach (['overview', 'customers', 'feedback', 'feedback?type=review', 'ai-usage', 'products'] as $path) {
            Auth::forgetGuards();
            $this->getJson('/api/admin/'.$path)->assertOk();
        }
        $this->postJson('/api/admin/logout')->assertOk();
        $this->assertSame(0, $user->tokens()->count());
        Auth::forgetGuards();
        $this->getJson('/api/admin/overview')->assertUnauthorized();
    }

    public function test_profile_links_use_customer_ids_and_counters_are_scoped_by_month(): void
    {
        $id = 'user_local_test';
        $profile = BeautyProfile::query()->forceCreate(['user_id' => $id, 'data' => '{}', 'updated_at' => now()]);
        $product = CatalogProduct::query()->firstOrFail();
        $item = $profile->products()->forceCreate(['data' => '{}', 'catalog_id' => $product->id, 'created_at' => now()]);
        $this->assertTrue($item->profile->is($profile));
        $this->assertTrue($item->catalogProduct->is($product));
        $this->assertTrue($product->shelfProducts()->first()->is($item));
        $analysis = $profile->analyses()->forceCreate(['data' => '{}', 'created_at' => now()]);
        $analysis->photo()->forceCreate(['image' => 'test-image']);
        $this->assertSame('test-image', $analysis->photo->image);
        $this->assertTrue($analysis->photo->analysis->is($analysis));
        foreach (['2026-01', '2026-02'] as $period) {
            BeautyUsage::query()->forceCreate(['user_id' => $id, 'period' => $period, 'used' => 1]);
        }
        $counter = $profile->usageRecords()->where('period', '2026-02')->firstOrFail();
        $counter->used = 2;
        $counter->save();
        $this->assertSame([1, 2], $profile->usageRecords()->orderBy('period')->pluck('used')->all());
    }
}
