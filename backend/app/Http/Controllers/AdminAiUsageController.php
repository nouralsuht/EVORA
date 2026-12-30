<?php

namespace App\Http\Controllers;

use App\Models\BeautyPlan;
use App\Models\BeautyProfile;
use App\Models\BeautySetting;
use App\Models\BeautyUsage;
use App\Models\PremiumMembership;

use App\Services\BeautyAllowance;
use App\Support\BeautyException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminAiUsageController
{
    public function createPlan(Request $request, BeautyAllowance $allowance): JsonResponse
    {
        abort_unless($request->user()->role === 'admin', 403);
        $request->merge(['name' => trim($request->string('name')->toString())]);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:60', 'not_in:Free,Premium,free,premium'],
            'monthlyLimit' => ['required', 'integer', 'min:0', 'max:10000'],
        ]);
        $name = $data['name'];
        $normalized = mb_strtolower($name);
        abort_if(in_array($normalized, ['free', 'plus', 'premium'], true), 422, 'Choose a different plan name.');
        $code = 'custom-'.hash('sha256', $normalized);
        $created = BeautyPlan::query()->insertOrIgnore([
            'code' => $code, 'name' => $name, 'monthly_limit' => $data['monthlyLimit'],
        ]);
        abort_unless($created, 422, 'A plan with that name already exists.');

        return response()->json(['customPlans' => $allowance->customPlans()], 201);
    }

    public function membership(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'admin', 403);

        $data = $request->validate([
            'reference' => ['required', 'regex:/^[a-f0-9]{12}$/i'],
            'plan' => ['required', 'string', 'max:80'],
            'durationMonths' => ['nullable', 'integer', 'in:1,2,12', 'prohibits:endsOn'],
            'endsOn' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:'.now('UTC')->toDateString()],
        ]);

        $reference = strtoupper($data['reference']);
        $customer = BeautyProfile::query()->select('user_id')->orderBy('user_id')->cursor()
            ->first(fn ($profile) => AdminCustomerController::reference($profile->user_id) === $reference);
        if (!$customer) {
            throw new BeautyException(404, 'Customer reference not found.', 'CUSTOMER_NOT_FOUND');
        }

        $plan = $data['plan'];
        if (!in_array($plan, ['free', 'plus', 'premium'], true) && !BeautyPlan::query()->where('code', $plan)->exists()) {
            throw new BeautyException(422, 'Choose an existing plan.', 'PLAN_NOT_FOUND');
        }

        $endsOn = null;
        if ($plan !== 'free') {
            $endsOn = isset($data['durationMonths'])
                ? now('UTC')->addMonthsNoOverflow((int) $data['durationMonths'])->toDateString()
                : ($data['endsOn'] ?? null);
            PremiumMembership::query()->upsert([
                ['user_id' => $customer->user_id, 'ends_on' => $endsOn, 'plan' => $plan],
            ], ['user_id'], ['ends_on', 'plan']);
        } else {
            PremiumMembership::query()->where('user_id', $customer->user_id)->delete();
        }

        return response()->json(['reference' => $reference, 'plan' => $plan, 'endsOn' => $endsOn]);
    }

    public function __invoke(Request $request, BeautyAllowance $allowance): JsonResponse
    {
        if ($request->user()->role !== 'admin') {
            throw new BeautyException(403, 'Administrator access is required.', 'ADMIN_REQUIRED');
        }

        if ($request->isMethod('PATCH')) {
            $validated = $request->validate([
                'monthlyLimit' => ['required', 'integer', 'min:0', 'max:10000'],
                'premiumLimit' => ['required', 'integer', 'gte:monthlyLimit', 'max:10000'],
                'customLimits' => ['sometimes', 'array'],
                'customLimits.*' => ['required', 'array:code,monthlyLimit'],
                'customLimits.*.code' => ['required', 'string', 'distinct', 'exists:beauty_plans,code'],
                'customLimits.*.monthlyLimit' => ['required', 'integer', 'min:0', 'max:10000'],
            ]);

            DB::transaction(function () use ($validated) {
                BeautySetting::query()->upsert([
                    ['key' => BeautyAllowance::LIMIT_SETTING, 'value' => (int) $validated['monthlyLimit']],
                    ['key' => BeautyAllowance::PREMIUM_LIMIT_SETTING, 'value' => (int) $validated['premiumLimit']],
                ], ['key'], ['value']);
                foreach ($validated['customLimits'] ?? [] as $plan) {
                    BeautyPlan::query()->where('code', $plan['code'])
                        ->update(['monthly_limit' => (int) $plan['monthlyLimit']]);
                }
            });
        }

        return response()->json([
            'monthlyLimit' => $allowance->limit(),
            'premiumLimit' => $allowance->premiumLimit(),
            'customPlans' => $allowance->customPlans(),
            'actionsThisMonth' => (int) BeautyUsage::query()
                ->where('period', now('UTC')->format('Y-m'))
                ->sum('used'),
        ]);
    }
}
