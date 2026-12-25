<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PremiumMembership extends Model
{
    public $timestamps = false;

    protected $table = 'beauty_premium_memberships';

    protected $primaryKey = 'user_id';

    public $incrementing = false;

    protected $keyType = 'string';

    public function customPlan(): BelongsTo
    {
        return $this->belongsTo(BeautyPlan::class, 'plan');
    }

    public function profile(): BelongsTo
    {
        return $this->belongsTo(BeautyProfile::class, 'user_id');
    }
}
