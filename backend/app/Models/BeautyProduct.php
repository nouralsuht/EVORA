<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BeautyProduct extends Model
{
    public $timestamps = false;

    protected $table = 'beauty_products';

    public function catalogProduct(): BelongsTo
    {
        return $this->belongsTo(CatalogProduct::class, 'catalog_id');
    }

    public function profile(): BelongsTo
    {
        return $this->belongsTo(BeautyProfile::class, 'user_id');
    }
}
