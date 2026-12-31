<?php

namespace App\Http\Controllers;

use App\Models\BeautyProfile;
use App\Models\SkinAnalysis;
use App\Models\StripeSubscription;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminCustomerController extends Controller
{
    public static function reference(string $user): string
    {
        return strtoupper(substr(hash_hmac('sha256', $user, config('app.key')), 0, 12));
    }

    public function __invoke(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'admin', 403);

        $analyses = SkinAnalysis::query()
            ->selectRaw('user_id, COUNT(*) AS analysis_count')
            ->groupBy('user_id');

        $profiles = BeautyProfile::query()->from('beauty_profiles as profile')
            ->leftJoinSub($analyses, 'activity', 'activity.user_id', '=', 'profile.user_id')
            ->select('profile.user_id', 'profile.updated_at')
            ->selectRaw("NULLIF(TRIM(JSON_UNQUOTE(JSON_EXTRACT(profile.data, '$.country'))), '') AS country")
            ->selectRaw('COALESCE(activity.analysis_count, 0) AS analysis_count');

        $filter = $request->validate(['subscription' => ['sometimes', 'in:all,active,stripe,admin']])['subscription'] ?? 'all';
        $memberIds = BeautyProfile::query()->select('user_id')
            ->union(StripeSubscription::query()->select('user_id'));
        $stripeActive = "stripe.status = 'active'";
        $membershipActive = 'membership.user_id IS NOT NULL';
        $directory = DB::query()->fromSub($memberIds, 'customer')
            ->leftJoinSub($profiles, 'profile', 'profile.user_id', '=', 'customer.user_id')
            ->leftJoin('beauty_stripe_subscriptions as stripe', 'stripe.user_id', '=', 'customer.user_id')
            ->leftJoin('beauty_premium_memberships as membership', function ($join) {
                $join->on('membership.user_id', '=', 'customer.user_id')
                    ->where(fn ($query) => $query->whereNull('membership.ends_on')
                        ->orWhere('membership.ends_on', '>=', now('UTC')->toDateString()));
            })
            ->leftJoin('beauty_plans as plan', 'plan.code', '=', 'membership.plan')
            ->select('customer.user_id', 'profile.country', 'profile.analysis_count', 'profile.updated_at')
            ->selectRaw("CASE WHEN $stripeActive AND stripe.plan = 'plus' THEN 'Plus' WHEN $stripeActive THEN 'Premium' WHEN $membershipActive THEN COALESCE(plan.name, CASE WHEN membership.plan = 'plus' THEN 'Plus' ELSE 'Premium' END) ELSE 'Free' END AS plan_name")
            ->selectRaw("CASE WHEN $stripeActive OR $membershipActive THEN 'active' WHEN stripe.checkout_id IS NOT NULL THEN COALESCE(stripe.status, 'pending') ELSE NULL END AS subscription_status")
            ->selectRaw("CASE WHEN $stripeActive THEN 'Stripe' WHEN $membershipActive THEN 'Admin' WHEN stripe.checkout_id IS NOT NULL THEN 'Stripe' ELSE NULL END AS subscription_source");

        match ($filter) {
            'active' => $directory->whereRaw("($stripeActive OR $membershipActive)"),
            'stripe' => $directory->whereRaw($stripeActive),
            'admin' => $directory->whereRaw($membershipActive)->where(fn ($query) =>
                $query->whereNull('stripe.status')->orWhere('stripe.status', '<>', 'active')),
            default => null,
        };

        $customers = $directory->orderByDesc('profile.updated_at')->orderBy('customer.user_id')
            ->paginate(10)->through(fn ($profile) => [
                'reference' => self::reference($profile->user_id),
                'country' => $profile->country,
                'analyses' => (int) $profile->analysis_count,
                'profileUpdatedAt' => $profile->updated_at,
                'planName' => $profile->plan_name,
                'subscriptionStatus' => $profile->subscription_status,
                'subscriptionSource' => $profile->subscription_source,
            ]);

        $countries = DB::query()->fromSub($profiles, 'customers')
            ->selectRaw('MIN(country) AS country, COUNT(*) AS profiles, SUM(analysis_count) AS analyses')
            ->groupByRaw('LOWER(country)')
            ->orderByDesc('analyses')->orderByDesc('profiles')->orderBy('country')
            ->get()->map(fn ($country) => [
                'country' => $country->country,
                'profiles' => (int) $country->profiles,
                'analyses' => (int) $country->analyses,
            ]);

        return response()->json(['customers' => $customers, 'countries' => $countries, 'profilesCount' => $countries->sum('profiles')])
            ->header('Cache-Control', 'private, no-store');
    }
}
