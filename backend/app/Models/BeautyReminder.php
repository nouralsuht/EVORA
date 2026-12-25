<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BeautyReminder extends Model
{
    public $timestamps = false;

    protected $table = 'beauty_reminders';

    protected $primaryKey = 'user_id';

    public $incrementing = false;

    protected $keyType = 'string';

    public function profile(): BelongsTo
    {
        return $this->belongsTo(BeautyProfile::class, 'user_id');
    }
}
