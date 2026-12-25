<?php

namespace App\Services;

use App\Models\CatalogProduct;

class RoutineCatalog
{
    public function __construct(private BeautyCatalog $categories) {}

    private function products(): array
    {
        return CatalogProduct::orderBy('id')->get(CatalogProduct::FIELDS)->toArray();
    }

    public function withImages(array $items): array
    {
        if (!$items) return [];
        $products = CatalogProduct::withTrashed()->whereIn('id', array_column($items, 'catalogId'))
            ->get(['id','name','brand','imageUrl','priceJod','sourceUrl','deleted_at'])->keyBy('id');
        foreach ($items as $index => $item) {
            $product = $products->get($item['catalogId'] ?? '');
            if (!$product) continue;
            $items[$index]['imageUrl'] = $product->imageUrl;
            if (!$product->trashed()) {
                $items[$index]['priceJod'] = $product->priceJod;
                $items[$index]['sourceUrl'] = $product->sourceUrl;
                if (!$item['confirmed']) {
                    $items[$index]['name'] = $product->name;
                    $items[$index]['brand'] = $product->brand;
                }
            }
        }
        return $items;
    }

    public function shelfItem(string $id, bool $arabic): ?array
    {
        $product = CatalogProduct::select(CatalogProduct::FIELDS)->find($id);
        if ($product) {
            return [
                'name' => $product['name'], 'brand' => $product['brand'],
                'category' => $this->copy($product['category'], $arabic)[0],
                'ingredients' => '', 'instructions' => '', 'confirmed' => false,
            ];
        }
        return null;
    }

    public function groups(array $routine, array $profile, ?array $analysis): array
    {
        $products = $this->products();
        $arabic = $routine['language'] === 'ar';
        $selection = new RoutineSelection($profile, $analysis);
        $candidates = [];
        $suggestions = [];
        foreach ($routine['recommendations'] as $suggestion) {
            $category = $this->category($suggestion['category']);
            if ($category !== null) $suggestions[$category] = $suggestion;
        }

        $groups = [];
        foreach (['morning', 'evening'] as $period) {
            foreach ($routine[$period] as $step) {
                if ($step['fromShelf']) continue;
                $category = $this->category($step['product']) ?? $this->category($step['title']);
                if ($category === null || ($category === 'sunscreen' && $period === 'evening')) continue;

                if (!isset($groups[$category])) {
                    [$label, $description, $instructions] = $this->copy($category, $arabic);
                    $candidates[$category] = $selection->options($products, $category);
                    $groups[$category] = [
                        'category' => $label,
                        'reason' => $suggestions[$category]['reason'] ?? '',
                        'shoppingTip' => $suggestions[$category]['shoppingTip'] ?? '',
                        'status' => 'empty',
                        'periods' => [],
                        'products' => [],
                    ];
                }
                if (!in_array($period, $groups[$category]['periods'], true)) {
                    $groups[$category]['periods'][] = $period;
                }
            }
        }

        $chosen = $selection->choose($candidates);
        $total = array_sum(array_column($chosen, 'cost'));
        foreach ($groups as $category => &$group) {
            $group['overBudget'] = !isset($chosen[$category]) && !empty($candidates[$category]);
            if (!isset($chosen[$category])) continue;
            $group['status'] = 'available';
            [, $description, $instructions] = $this->copy($category, $arabic);
            $primary = $chosen[$category];
            $brands = [];
            foreach ([$primary, ...$candidates[$category]] as $option) {
                if (isset($brands[$option['brand']])) continue;
                if ($selection->budget !== null && $total - $primary['cost'] + $option['cost'] > $selection->budget) continue;
                $brands[$option['brand']] = true;
                $group['products'][] = [
                    ...array_diff_key($option, array_flip(['skin', 'category', 'fit', 'cost', 'tags'])),
                    'description' => $description, 'instructions' => $instructions, 'ingredients' => '',
                ];
                if (count($group['products']) === 3) break;
            }
        }
        unset($group);
        return array_values($groups);
    }

    private function category(string $label): ?string
    {
        if (preg_match('/lip balm|lip moistur|مرطب شفاه|بلسم الشفاه|ترطيب الشفاه/iu', $label)) return 'lip';
        if (preg_match('/make.?up remover|مزيل المكياج|مزيل مكياج/iu', $label)) return 'remover';
        if (preg_match('/eye cream|eye moistur|eye contour|مرطب حول العين|كريم العين/iu', $label)) return 'eye';
        if (preg_match('/hydrat\w* serum|serum.*hydrat|سيروم مرطب|سيروم.*ترطيب/iu', $label)) return 'serum';
        if (preg_match('/gentle toner|hydrating toner|تونر لطيف|تونر مرطب/iu', $label)) return 'toner';

        return $this->categories->category($label)
            ?? (preg_match('/face wash|cleanse|غسل الوجه|تنظيف|تنظیف/iu', $label) ? 'cleanser' : null)
            ?? (preg_match('/hydrat|ترطيب/iu', $label) ? 'moisturizer' : null);
    }

    private function copy(string $category, bool $arabic): array
    {
        return $arabic ? match ($category) {
            'serum' => ['سيروم مرطب', 'سيروم لترطيب الوجه.', 'اتبعي تعليمات العبوة.'],
            'toner' => ['تونر لطيف', 'تونر ضمن خطوات تنظيف الوجه.', 'اتبعي تعليمات العبوة.'],
            'remover' => ['مزيل مكياج', 'منتج لإزالة المكياج.', 'اتبعي تعليمات العبوة.'],
            'eye' => ['مرطب حول العين', 'مرطب لمنطقة حول العين.', 'اتبعي تعليمات العبوة.'],
            'cleanser' => ['غسول الوجه', 'غسول لإزالة الأوساخ وبقايا العناية من سطح البشرة.', 'استخدميه في خطوة التنظيف واتبعي تعليمات العبوة للشطف أو المسح.'],
            'moisturizer' => ['مرطب الوجه', 'مرطب للمساعدة على ترطيب البشرة وتقليل الشعور بالشد.', 'ضعيه بعد التنظيف على الوجه حسب تعليمات العبوة.'],
            'sunscreen' => ['واقي الشمس', 'واقي شمس للوجه ضمن روتين الصباح.', 'ضعيه كآخر خطوة قبل المكياج، واتّبعي تعليمات العبوة للكمية وإعادة التطبيق.'],
            'lip' => ['بلسم الشفاه', 'بلسم لترطيب الشفاه الجافة.', 'ضعيه على الشفاه حسب تعليمات العبوة.'],
        } : match ($category) {
            'serum' => ['Hydrating serum', 'A serum for facial hydration.', 'Follow the directions on the package.'],
            'toner' => ['Gentle toner', 'A toner for a cleansing routine.', 'Follow the directions on the package.'],
            'remover' => ['Makeup remover', 'A product for removing makeup.', 'Follow the directions on the package.'],
            'eye' => ['Eye moisturizer', 'A moisturizer for the eye contour.', 'Follow the directions on the package.'],
            'cleanser' => ['Face cleanser', 'A cleanser for removing surface dirt and skincare residue.', 'Use during cleansing and follow the label for rinsing or wiping off.'],
            'moisturizer' => ['Face moisturizer', 'A moisturizer to help hydrate skin and ease the feeling of tightness.', 'Apply after cleansing, following the package directions.'],
            'sunscreen' => ['Sunscreen', 'Face sunscreen for the morning routine.', 'Apply as the last skincare step before makeup. Follow the label for amount and reapplication.'],
            'lip' => ['Lip balm', 'A balm for moisturizing dry lips.', 'Apply to the lips as directed on the package.'],
        };
    }
}
