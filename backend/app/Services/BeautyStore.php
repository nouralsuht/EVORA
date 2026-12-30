<?php

namespace App\Services;

use App\Models\BeautyProduct;
use App\Models\BeautyRoutine;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;

class BeautyStore
{
    public function row(Model $row): array
    {
        $data = json_decode($row->data, true, 512, JSON_THROW_ON_ERROR);
        if (isset($row->catalog_id)) {
            $data['catalogId'] = $row->catalog_id;
            // Older recommendations were saved with confirmed=false.
            if ($row instanceof BeautyProduct) {
                $data['confirmed'] = true;
            }
        }

        return [...$data, 'id' => (int) $row->id, 'createdAt' => Carbon::parse($row->created_at, 'UTC')->toISOString()];
    }

    /** @param class-string<Model> $model */
    public function latest(string $model, ?string $user): ?array
    {
        $row = $user ? $model::query()->where('user_id', $user)->orderByDesc('id')->first() : null;

        return $row ? $this->row($row) : null;
    }

    /** @param class-string<Model> $model */
    public function list(string $model, ?string $user, int $limit): array
    {
        return $user ? $model::query()->where('user_id', $user)->orderByDesc('id')->limit($limit)->get()->map(fn ($r) => $this->row($r))->all() : [];
    }

    /** @param class-string<Model> $model */
    public function data(string $model, ?string $user): ?array
    {
        $row = $user ? $model::query()->where('user_id', $user)->first() : null;

        return $row ? json_decode($row->data, true, 512, JSON_THROW_ON_ERROR) : null;
    }

    /** @param class-string<Model> $model */
    public function insert(string $model, string $user, array $data, ?string $catalogId = null): array
    {
        $fields = ['user_id' => $user, 'data' => json_encode($data, JSON_THROW_ON_ERROR), 'created_at' => now()];
        if ($catalogId !== null) {
            $fields['catalog_id'] = $catalogId;
        }
        $record = new $model;
        $record->forceFill($fields)->save();

        return $this->row($record->refresh());
    }

    public function forgetRoutine(string $user): void
    {
        BeautyRoutine::query()->where('user_id', $user)->delete();
    }
}
