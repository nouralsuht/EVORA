<?php

return [
    'public_url' => env('LUMERA_PUBLIC_URL', env('APP_URL', 'http://localhost')),
    'nvidia_key' => env('NVIDIA_API_KEY'),
    'gemini_key' => env('GEMINI_API_KEY'),
    'gemini_model' => env('GEMINI_SKIN_MODEL', 'gemini-3.6-flash'),
    'nvidia_model' => env('NVIDIA_AI_MODEL', 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning'),
    'openai_key' => env('AI_INTEGRATIONS_OPENAI_API_KEY'),
    'openai_url' => env('AI_INTEGRATIONS_OPENAI_BASE_URL'),
];
