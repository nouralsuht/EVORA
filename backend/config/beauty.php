<?php

return [
    'public_url' => env('LUMERA_PUBLIC_URL', env('APP_URL', 'http://localhost')),
    'nvidia_key' => env('NVIDIA_API_KEY'),
    'gemini_key' => env('GEMINI_API_KEY'),
    'gemini_model' => env('GEMINI_SKIN_MODEL', 'gemini-3.5-flash-lite'),
    'gemini_skin_fallback' => env('GEMINI_SKIN_FALLBACK_MODEL', 'gemini-3.1-flash-lite'),
    'gemini_label_model' => env('GEMINI_LABEL_MODEL'),
    'nvidia_model' => env('NVIDIA_AI_MODEL', 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning'),
    'openai_key' => env('AI_INTEGRATIONS_OPENAI_API_KEY'),
    'openai_url' => env('AI_INTEGRATIONS_OPENAI_BASE_URL'),
];
