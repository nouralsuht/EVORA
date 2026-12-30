<?php

namespace Tests\Unit;

use App\Services\RoutineSelection;
use PHPUnit\Framework\TestCase;

class RoutineSelectionTest extends TestCase
{
    public function test_jordanian_budget_and_exact_fils(): void
    {
        self::assertSame(30500, RoutineSelection::parseBudget('٣٠٫٥ د.أ'));
        self::assertSame(30000, RoutineSelection::parseBudget('30 JOD'));
        self::assertNull(RoutineSelection::parseBudget('30 USD'));
        self::assertSame(0, RoutineSelection::parseBudget('0'));
        $groups = [
            'cleanser' => [['cost' => 12000, 'fit' => 9], ['cost' => 7000, 'fit' => 2]],
            'moisturizer' => [['cost' => 8500, 'fit' => 5]],
            'sunscreen' => [['cost' => 14500, 'fit' => 4]],
        ];
        $chosen = (new RoutineSelection(['budget' => '30'], null))->choose($groups);
        self::assertCount(3, $chosen);
        self::assertSame(30000, array_sum(array_column($chosen, 'cost')));
        self::assertCount(2, (new RoutineSelection(['budget' => '29.999'], null))->choose($groups));
    }

    public function test_visible_observations_change_the_match_and_uncertain_ones_do_not(): void
    {
        $base = ['category' => 'cleanser', 'priceJod' => 5];
        $items = [
            $base + ['skin' => 'dry'],
            $base + ['skin' => 'oily', 'tags' => ['shine']],
            $base + ['skin' => 'oily', 'tags' => ['blemish']],
        ];
        $pick = function ($visibility) use ($items) {
            $selection = new RoutineSelection(['skinFeel' => 'لامعة بالكامل'], [
                'usable' => true, 'observations' => [['name' => 'Raised spots', 'visibility' => $visibility]],
            ]);
            return $selection->options($items, 'cleanser')[0]['tags'][0];
        };
        self::assertSame('shine', $pick('uncertain'));
        self::assertSame('shine', $pick('not_visible'));
        self::assertSame('blemish', $pick('noticeable'));
    }

    public function test_budget_changes_equivalent_products_without_losing_fit_or_coverage(): void
    {
        $groups = [
            'cleanser' => [
                ['cost' => 5000, 'fit' => 5],
                ['cost' => 9500, 'fit' => 5],
                ['cost' => 12000, 'fit' => 2],
            ],
            'moisturizer' => [['cost' => 7000, 'fit' => 4]],
        ];
        foreach (['', '12', '16.499', '16.500', '30'] as $budget) {
            $chosen = (new RoutineSelection(['budget' => $budget], null))->choose($groups);
            self::assertSame((float) $budget >= 16.5 ? 9500 : 5000, $chosen['cleanser']['cost']);
            self::assertSame(7000, $chosen['moisturizer']['cost']);
        }
    }
}
