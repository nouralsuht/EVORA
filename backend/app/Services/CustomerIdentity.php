<?php

namespace App\Services;

use App\Support\BeautyException;
use Illuminate\Http\Request;

class CustomerIdentity
{
    public function current(Request $request): ?string
    {
        $user = $request->user('sanctum');

        return $user?->role === 'user' ? (string) $user->getKey() : null;
    }

    public function required(Request $request): string
    {
        return $this->current($request) ?? throw new BeautyException(401, 'Please sign in to continue.', 'SIGN_IN_REQUIRED');
    }
}
