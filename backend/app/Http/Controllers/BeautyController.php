<?php

namespace App\Http\Controllers;

use App\Models\BeautyProduct;
use App\Models\ColorAnalysis;
use App\Models\BeautyProfile;
use App\Models\BeautyReminder;
use App\Models\BeautyRoutine;
use App\Models\MakeupLook;
use App\Models\PremiumMembership;
use App\Models\SkinAnalysis;
use App\Models\SkinAnalysisPhoto;

use App\Services\{BeautyAi, BeautyAllowance, BeautyStore, CustomerIdentity, RoutineCatalog, SkinReading};
use App\Support\{BeautyException, Contract};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Crypt;

class BeautyController extends Controller
{
    public function __construct(private BeautyStore $store, private CustomerIdentity $identity, private BeautyAllowance $allowance, private BeautyAi $ai) {}

    public function summary(Request $r)
    {
        $user = $this->identity->current($r);
        $count = fn ($model) => $user ? $model::query()->where('user_id', $user)->count() : 0;
        return response()->json([
            'signedIn' => $user !== null, ...$this->allowance->summary($user), 'billingAvailable' => BeautyStripeController::configured(),
            'plusBillingAvailable' => BeautyStripeController::plusConfigured(),
            'stripeActive' => $user !== null && \App\Models\StripeSubscription::query()->where(['user_id' => $user, 'status' => 'active'])->exists(),
            'analysesCount' => $count(SkinAnalysis::class), 'productsCount' => $count(BeautyProduct::class), 'looksCount' => $count(MakeupLook::class),
            'profile' => $this->store->data(BeautyProfile::class, $user),
            'latestAnalysis' => SkinReading::refine($this->store->latest(SkinAnalysis::class, $user)),
            'routine' => $this->store->latest(BeautyRoutine::class, $user),
        ]);
    }

    private function profileComplete(array $p): void
    {
        foreach (['skinFeel', 'sensitivity', 'currentCare', 'lifestyle'] as $field) {
            if (!trim($p[$field] ?? '')) throw new BeautyException(400, 'Please answer all five skin questions.', 'PROFILE_REQUIRED');
        }
        if (empty($p['concerns']) || in_array('', array_map('trim', $p['concerns']), true)
            || mb_strlen(trim($p['currentCare'])) < 2 || mb_strlen(trim($p['lifestyle'])) < 2) {
            throw new BeautyException(400, 'Please answer all five skin questions.', 'PROFILE_REQUIRED');
        }
    }

    private function upsertProfile(string $user, array $p): void
    {
        BeautyProfile::query()->updateOrInsert(['user_id' => $user], ['data' => json_encode($p), 'updated_at' => now()]);
    }

    private function input(Request $r, string $schema): array
    {
        $payload = $r->json()->all();
        // Color measurements are validated separately and never sent to the skin AI.
        if ($schema === 'SkinPhotoInput') unset($payload['colorAnalysis']);
        $profileDefaults = ['budget' => '', 'country' => ''];
        if ($schema === 'BeautyProfile') {
            $payload += $profileDefaults;
        } elseif ($schema === 'SkinPhotoInput' && is_array($payload['profile'] ?? null)) {
            $payload['profile'] += $profileDefaults;
        } elseif ($schema === 'ProductInput') {
            $payload += ['brand' => '', 'category' => '', 'ingredients' => '', 'instructions' => ''];
        }
        $data = Contract::input($schema, $payload);
        if ($schema === 'LookInput') {
            $data['name'] = trim($data['name']);
            if ($data['name'] === '') throw new BeautyException(400, 'Enter a look name.', 'VALIDATION_ERROR');
        }
        if (in_array($schema, ['BeautyProfile', 'SkinPhotoInput'], true)) {
            $profile = $schema === 'BeautyProfile' ? $data : $data['profile'];
            $this->profileComplete($profile);
            $budget = trim($profile['budget'] ?? '');
            if ($budget !== '' && \App\Services\RoutineSelection::parseBudget($budget) === null) {
                throw new BeautyException(400, 'Enter a valid budget in JOD.', 'VALIDATION_ERROR');
            }
        }
        return $data;
    }

    public function profile(Request $r)
    {
        $user = $this->identity->required($r);
        $p = $this->input($r, 'BeautyProfile');
        $this->upsertProfile($user, $p);
        return response()->json($p);
    }

    public function colorAnalyses(Request $r)
    {
        return response()->json($this->store->list(ColorAnalysis::class, $this->identity->required($r), 100))
            ->header('Cache-Control', 'private, no-store');
    }

    public function colorPhoto(Request $r, string $id)
    {
        $user = $this->identity->required($r);
        $encrypted = DB::table('color_analysis_photos as photos')
            ->join('color_analyses as readings', 'readings.id', '=', 'photos.analysis_id')
            ->where('readings.user_id', $user)->where('readings.id', $id)->value('photos.image');
        abort_if($encrypted === null, 404);
        return response()->json(['image' => 'data:image/jpeg;base64,'.base64_encode(Crypt::decryptString($encrypted))])
            ->header('Cache-Control', 'private, no-store');
    }

    private function validatedColor(array $payload): array
    {
        $input = validator($payload, [
            'date' => 'required|integer|min:1|max:8640000000000000',
            'hex' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/D'],
            'light' => 'required|numeric|between:0,101',
            'chroma' => 'required|numeric|between:0,200',
            'contrast' => 'required|numeric|between:0,101',
            'a' => 'required|numeric|between:-150,150',
            'b' => 'required|numeric|between:-150,150',
            'regions' => 'required|array|list|size:5',
            'regions.*' => 'array|list|size:3',
            'regions.*.*' => 'integer|between:0,255',
            'shape' => 'sometimes|array:width,height,path',
            'shape.width' => 'required_with:shape|integer|between:1,1280',
            'shape.height' => 'required_with:shape|integer|between:1,1280',
            'shape.path' => ['required_with:shape', 'string', 'max:2048', 'regex:/^M[0-9., QLVH-]+Z$/D'],
            'style' => 'required|array:season,tone,choices,palette',
            'style.season' => 'required|in:spring,summer,autumn,winter',
            'style.tone' => 'required|integer|between:0,2',
            'style.choices' => 'required|array|list|size:4',
            'style.choices.*' => 'integer|between:0,2',
            'style.palette' => 'required|array|list|min:20|max:40',
            'style.palette.*' => ['string', 'regex:/^(?:#[0-9a-fA-F]{6}|hsl\(\d{1,3} \d{1,3}% \d{1,3}%\))$/D'],
        ])->validate();
        foreach (['date','light','chroma','contrast','a','b'] as $field) {
            $input[$field] = (float) $input[$field];
        }
        $input['style']['tone'] = (int) $input['style']['tone'];
        $input['style']['choices'] = array_map('intval', $input['style']['choices']);
        if (!in_array(count($input['style']['palette']), [20,40], true)) {
            throw new BeautyException(422, 'Invalid palette size.');
        }
        return $input;
    }

    public function saveColorAnalysis(Request $r)
    {
        $user = $this->identity->required($r);
        $input = $this->validatedColor($r->json()->all());
        // Older browser-only records can be imported without a portrait.
        $image = null;
        if ($r->has('image')) {
            $image = $this->ai->image($r->validate(['image' => 'required|string'])['image']);
            $image = base64_decode(explode(',', $image, 2)[1], true);
            $size = @getimagesizefromstring($image);
            // Leave room for the encrypted envelope on local 1 MiB MySQL connections.
            if (!$size || max($size[0], $size[1]) > 1280 || $size['mime'] !== 'image/jpeg' || strlen($image)>500000) {
                throw new BeautyException(422, 'Invalid portrait.');
            }
        }
        $input['hasPhoto'] = $image !== null;
        $row = DB::transaction(function () use ($user, $input, $image) {
            $saved = $this->store->insert(ColorAnalysis::class, $user, $input);
            if ($image !== null) {
                DB::table('color_analysis_photos')->insert([
                    'analysis_id' => $saved['id'],
                    'image' => Crypt::encryptString($image),
                ]);
            }
            return $saved;
        });
        return response()->json($row, 201);
    }

    public function analyses(Request $r)
    {
        $rows = $this->store->list(SkinAnalysis::class, $this->identity->current($r), 100);
        return response()->json(array_map(SkinReading::refine(...), $rows));
    }
    public function products(Request $r, RoutineCatalog $catalog)
    {
        $items = $this->store->list(BeautyProduct::class, $this->identity->current($r), 200);
        return response()->json($catalog->withImages($items));
    }
    public function routine(Request $r) {
        $routine = $this->store->latest(BeautyRoutine::class, $this->identity->current($r));
        return $routine === null ? response('null', 200, ['Content-Type' => 'application/json']) : response()->json($routine);
    }
    public function looks(Request $r) {
        $rows = $this->store->list(MakeupLook::class, $this->identity->current($r), 100);
        // Retain legacy absent intensity fields: the React normalizer inherits the old global intensity.
        return response()->json(array_map(fn ($row) => [...Contract::input('LookInput', $row), 'id' => $row['id'], 'createdAt' => $row['createdAt']], $rows));
    }

    private function consent(array $input): void
    {
        if (!$input['consent']) throw new BeautyException(400, 'Please consent before sending this information to AI.', 'CONSENT_REQUIRED');
    }

    public function analysisPhoto(Request $r, string $id)
    {
        $user = $this->identity->required($r);
        $analysis = SkinAnalysis::query()->with('photo')->where('user_id', $user)->find($id);

        abort_if($analysis === null, 404);

        return response()->json(['image' => $analysis->photo?->image], 200, ['Cache-Control' => 'private, no-store']);
    }

    public function analyze(Request $r)
    {
        $user = $this->identity->required($r);
        $input = $this->input($r, 'SkinPhotoInput');
        $this->consent($input);
        $image = $this->ai->image($input['image']);
        $color = null;
        if ($r->has('colorAnalysis')) {
            $r->validate(['colorAnalysis' => 'required|array', 'colorAnalysis.shape' => 'required|array']);
            $color = $this->validatedColor($r->json('colorAnalysis'));
        }
        $result = $this->allowance->run($user, function () use ($user, $input, $image, $color) {
            $out = $this->ai->observe($image, $input['profile']);
            if (!$out['usable']) throw new BeautyException(422, $out['summary'], 'RETAKE_PHOTO');
            return DB::transaction(function () use ($user, $input, $out, $image, $color) {
                $this->upsertProfile($user, $input['profile']);
                $reading = SkinReading::refine([...$out, 'language' => $input['profile']['language']]);
                if ($color !== null) $reading['colorAnalysis'] = $color;
                $row = $this->store->insert(SkinAnalysis::class, $user, $reading);
                SkinAnalysisPhoto::query()->insert(['analysis_id' => $row['id'], 'image' => $image]);
                return $row;
            });
        });
        return response()->json($result, 201);
    }

    public function readProduct(Request $r)
    {
        $user = $this->identity->required($r);
        $input = $this->input($r, 'ProductPhotoInput');
        $this->consent($input);
        $images = [$this->ai->image($input['image'])];
        if (!empty($input['backImage'])) $images[] = $this->ai->image($input['backImage']);
        $out = $this->allowance->run($user, function () use ($images, $input) {
            $out = $this->ai->readLabel($images, $input['language']);
            if (!$out['readable']) throw new BeautyException(422, $out['note'], 'RETAKE_LABEL');
            return $out;
        });
        return response()->json($out);
    }

    public function saveProduct(Request $r, ?string $id = null)
    {
        $user = $this->identity->required($r);
        $input = $this->input($r, 'ProductInput');
        if (isset($input['thumbnail'])) {
            $prefix = 'data:image/jpeg;base64,';
            $bytes = str_starts_with($input['thumbnail'], $prefix)
                ? base64_decode(substr($input['thumbnail'], strlen($prefix)), true) : false;
            $size = $bytes ? @getimagesizefromstring($bytes) : false;
            if (!$size || $size[2] !== IMAGETYPE_JPEG || max($size[0], $size[1]) > 320) {
                throw new BeautyException(400, 'Invalid product thumbnail.', 'INVALID_IMAGE');
            }
        }
        if (!$input['confirmed'] || !trim($input['name'])) throw new BeautyException(400, 'Confirm the exact product details before saving.', 'CONFIRM_PRODUCT');
        $row = DB::transaction(function () use ($user, $input, $id) {
            if ($id !== null) {
                $old = BeautyProduct::query()->where(['id' => $id, 'user_id' => $user])->lockForUpdate()->first();
                if (!$old) throw new BeautyException(404, 'Product not found.');
                $previous = $this->store->row($old);
                if (isset($previous['thumbnail'])) $input['thumbnail'] = $previous['thumbnail'];
                $old->data = json_encode($input);
                $old->save();
                $row = $this->store->row($old);
            } else $row = $this->store->insert(BeautyProduct::class, $user, $input);
            return $row;
        });
        return response()->json($row, $id === null ? 201 : 200);
    }

    public function generateRoutine(Request $r)
    {
        $user = $this->identity->required($r);
        $input = $this->input($r, 'RoutineInput');
        $this->consent($input);
        $profile = $this->store->data(BeautyProfile::class, $user);
        if (!$profile) throw new BeautyException(400, 'Complete your skin profile first.', 'PROFILE_REQUIRED');
        $this->profileComplete($profile);
        $products = array_values(array_filter($this->store->list(BeautyProduct::class, $user, 50), fn ($p) => $p['confirmed'] === true));
        foreach ($products as $index => $product) unset($products[$index]['thumbnail']);
        $analysis = $this->store->latest(SkinAnalysis::class, $user);
        unset($analysis['colorAnalysis']);
        $row = $this->allowance->run($user, function () use ($user, $input, $profile, $products, $analysis) {
            $out = $this->ai->routine($profile, $products, $analysis, $input['language']);
            return DB::transaction(function () use ($user, $out, $input) {
                $this->store->forgetRoutine($user);
                return $this->store->insert(BeautyRoutine::class, $user, [...$out, 'language' => $input['language']]);
            });
        });
        return response()->json($row, 201);
    }

    public function reminders(Request $r)
    {
        return response()->json($this->store->data(BeautyReminder::class, $this->identity->current($r)) ?? [
            'enabled' => false, 'morningTime' => '08:00', 'eveningTime' => '21:00',
            'waterEnabled' => false, 'waterInterval' => 120, 'timezone' => 'Asia/Amman',
        ]);
    }

    public function saveReminders(Request $r)
    {
        $user = $this->identity->required($r);
        $input = $this->input($r, 'ReminderSettings');
        if (!in_array($input['timezone'], timezone_identifiers_list())) throw new BeautyException(400, 'Please select a valid time zone.');
        BeautyReminder::query()->updateOrInsert(['user_id' => $user], ['data' => json_encode($input)]);
        return response()->json($input);
    }

    public function updateLook(Request $r, string $id)
    {
        $user = $this->identity->required($r);
        $data = json_encode($this->input($r, 'LookInput'), JSON_THROW_ON_ERROR);
        $row = DB::transaction(function () use ($user, $id, $data) {
            $query = MakeupLook::query()->where(['id' => $id, 'user_id' => $user]);
            $look = $query->lockForUpdate()->first();
            if (!$look) throw new BeautyException(404, 'Look not found.');

            $look->data = $data;
            $look->save();
            return $this->store->row($look);
        });

        return response()->json($row);
    }

    public function saveLook(Request $r)
    {
        $user = $this->identity->required($r);
        return response()->json($this->store->insert(MakeupLook::class, $user, $this->input($r, 'LookInput')), 201);
    }

    public function deleteRecord(Request $r, string $id)
    {
        $user = $this->identity->required($r);
        $model = match ($r->route()->getName()) {
            'beauty.delete.product' => BeautyProduct::class,
            'beauty.delete.analysis' => SkinAnalysis::class,
            'beauty.delete.color' => ColorAnalysis::class,
            'beauty.delete.look' => MakeupLook::class,
        };
        DB::transaction(function () use ($user, $model, $id) {
            $deleted = $model::query()->where(['id' => $id, 'user_id' => $user])->delete();
            if (!$deleted) throw new BeautyException(404, 'Record not found.');
        });
        return response()->noContent();
    }

    public function clearData(Request $r)
    {
        $user = $this->identity->required($r);
        DB::transaction(function () use ($user) {
            foreach ([BeautyProfile::class, BeautyProduct::class, SkinAnalysis::class, ColorAnalysis::class, BeautyRoutine::class, BeautyReminder::class, MakeupLook::class, PremiumMembership::class] as $model) {
                $model::query()->where('user_id', $user)->delete();
            }
        });
        // Identity and quota are deliberately retained.
        return response()->noContent();
    }
}
