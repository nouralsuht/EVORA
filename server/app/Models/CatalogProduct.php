<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class CatalogProduct extends Model
{
    use SoftDeletes;

    public $incrementing = false;
    protected $keyType = 'string';
    protected $hidden = ['image_data'];
    protected $casts = ['priceJod' => 'float', 'tags' => 'array'];

    public const FIELDS = ['id','name','brand','category','skin','tags','priceJod','imageUrl','sourceUrl'];
    public const CATEGORIES = ['cleanser','moisturizer','sunscreen','remover','lip','eye','serum','toner'];
    public const TAGS = ['sensitive','dryness','shine','blemish','marks','pores'];
}
