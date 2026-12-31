<?php

namespace App\Services;

use App\Models\BeautyPlan;
use App\Models\BeautySetting;
use App\Models\BeautyUsage;
use App\Models\PremiumMembership;
use App\Models\StripeSubscription;

use App\Support\BeautyException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class BeautyAllowance
{
    private const DEFAULT_LIMIT = 5;
    public const LIMIT_SETTING = 'monthly_ai_limit';
    public const PREMIUM_LIMIT_SETTING = 'premium_monthly_ai_limit';
    private const LOCK_SECONDS = 120;

    public function limit(): int
    {
        return (int) (BeautySetting::query()->where('key', self::LIMIT_SETTING)->value('value') ?? self::DEFAULT_LIMIT);
    }

    public function premiumLimit(): int
    {
        return (int) (BeautySetting::query()->where('key', self::PREMIUM_LIMIT_SETTING)->value('value') ?? 25);
    }

    public function customPlans(): array
    {
        return BeautyPlan::query()->orderBy('monthly_limit')->orderBy('name')->get()->map(fn ($plan) => [
            'code' => $plan->code,
            'name' => $plan->name,
            'monthlyLimit' => (int) $plan->monthly_limit,
        ])->all();
    }

    private function activePlan(?string $user): string
    {
        $stripePlan = $user === null ? null : StripeSubscription::query()
            ->where(['user_id' => $user, 'status' => 'active'])->value('plan');
        if ($stripePlan) return $stripePlan;

        return $user === null ? 'free' : (PremiumMembership::query()
            ->where('user_id', $user)
            ->where(fn ($query) => $query->whereNull('ends_on')->orWhere('ends_on', '>=', now('UTC')->toDateString()))
            ->value('plan') ?? 'free');
    }

    private function planLimit(string $plan): int
    {
        return match ($plan) {
            'free' => $this->limit(),
            'plus' => 15,
            'premium' => $this->premiumLimit(),
            default => (int) (BeautyPlan::query()->where('code', $plan)->value('monthly_limit') ?? $this->limit()),
        };
    }

    private function usedForPlan(?BeautyUsage $row, string $plan): int
    {
        $total = (int) ($row?->used ?? 0);
        $premium = (int) ($row?->premium_used ?? 0);
        return match ($plan) {
            'premium' => $premium,
            'free' => max(0, $total - $premium),
            default => $total,
        };
    }

    public function summary(?string $user): array
    {
        $period = now('UTC')->format('Y-m');
        $plan = $this->activePlan($user);
        $row = $user ? BeautyUsage::query()->where(['user_id' => $user, 'period' => $period])->first() : null;
        $used = $this->usedForPlan($row, $plan);
        $freeLimit = $this->limit();
        $premiumLimit = $this->premiumLimit();
        $limit = $this->planLimit($plan);
        return ['plan' => $plan, 'customPlans' => $this->customPlans(), 'freeAiLimit' => $freeLimit, 'premiumAiLimit' => $premiumLimit, 'aiUsed' => $used, 'aiLimit' => $limit, 'aiRemaining' => max(0, $limit - $used), 'resetAt' => now('UTC')->startOfMonth()->addMonth()->toISOString()];
    }

    public function run(string $user, callable $task): mixed
    {
        // The upstream HTTP budget must fit within the PHP request and lock budgets.
        set_time_limit(105);
        $lock = Cache::lock('beauty-ai:'.hash('sha256', $user), self::LOCK_SECONDS);
        if (!$lock->get()) throw new BeautyException(429, 'An AI request is already running. Please wait.', 'AI_BUSY');
        $period = now('UTC')->format('Y-m');
        $where = ['user_id' => $user, 'period' => $period];
        $reserved = null;
        try {
            $reserved = DB::transaction(function () use ($where, $user) {
                BeautyUsage::query()->insertOrIgnore([...$where, 'used' => 0]);
                $row = BeautyUsage::query()->where($where)->lockForUpdate()->first();
                $plan = $this->activePlan($user);
                if ($this->usedForPlan($row, $plan) >= $this->planLimit($plan)) throw new BeautyException(429, 'You have used this month\'s AI allowance.', 'AI_LIMIT_REACHED');
                $counts = $plan === 'premium' ? ['used' => 1, 'premium_used' => 1] : ['used' => 1];
                BeautyUsage::query()->where($where)->toBase()->incrementEach($counts);
                return $counts;
            });
            return $task();
        } catch (\Throwable $e) {
            if ($reserved) BeautyUsage::query()->where($where)->where('used', '>', 0)->toBase()->decrementEach($reserved);
            throw $e;
        } finally {
            $lock->release();
        }
    }
}
