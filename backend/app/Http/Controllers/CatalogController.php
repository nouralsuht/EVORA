<?php

namespace App\Http\Controllers;

use App\Models\BeautyProduct;
use App\Models\BeautyProfile;
use App\Models\BeautyRoutine;
use App\Models\SkinAnalysis;

use App\Services\{BeautyStore, CustomerIdentity, RoutineCatalog, RoutineSelection};
use App\Support\Contract;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class CatalogController extends Controller
{
    public function save(Request $request, CustomerIdentity $identity, BeautyStore $store, RoutineCatalog $catalog, string $product)
    {
        $user = $identity->required($request);
        $item = $catalog->shelfItem($product, $request->query('lang') === 'ar');
        abort_if(!$item, 404, 'Unknown catalog product.');
        return Cache::lock('catalog-save:'.hash('sha256', $user), 10)->block(3, function () use ($store, $user, $item, $product) {
            $products = $store->list(BeautyProduct::class, $user, 200);
            foreach ($products as $existing) {
                if (($existing['catalogId'] ?? null) === $product || ($existing['name'] === $item['name'] && $existing['brand'] === $item['brand'])) {
                    return response()->json($existing);
                }
            }
            abort_if(count($products) >= 200, 409, 'Your shelf is full.');
            return response()->json($store->insert(BeautyProduct::class, $user, $item, $product), 201);
        });
    }

    public function __invoke(Request $request, CustomerIdentity $identity, BeautyStore $store, RoutineCatalog $catalog)
    {
        $user = $identity->required($request);
        $routine = $store->latest(BeautyRoutine::class, $user);
        $profile = $store->data(BeautyProfile::class, $user);
        if ($profile && $request->has('budget')) {
            $preview = $request->query('budget');
            abort_if(!is_string($preview) || RoutineSelection::parseBudget($preview) === null, 422, 'Invalid JOD budget.');
            $profile['budget'] = $preview;
        }
        $limit = RoutineSelection::parseBudget($profile['budget'] ?? '');
        $response = !$routine || !$profile ? ['routineId' => null, 'groups' => []] : [
            'routineId' => $routine['id'],
            'budgetJod' => $limit === null ? null : $limit / 1000,
            'groups' => $catalog->groups($routine, $profile, $store->latest(SkinAnalysis::class, $user)),
        ];
        return response()->json(Contract::check('CatalogRecommendations', $response));
    }
}
