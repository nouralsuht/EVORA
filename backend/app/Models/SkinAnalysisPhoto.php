<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SkinAnalysisPhoto extends Model
{
    public $timestamps = false;

    protected $table = 'skin_analysis_photos';

    protected $primaryKey = 'analysis_id';

    public $incrementing = false;

    public function analysis(): BelongsTo
    {
        return $this->belongsTo(SkinAnalysis::class, 'analysis_id');
    }
}
