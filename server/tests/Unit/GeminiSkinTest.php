<?php

namespace Tests\Unit;

use App\Services\BeautyAi;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\TestCase;

final class GeminiSkinTest extends TestCase
{
    #[\PHPUnit\Framework\Attributes\RunInSeparateProcess]
    public function test_gemini_is_used_only_for_skin_when_configured(): void
    {
        $app = require dirname(__DIR__, 2).'/bootstrap/app.php';
        $app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();
        config(['beauty.gemini_key' => 'test-key', 'beauty.nvidia_key' => 'other-key']);
        $image = 'data:image/jpeg;base64,AA==';
        $skin = ['usable' => true, 'summary' => 'Visible texture', 'skinType' => 'Unclear',
            'observations' => [], 'suggestions' => ['Gentle care'], 'limitations' => 'Lighting varies',
            'seekProfessional' => 'Ask a professional for persistent concerns'];
        $routine = ['title' => 'Daily care', 'morning' => [], 'evening' => [], 'warnings' => [], 'recommendations' => []];
        Http::preventStrayRequests();
        Http::fake(['*/chat/completions' => Http::sequence()
            ->push(['choices' => [['message' => ['content' => json_encode($skin)]]]])
            ->push(['choices' => [['message' => ['content' => json_encode($routine)]]]])
            ->push(['choices' => [['message' => ['content' => json_encode($skin)]]]])]);
        $ai = new BeautyAi;
        self::assertTrue($ai->observe($image, ['language' => 'en'])['usable']);
        $ai->routine([], [], null, 'English');
        config(['beauty.gemini_key' => '']);
        $ai->observe($image, ['language' => 'en']);
        Http::assertSentInOrder([
            fn (Request $r) => $r->url() === 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'
                && $r->hasHeader('Authorization', 'Bearer test-key')
                && $r['model'] === config('beauty.gemini_model')
                && $r['messages'][1]['content'][1]['image_url']['url'] === $image,
            fn (Request $r) => $r->url() === 'https://integrate.api.nvidia.com/v1/chat/completions' && $r->hasHeader('Authorization', 'Bearer other-key'),
            fn (Request $r) => $r->url() === 'https://integrate.api.nvidia.com/v1/chat/completions' && $r->hasHeader('Authorization', 'Bearer other-key'),
        ]);
    }
}
