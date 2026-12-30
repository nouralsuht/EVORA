<?php

namespace App\Services;

class RoutineSelection
{
    private array $traits = [];
    private array $signals = [];
    public readonly ?int $budget;

    public static function parseBudget(string $value): ?int
    {
        $raw = strtr(trim($value), array_combine(mb_str_split('٠١٢٣٤٥٦٧٨٩٫,'), str_split('0123456789..')));
        $currency = '(?:JOD|JD|د\.?\s*أ\.?|دينار(?: أردني)?)';
        return preg_match("/^$currency?\s*(\d{1,6}(?:\.\d{1,3})?)\s*$currency?$/iu", $raw, $m)
            ? (int) round((float) $m[1] * 1000) : null;
    }

    public function __construct(array $profile, ?array $analysis)
    {
        $this->budget = self::parseBudget($profile['budget'] ?? '');
        if (!($analysis['usable'] ?? false)) $analysis = [];
        foreach ([$profile['skinFeel'] ?? '', $analysis['skinType'] ?? ''] as $value) {
            $value = explode('(', $value)[0];
            if (preg_match('/combination|T-zone|مختلط|منطقة T/iu', $value)) $this->traits['combination'] = true;
            elseif (preg_match('/dry|tight|جاف|جفاف/iu', $value)) $this->traits['dry'] = true;
            elseif (preg_match('/oily|shiny|دهني|زيتي|لامعة|لمعان/iu', $value)) $this->traits['oily'] = true;
        }
        if (isset($this->traits['dry'], $this->traits['oily'])) $this->traits = ['combination' => true];
        if (!preg_match('/rarely|نادر/iu', $profile['sensitivity'] ?? '')) $this->signals['sensitive'] = 5;
        foreach ($profile['concerns'] ?? [] as $concern) $this->signal($concern, 2);
        foreach ($analysis['observations'] ?? [] as $observation) {
            $weight = match ($observation['visibility'] ?? '') { 'noticeable' => 6, 'slight' => 3, default => 0 };
            if ($weight) $this->signal($observation['name'], $weight);
        }
    }

    private function signal(string $name, int $weight): void
    {
        if (preg_match('/lip|شفاه|شفايف/iu', $name)) return;
        $patterns = [
            'marks' => 'flat|marks|dark spots|تصبغ|بقع داكنة|آثار|مسطح',
            'blemish' => 'raised|bumps|breakouts|حبوب|بثور|بارز|نتوء',
            'dryness' => 'dry|flaking|جفاف|جاف|تقشر|قشور',
            'shine' => 'shine|shiny|لمعان',
            'pores' => 'pore|مسام',
            'sensitive' => 'redness|احمرار',
        ];
        foreach ($patterns as $tag => $pattern) {
            if (preg_match("/$pattern/iu", $name)) $this->signals[$tag] = max($weight, $this->signals[$tag] ?? 0);
        }
    }

    public function options(array $products, string $category): array
    {
        $options = [];
        foreach ($products as $p) {
            if ($p['category'] !== $category || !isset($p['priceJod'])) continue;
            $skin = $p['skin'];
            $fit = isset($this->traits[$skin]) ? 5 : ($skin === 'neutral' ? 2 : 0);
            if (isset($this->traits['combination']) && $skin === 'oily') $fit = 3;
            if (!$fit) continue;
            foreach ($p['tags'] ?? [] as $tag) $fit += $this->signals[$tag] ?? 0;
            $options[] = $p + ['fit' => $fit, 'cost' => (int) round($p['priceJod'] * 1000)];
        }
        usort($options, fn ($a, $b) => [$b['fit'], $a['cost']] <=> [$a['fit'], $b['cost']]);
        return $options;
    }

    // Keep the best basket at each cost in fils. Maximize core coverage, then total coverage, then fit.
    public function choose(array $groups): array
    {
        $states = [0 => ['rank' => [0,0,0], 'items' => []]];
        foreach ($groups as $category => $options) {
            $next = $states;
            foreach ($states as $cost => $state) {
                foreach ($options as $p) {
                    $total = $cost + $p['cost'];
                    if ($this->budget !== null && $total > $this->budget) continue;
                    [$core,$count,$fit] = $state['rank'];
                    $rank = [$core + (int) in_array($category, ['cleanser','moisturizer','sunscreen'], true), $count+1, $fit+$p['fit']];
                    if (!isset($next[$total]) || $rank > $next[$total]['rank']) {
                        $next[$total] = ['rank' => $rank, 'items' => $state['items'] + [$category => $p]];
                    }
                }
            }
            ksort($next);
            $states = [];
            $best = null;
            foreach ($next as $cost => $state) {
                if ($best !== null && $state['rank'] <= $best) continue;
                $states[$cost] = $state;
                $best = $state['rank'];
            }
        }
        $chosen = end($states)['items'];
        if ($this->budget === null || !$chosen) return $chosen;

        // Keep the winning categories and fit. Split spare fils across categories
        // with equally suitable alternatives, carrying unused shares forward.
        $remaining = $this->budget - array_sum(array_column($chosen, 'cost'));
        $alternatives = [];
        foreach ($chosen as $category => $item) {
            foreach ($groups[$category] as $option) {
                $extra = $option['cost'] - $item['cost'];
                if ($option['fit'] === $item['fit'] && $extra > 0 && $extra <= $remaining) {
                    $alternatives[$category][$extra] ??= $option;
                }
            }
        }

        $pending = count($alternatives);
        foreach ($alternatives as $category => $options) {
            $share = intdiv($remaining, $pending--);
            krsort($options);
            foreach ($options as $extra => $option) {
                if ($extra > $share) continue;
                $chosen[$category] = $option;
                $remaining -= $extra;
                break;
            }
        }
        return $chosen;
    }
}
