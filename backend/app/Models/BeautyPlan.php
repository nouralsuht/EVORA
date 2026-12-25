<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class BeautyPlan extends Model
{
    public $timestamps = false;

    protected $table = 'beauty_plans';

    protected $primaryKey = 'code';

    public $incrementing = false;

    protected $keyType = 'string';

    public function memberships(): HasMany
    {
        return $this->hasMany(PremiumMembership::class, 'plan');
    }
}
