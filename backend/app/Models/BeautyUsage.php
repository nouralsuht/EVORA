<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BeautyUsage extends Model
{
    public $timestamps = false;

    protected $table = 'beauty_usage';

    protected $primaryKey = 'user_id';

    public $incrementing = false;

    protected $keyType = 'string';

    // A counter belongs to one customer and one month.
    protected function setKeysForSelectQuery($query)
    {
        return parent::setKeysForSelectQuery($query)
            ->where('period', $this->getRawOriginal('period') ?? $this->period);
    }

    protected function setKeysForSaveQuery($query)
    {
        return $this->setKeysForSelectQuery($query);
    }

    public function profile(): BelongsTo
    {
        return $this->belongsTo(BeautyProfile::class, 'user_id');
    }
}
