<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BeautySetting extends Model
{
    public $timestamps = false;

    protected $table = 'beauty_settings';

    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';
}
