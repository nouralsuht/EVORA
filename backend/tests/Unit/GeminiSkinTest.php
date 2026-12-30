<?php

namespace Tests\Unit;

use App\Services\BeautyAi;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\TestCase;

final class GeminiSkinTest extends TestCase
{
    #[\PHPUnit\Framework\Attributes\RunInSeparateProcess]
    public function test_dropped_routine_connection_retries_on_the_same_provider(): void
    {
        $app = require dirname(__DIR__, 2).'/bootstrap/app.php';
        $app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();
        config(['beauty.nvidia_key' => 'test-key']);
        $routine = ['title' => 'Daily care', 'morning' => [], 'evening' => [], 'warnings' => [], 'recommendations' => []];
        Http::preventStrayRequests();
        Http::fake(['https://integrate.api.nvidia.com/v1/chat/completions' => Http::sequence()
            ->pushFailedConnection()
            ->push(['choices' => [['message' => ['content' => json_encode($routine)]]]])]);
        self::assertSame('Daily care', (new BeautyAi)->routine([], [], null, 'en')['title']);
        Http::assertSequencesAreEmpty();
    }

    #[\PHPUnit\Framework\Attributes\RunInSeparateProcess]
    public function test_skin_and_label_models_are_independent_and_routines_keep_their_provider(): void
    {
        $app = require dirname(__DIR__, 2).'/bootstrap/app.php';
        $app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();
        config(['beauty.gemini_key' => 'test-key', 'beauty.nvidia_key' => 'other-key',
            'beauty.gemini_label_model' => 'label-model']);
        $image = 'data:image/jpeg;base64,AA==';
        $skin = ['usable' => true, 'summary' => 'Visible texture', 'skinType' => 'Unclear',
            'observations' => [], 'suggestions' => ['Gentle care'], 'limitations' => 'Lighting varies',
            'seekProfessional' => 'Ask a professional for persistent concerns'];
        $routine = ['title' => 'Daily care', 'morning' => [], 'evening' => [], 'warnings' => [], 'recommendations' => []];
        Http::preventStrayRequests();
        $label = ['readable' => true, 'name' => 'Cleanser', 'brand' => 'Lumera', 'category' => 'Cleanser',
            'ingredients' => 'Aqua', 'instructions' => 'Rinse', 'note' => 'Verify label', 'confirmed' => false];
        Http::fake(['*/chat/completions' => Http::sequence()
            ->push(['choices' => [['message' => ['content' => json_encode($label)]]]])
            ->push(['choices' => [['message' => ['content' => json_encode($skin)]]]])
            ->push(['choices' => [['message' => ['content' => json_encode($routine)]]]])
            ->push(['choices' => [['message' => ['content' => json_encode($skin)]]]])]);
        $ai = new BeautyAi;
        self::assertSame('Aqua', $ai->readLabel([$image, $image], 'ar')['ingredients']);
        self::assertTrue($ai->observe($image, ['language' => 'en'])['usable']);
        $ai->routine([], [], null, 'English');
        config(['beauty.gemini_key' => '']);
        $ai->observe($image, ['language' => 'en']);
        Http::assertSentInOrder([
            fn (Request $r) => $r->url() === 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'
                && $r['model'] === 'label-model'
                && $r['messages'][1]['content'][2]['image_url']['url'] === $image,
            fn (Request $r) => $r->url() === 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'
                && $r->hasHeader('Authorization', 'Bearer test-key')
                && $r['model'] === config('beauty.gemini_model')
                && $r['messages'][1]['content'][1]['image_url']['url'] === $image,
            fn (Request $r) => $r->url() === 'https://integrate.api.nvidia.com/v1/chat/completions' && $r->hasHeader('Authorization', 'Bearer other-key'),
            fn (Request $r) => $r->url() === 'https://integrate.api.nvidia.com/v1/chat/completions' && $r->hasHeader('Authorization', 'Bearer other-key'),
        ]);
    }

    #[\PHPUnit\Framework\Attributes\RunInSeparateProcess]
    public function test_truncated_photo_response_retries_and_reads_wrapped_json(): void
    {
        $app = require dirname(__DIR__, 2).'/bootstrap/app.php';
        $app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();
        config(['beauty.gemini_key' => 'test-key']);
        $skin = ['usable' => true, 'summary' => 'Visible texture', 'skinType' => 'Unclear',
            'observations' => [], 'suggestions' => [], 'limitations' => 'Lighting varies',
            'seekProfessional' => 'Ask a professional for persistent concerns'];
        Http::preventStrayRequests();
        Http::fake(['*/chat/completions' => Http::sequence()
            ->push(['choices' => [['finish_reason' => 'length', 'message' => ['content' => '{"usable":']]]])
            ->push(['choices' => [['message' => ['content' => [
                ['text' => '<think>{}</think>Result: '], ['text' => json_encode($skin)],
            ]]]]])]);

        $reading = (new BeautyAi)->observe('data:image/jpeg;base64,AA==', ['language' => 'en']);
        self::assertTrue($reading['usable']);
        Http::assertSentCount(2);
    }

    #[\PHPUnit\Framework\Attributes\RunInSeparateProcess]
    public function test_skin_overload_retries_within_gemini(): void
    {
        $app = require dirname(__DIR__, 2).'/bootstrap/app.php';
        $app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();
        config(['beauty.gemini_key' => 'test-key', 'beauty.gemini_model' => 'main',
            'beauty.gemini_skin_fallback' => 'backup', 'beauty.nvidia_key' => 'other-key']);
        $skin = ['usable' => true, 'summary' => 'Visible texture', 'skinType' => 'Unclear',
            'observations' => [], 'suggestions' => [], 'limitations' => 'Lighting varies',
            'seekProfessional' => 'Ask a professional for persistent concerns'];
        $url = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
        Http::preventStrayRequests();
        Http::fake([$url => Http::sequence()->push([], 503)
            ->push(['choices' => [['message' => ['content' => json_encode($skin)]]]])]);
        $result = (new BeautyAi)->observe('data:image/jpeg;base64,AA==', ['language' => 'en']);
        self::assertTrue($result['usable']);
        Http::assertSentInOrder([
            fn (Request $r) => $r->url() === $url && $r['model'] === 'main',
            fn (Request $r) => $r->url() === $url && $r['model'] === 'backup',
        ]);
    }
}
