<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FeedbackMessage extends Model
{
    public $timestamps = false;

    protected $table = 'feedback_messages';

    protected $fillable = ['user_id', 'type', 'subject', 'message', 'rating', 'created_at', 'updated_at'];

    public function profile(): BelongsTo
    {
        return $this->belongsTo(BeautyProfile::class, 'user_id');
    }
}
