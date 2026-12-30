<?php

namespace App\Services;

final class SkinReading
{
    public static function regions(array $item): array
    {
        if (!in_array($item['visibility'] ?? null, ['slight', 'noticeable'], true)
            || !is_array($item['regions'] ?? null)) return [];
        $valid = [];
        foreach ($item['regions'] as $box) {
            if (!is_array($box) || !array_is_list($box) || count($box) !== 4) continue;
            foreach ($box as $v) {
                if ((!is_int($v) && !is_float($v)) || $v < 0 || $v > 1000) continue 2;
            }
            [$top, $left, $bottom, $right] = $box;
            if ($bottom <= $top || $right <= $left || $bottom - $top > 500 || $right - $left > 600) continue;
            $valid[] = $box;
            if (count($valid) === 6) break;
        }
        return $valid;
    }

    public static function refine(?array $reading): ?array
    {
        if (!($reading['usable'] ?? false)) return $reading;

        $sentences = preg_split('/(?<=[.!?؟])\s+/u', trim($reading['summary']));
        $summary = array_filter($sentences, static fn ($s) => !preg_match(
            '/\b(photo|image|picture|lighting|resolution|well[- ]lit|camera)\b|الصورة|الإضاءة|جودة التصوير|الكاميرا/iu', $s
        ));
        $reading['summary'] = trim(implode(' ', $summary)) ?: self::fromObservations($reading);
        $reading['suggestions'] = self::uniqueTips($reading['suggestions']);
        return $reading;
    }

    private static function fromObservations(array $reading): string
    {
        $priorities = [];
        foreach ($reading['observations'] as $item) {
            $text = trim($item['description']);
            if ($text === '' || !in_array($item['visibility'], ['noticeable', 'slight'], true)) continue;
            $priority = $item['visibility'] === 'noticeable' ? 2 : 1;
            if (preg_match('/shine|dry patches|لمعان|جفاف/iu', $item['name'])) $priority += 0.5;
            $priorities[$text] = $priority;
        }
        arsort($priorities);
        if ($priorities) {
            $lines = array_slice(array_keys($priorities), 0, 2);
            return implode(' ', array_map(fn ($s) => preg_match('/[.!?؟]$/u', $s) ? $s : $s.'.', $lines));
        }
        $uncertain = !$reading['observations'] || in_array('uncertain', array_column($reading['observations'], 'visibility'), true);
        if ($reading['language'] === 'ar') {
            return $uncertain ? 'لا تتوفر ملاحظات كافية لوصف حالة البشرة بدقة.' : 'لم تظهر علامات واضحة ضمن السمات التي جرى تقييمها.';
        }
        return $uncertain ? 'There are too few clear observations to describe your skin reliably.' : 'No distinct signs were visible among the features assessed.';
    }

    private static function uniqueTips(array $tips): array
    {
        $topics = [
            'sun' => 'sunscreen|sun protection|sunblock|\bspf|واقي الشمس|واقي شمس|الحمايه من الشمس|واق الشمس',
            'cleanse' => 'cleans(?:er|ing|e)|face wash|غسول|منظف|تنظيف البشره',
            'moisture' => 'moisturi[sz]|مرطب|ترطيب',
            'lips' => 'lip balm|شفاه|شفتين',
            'picking' => 'picking|squeez|عصر الحبوب|العبث بالحبوب',
            'test' => 'patch test|اختبار الحساسيه',
        ];
        $seen = [];
        $result = [];
        foreach ($tips as $tip) {
            $key = mb_strtolower(trim($tip));
            $key = strtr($key, ['أ'=>'ا', 'إ'=>'ا', 'ة'=>'ه', 'ى'=>'ي']);
            $key = trim(preg_replace('/[\p{P}\s]+/u', ' ', preg_replace('/\p{Mn}/u', '', $key)));
            if (!$key || isset($seen[$key])) continue;
            $matches = [];
            foreach ($topics as $topic => $pattern) {
                if (preg_match('/'.$pattern.'/iu', $key)) $matches[] = $topic;
            }
            // Keep distinct actions and precautions even if they mention the same product.
            if (in_array('lips', $matches, true)) $matches = array_diff($matches, ['moisture']);
            if ($matches && !preg_match('/avoid|stop|reapply|discontinue|تجنب|اعاده|توقف|لا ت/iu', $key)) {
                $topicKey = implode('+', $matches);
                if (isset($seen[$topicKey])) continue;
                $seen[$topicKey] = true;
            }
            $seen[$key] = true;
            $result[] = trim($tip);
        }
        return $result;
    }
}
