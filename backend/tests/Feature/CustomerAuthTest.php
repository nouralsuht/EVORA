<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as GoogleUser;
use Tests\TestCase;

class CustomerAuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_password_reset_needs_a_matching_code_and_revokes_old_tokens(): void
    {
        Mail::fake();
        $email = 'reset@example.test';
        $customer = User::factory()->create(['email' => $email, 'role' => 'user']);
        $customer->createToken('previous-device');
        $data = ['email' => $email, 'purpose' => 'reset'];
        $this->postJson('/api/auth/code', $data)->assertNoContent();
        $challenge = session('challenge');
        $challenge['hash'] = Hash::make('654321');
        $this->withSession(['challenge' => $challenge]);
        $data += ['password' => 'replacement-password', 'password_confirmation' => 'replacement-password'];
        $this->postJson('/api/auth/verify', $data + ['code' => '654321'])->assertUnprocessable();
        $this->postJson('/api/auth/reset-code', ['email' => $email, 'code' => '123456'])->assertUnprocessable();
        $this->postJson('/api/auth/reset-code', ['email' => 'other@example.test', 'code' => '654321'])->assertUnprocessable();
        $this->postJson('/api/auth/reset-code', ['email' => $email, 'code' => '654321'])->assertNoContent();
        $this->postJson('/api/auth/verify', array_replace($data, ['password_confirmation' => 'wrong']))->assertUnprocessable();
        $this->postJson('/api/auth/verify', $data)->assertOk();
        $this->assertTrue(Hash::check($data['password'], $customer->fresh()->password));
        $this->assertSame(0, $customer->tokens()->count());
        $this->postJson('/api/auth/verify', $data)->assertUnprocessable();
    }

    public function test_google_callback_rejects_missing_state(): void
    {
        $this->get('/auth/google/callback?code=unused')
            ->assertRedirect(rtrim(config('beauty.public_url'), '/').'/sign-in?error=google');
        $this->assertGuest();
    }

    public function test_verified_signup_login_logout_and_deletion(): void
    {
        Mail::fake();
        $fields = ['email' => 'person@example.test', 'purpose' => 'register'];
        $this->postJson('/api/auth/code', $fields)->assertNoContent()->assertSessionHas('challenge');
        $this->assertDatabaseMissing('users', ['email' => $fields['email']]);
        $challenge = session('challenge');
        $challenge['hash'] = Hash::make('123456');
        $this->withSession(['challenge' => $challenge]);
        $fields += ['name' => 'Customer', 'password' => 'example-pass'];
        $this->postJson('/api/auth/verify', $fields + ['code' => '987654'])->assertUnprocessable();
        $this->postJson('/api/auth/verify', $fields + ['code' => '123456'])->assertOk()->assertJsonPath('user.name', 'Customer');
        $this->getJson('/api/beauty/summary')->assertJsonPath('signedIn', true);
        $this->postJson('/api/auth/logout')->assertNoContent();
        Auth::forgetGuards();
        $this->getJson('/api/auth/session')->assertJsonPath('user', null);
        $this->postJson('/api/auth/login', $fields)->assertOk();
        $this->deleteJson('/api/auth/account')->assertNoContent();
        $this->assertDatabaseMissing('users', ['email' => $fields['email']]);
    }

    public function test_google_creates_one_customer_and_keeps_admin_access_separate(): void
    {
        $profile = (new GoogleUser)->setRaw(['email_verified' => true])->map([
            'id' => 'google-123', 'name' => 'Test', 'email' => 'verified@example.test',
        ]);
        Socialite::shouldReceive('driver')->with('google')->twice()->andReturnSelf();
        Socialite::shouldReceive('user')->twice()->andReturn($profile);
        foreach ([1, 2] as $attempt) {
            $this->get('/auth/google/callback')->assertRedirect(rtrim(config('beauty.public_url'), '/').'/dashboard');
            $this->assertAuthenticated('sanctum');
            $this->getJson('/api/admin/overview')->assertForbidden();
            $this->postJson('/api/auth/logout')->assertNoContent();
            Auth::forgetGuards();
        }
        $this->assertSame(1, User::where('google_id', 'google-123')->count());
    }

    public function test_customer_routes_never_sign_in_an_admin_or_unverified_google_account(): void
    {
        $email = 'admin@example.test';
        User::factory()->create(['role' => 'admin', 'email' => $email, 'password' => 'secret-password']);
        $this->postJson('/api/auth/login', ['email' => $email, 'password' => 'secret-password'])->assertUnprocessable();
        $admin = (new GoogleUser)->setRaw(['email_verified' => true])->map(['id' => 'abc', 'email' => $email]);
        $unverified = (new GoogleUser)->setRaw(['email_verified' => false])->map(['id' => 'def', 'email' => 'other@example.test']);
        Socialite::shouldReceive('driver')->twice()->andReturnSelf();
        Socialite::shouldReceive('user')->twice()->andReturn($admin, $unverified);
        foreach (['existing', 'google'] as $reason) {
            $this->get('/auth/google/callback')->assertRedirect(rtrim(config('beauty.public_url'), '/').'/sign-in?error='.$reason);
            $this->assertGuest();
        }
        $this->assertDatabaseCount('users', 1);
    }
}
