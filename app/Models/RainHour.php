<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RainHour extends Model
{
    protected $fillable = [
        'source',
        'area',
        'forecast_time',
        'precipitation_mm',
        'probability_percent',
        'fetched_at',
    ];

    protected function casts(): array
    {
        return [
            'forecast_time' => 'datetime',
            'precipitation_mm' => 'decimal:2',
            'probability_percent' => 'integer',
            'fetched_at' => 'datetime',
        ];
    }
}
