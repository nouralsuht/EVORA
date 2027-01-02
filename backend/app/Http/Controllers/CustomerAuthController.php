<?php

namespace App\Http\Controllers;

use App\Models\BeautyUsage;
use App\Models\FeedbackMessage;
use App\Models\StripeSubscription;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Socialite\Facades\Socialite;

class CustomerAuthController extends Controller
{
    private function details(User $user): array
    {
        return ['id' => (string) $user->id, 'name' => $user->name, 'email' => $user->email, 'avatar' => $user->avatar_url];
    }

    public function session(Request $request)
    {
        $user = $request->user('sanctum');

        return response()->json(['user' => $user?->role === 'user' ? $this->details($user) : null]);
    }

    private function start(Request $request, User $user): void
    {
        abort_unless($user->role === 'user', 403);
        $request->session()->invalidate();
        Auth::guard('web')->login($user);
        $request->session()->regenerate();
    }

    public function login(Request $request)
    {
        $data = $request->validate(['email' => 'required|email', 'password' => 'required|string']);
        $user = User::where('role', 'user')->where('email', Str::lower($data['email']))->first();
        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => 'Invalid email or password.']);
        }
        $this->start($request, $user);

        return response()->json(['user' => $this->details($user)]);
    }

    public function sendCode(Request $request)
    {
        $data = $request->validate(['email' => 'required|email|max:254', 'purpose' => 'required|in:register,reset']);
        $email = Str::lower($data['email']);
        $request->session()->forget(['challenge', 'verified_reset']);
        $user = User::where('email', $email)->first();
        if ($data['purpose'] === 'register' && $user) {
            throw ValidationException::withMessages(['email' => 'This email is already registered.']);
        }
        if ($data['purpose'] === 'reset' && $user?->role !== 'user') {
            return response()->noContent();
        }
        $code = (string) random_int(100000, 999999);
        $reset = $data['purpose'] === 'reset';
        $subject = $reset ? 'EVORA password reset' : 'EVORA email verification';
        $message = $reset
            ? "Your EVORA password reset code is $code. It expires in 10 minutes. If you did not request this, ignore this email.\n\nرمز إعادة تعيين كلمة مرور EVORA هو $code. تنتهي صلاحيته خلال ١٠ دقائق. إذا لم تطلبي الرمز، تجاهلي هذه الرسالة."
            : "Your EVORA verification code is $code. It expires in 10 minutes.";
        Mail::raw($message, function ($mail) use ($email, $subject) {
            $mail->to($email)->subject($subject);
        });
        $request->session()->put('challenge', [
            'user_id' => $user?->id, 'email' => $email, 'purpose' => $data['purpose'], 'hash' => Hash::make($code),
            'expires' => now()->addMinutes(10)->timestamp, 'remaining' => 5,
        ]);

        return response()->noContent();
    }

    private function consumeCode(Request $request, array $data): array
    {
        $challenge = $request->session()->pull('challenge');
        if (! $challenge || $challenge['expires'] <= time() || $challenge['purpose'] !== $data['purpose']
            || $challenge['email'] !== Str::lower($data['email']) || ! Hash::check($data['code'], $challenge['hash'])) {
            if ($challenge && --$challenge['remaining'] > 0) {
                $request->session()->put('challenge', $challenge);
            }
            throw ValidationException::withMessages(['code' => 'Invalid or expired code.']);
        }

        return $challenge;
    }

    public function verifyResetCode(Request $request)
    {
        $data = $request->validate(['email' => 'required|email|max:254', 'code' => 'required|digits:6']);
        $challenge = $this->consumeCode($request, $data + ['purpose' => 'reset']);
        $request->session()->regenerate(true);
        $request->session()->put('verified_reset', [
            'email' => $challenge['email'],
            'user_id' => $challenge['user_id'],
            'expires' => now()->addMinutes(5)->timestamp,
        ]);

        return response()->noContent();
    }

    public function verify(Request $request)
    {
        $data = $request->validate([
            'code' => 'required_if:purpose,register|digits:6',
            'password' => 'required|string|min:8|max:72',
            'password_confirmation' => 'required_if:purpose,reset|same:password',
            'purpose' => 'required|in:register,reset', 'name' => 'required_if:purpose,register|string|max:100',
            'email' => 'required|email',
        ]);
        if ($data['purpose'] === 'reset') {
            $challenge = $request->session()->pull('verified_reset');
            if (! $challenge || $challenge['expires'] <= time() || $challenge['email'] !== Str::lower($data['email'])) {
                throw ValidationException::withMessages(['reset' => 'Verify a new code before resetting your password.']);
            }
        } else {
            $challenge = $this->consumeCode($request, $data);
        }
        $user = DB::transaction(function () use ($data, $challenge) {
            $email = $challenge['email'];
            if ($data['purpose'] === 'register') {
                abort_if(User::where('email', $email)->exists(), 409);
                $user = new User;
                $user->name = $data['name'];
                $user->email = $email;
                $user->role = 'user';
            } else {
                $user = User::whereKey($challenge['user_id'])->where('role', 'user')->where('email', $email)->lockForUpdate()->firstOrFail();
                $this->revokeSessions($user);
            }
            $user->password = $data['password'];
            $user->email_verified_at = now();
            $user->save();

            return $user;
        });
        $this->start($request, $user);

        return response()->json(['user' => $this->details($user)]);
    }

    public function google()
    {
        abort_unless(config('services.google.client_id') && config('services.google.client_secret'), 503);

        return Socialite::driver('google')->with(['prompt' => 'select_account'])->redirect();
    }

    public function callback(Request $request)
    {
        $home = rtrim(config('beauty.public_url'), '/');
        try {
            $google = Socialite::driver('google')->user();
            $email = Str::lower((string) $google->getEmail());
            $id = (string) $google->getId();
            if (! $id || ! filter_var($email, FILTER_VALIDATE_EMAIL) || ($google->getRaw()['email_verified'] ?? false) !== true) {
                return redirect()->away($home.'/sign-in?error=google');
            }
            $user = User::where('google_id', $id)->first();
            if (! $user) {
                if (User::where('email', $email)->exists()) {
                    return redirect()->away($home.'/sign-in?error=existing');
                }
                $user = new User;
                $user->role = 'user';
                $user->name = Str::limit($google->getName() ?: Str::before($email, '@'), 100, '');
                $user->email = $email;
                $user->google_id = $id;
                $user->email_verified_at = now();
                $user->password = Str::random(60);
            }
            if ($user->role !== 'user') {
                return redirect()->away($home.'/sign-in?error=existing');
            }
            $user->avatar_url = $google->getAvatar();
            $user->save();
            $this->start($request, $user);

            return redirect()->away($home.'/dashboard');
        } catch (\Throwable $exception) {
            logger()->warning('Google sign-in failed', ['type' => $exception::class]);

            return redirect()->away($home.'/sign-in?error=google');
        }
    }

    public function logout(Request $request)
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }

    private function revokeSessions(User $user): void
    {
        $user->tokens()->delete();
        if (config('session.driver') === 'database') {
            DB::table(config('session.table'))->where('user_id', $user->id)->delete();
        }
    }

    public function destroy(Request $request, BeautyController $beauty)
    {
        $user = $request->user('sanctum');
        abort_unless($user->role === 'user', 403);
        DB::transaction(function () use ($request, $beauty, $user) {
            $beauty->clearData($request);
            foreach ([FeedbackMessage::class, BeautyUsage::class, StripeSubscription::class] as $model) {
                $model::where('user_id', (string) $user->id)->delete();
            }
            $this->revokeSessions($user);
            $user->delete();
        });

        return $this->logout($request);
    }
}
