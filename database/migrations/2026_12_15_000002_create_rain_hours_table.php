<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rain_hours', function (Blueprint $table) {
            $table->id();
            $table->string('source');
            $table->string('area');
            $table->timestamp('forecast_time');
            $table->decimal('precipitation_mm', 8, 2)->nullable();
            $table->unsignedTinyInteger('probability_percent')->nullable();
            $table->timestamp('fetched_at');
            $table->timestamps();

            $table->unique(['source', 'area', 'forecast_time']);
            $table->index(['area', 'forecast_time']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rain_hours');
    }
};
