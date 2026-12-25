<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class BeautyProfile extends Model
{
    public $timestamps = false;

    protected $table = 'beauty_profiles';

    protected $primaryKey = 'user_id';

    public $incrementing = false;

    protected $keyType = 'string';

    public function products(): HasMany
    {
        return $this->hasMany(BeautyProduct::class, 'user_id');
    }

    public function routines(): HasMany
    {
        return $this->hasMany(BeautyRoutine::class, 'user_id');
    }

    public function analyses(): HasMany
    {
        return $this->hasMany(SkinAnalysis::class, 'user_id');
    }

    public function looks(): HasMany
    {
        return $this->hasMany(MakeupLook::class, 'user_id');
    }

    public function usageRecords(): HasMany
    {
        return $this->hasMany(BeautyUsage::class, 'user_id');
    }

    public function reminder(): HasOne
    {
        return $this->hasOne(BeautyReminder::class, 'user_id');
    }

    public function membership(): HasOne
    {
        return $this->hasOne(PremiumMembership::class, 'user_id');
    }

    public function subscription(): HasOne
    {
        return $this->hasOne(StripeSubscription::class, 'user_id');
    }

    public function feedback(): HasMany
    {
        return $this->hasMany(FeedbackMessage::class, 'user_id');
    }
}
