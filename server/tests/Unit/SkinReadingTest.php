<?php

namespace Tests\Unit;

use App\Services\SkinReading;
use PHPUnit\Framework\TestCase;

class SkinReadingTest extends TestCase
{
    public function test_quality_only_summary_uses_visible_findings_and_drops_repeated_advice(): void
    {
        $reading = SkinReading::refine([
            'language'=>'en', 'usable'=>true, 'summary'=>'The image is clear and well-lit.',
            'observations'=>[
                ['name'=>'Raised spots','visibility'=>'not_visible','description'=>'No spots.'],
                ['name'=>'Shine','visibility'=>'slight','description'=>'Slight shine on the forehead.'],
                ['name'=>'Flat marks','visibility'=>'noticeable','description'=>'Flat marks on both cheeks.'],
            ],
            'suggestions'=>['Apply broad-spectrum sunscreen.', 'Use a gentle cleanser.', 'Consider daily sun protection.', 'Reapply sunscreen as directed.'],
        ]);
        self::assertSame('Flat marks on both cheeks. Slight shine on the forehead.', $reading['summary']);
        self::assertSame(['Apply broad-spectrum sunscreen.', 'Use a gentle cleanser.', 'Reapply sunscreen as directed.'], $reading['suggestions']);
        self::assertSame($reading, SkinReading::refine($reading));
    }

    public function test_arabic_summary_and_distinct_advice(): void
    {
        $reading = SkinReading::refine([
            'language'=>'ar', 'usable'=>true, 'summary'=>'الصورة واضحة. تظهر بقع على الخدين.',
            'observations'=>[],
            'suggestions'=>['استخدمي واقي الشمس.', 'احرصي على الحماية من الشمس.', 'استخدمي مرطب الوجه.', 'استخدمي مرطب الشفاه.'],
        ]);
        self::assertSame('تظهر بقع على الخدين.', $reading['summary']);
        self::assertSame(['استخدمي واقي الشمس.', 'استخدمي مرطب الوجه.', 'استخدمي مرطب الشفاه.'], $reading['suggestions']);
    }

    public function test_retake_is_not_changed(): void
    {
        $retake = ['usable'=>false, 'summary'=>'The image is too dark.'];
        self::assertSame($retake, SkinReading::refine($retake));
        self::assertNull(SkinReading::refine(null));
    }
}
