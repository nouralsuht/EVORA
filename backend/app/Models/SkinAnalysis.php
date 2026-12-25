<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class SkinAnalysis extends Model
{
    public $timestamps = false;

    protected $table = 'skin_analyses';

    public function photo(): HasOne
    {
        return $this->hasOne(SkinAnalysisPhoto::class, 'analysis_id');
    }

    public function profile(): BelongsTo
    {
        return $this->belongsTo(BeautyProfile::class, 'user_id');
    }
}
