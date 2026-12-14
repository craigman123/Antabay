<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WeatherFetch extends Model
{
    protected $fillable = [
        'source',
        'raw',
        'fetched_at',
    ];

    protected function casts(): array
    {
        return [
            'raw' => 'array',
            'fetched_at' => 'datetime',
        ];
    }
}
