<?php

namespace App\Http\Controllers;

use App\Models\CatalogProduct;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminProductController
{
    public function index(Request $request)
    {
        abort_unless($request->user()->role === 'admin', 403);

        return CatalogProduct::withTrashed()->orderByDesc('updated_at')->orderBy('brand')->orderBy('name')
            ->get([...CatalogProduct::FIELDS, 'deleted_at']);
    }

    public function save(Request $request, ?string $id = null)
    {
        abort_unless($request->user()->role === 'admin', 403);
        $item = $id ? CatalogProduct::find($id) : new CatalogProduct;
        abort_unless($item, 404);
        $data = $request->validate([
            'name' => ['required','string','max:200'],
            'brand' => ['required','string','max:150'],
            'category' => ['required', Rule::in(CatalogProduct::CATEGORIES)],
            'skin' => ['required', Rule::in(['neutral','dry','oily','combination'])],
            'tags' => ['sometimes','array','max:6'],
            'tags.*' => ['distinct',Rule::in(CatalogProduct::TAGS)],
            'priceJod' => ['nullable','numeric','decimal:0,3','min:0.001','max:9999999.999'],
            'sourceUrl' => ['nullable','url:https','max:2048'],
            'imageUrl' => ['nullable','url:https','max:2048'],
            'image' => ['nullable','file','max:2048','mimes:jpeg,png,webp','dimensions:max_width=4000,max_height=4000'],
            'removeImage' => ['sometimes','boolean'],
        ]);
        $duplicate = CatalogProduct::where('brand', $data['brand'])->where('name', $data['name'])
            ->when($id, fn ($query) => $query->where('id', '!=', $id))->exists();
        abort_if($duplicate, 422, 'This brand and product name already exist.');
        if (!$id) $item->id = (string) Str::uuid();
        foreach (['name', 'brand', 'skin', 'category'] as $field) $item->$field = $data[$field];
        $item->tags = $data['tags'] ?? [];
        $item->priceJod = $data['priceJod'] ?? null;
        $item->sourceUrl = $data['sourceUrl'] ?? '';
        if ($request->hasFile('image')) {
            $image = @imagecreatefromstring($request->file('image')->get());
            abort_unless($image, 422, 'Cannot decode this image.');
            $scale = min(1, 1000 / max(imagesx($image), imagesy($image)));
            if ($scale < 1) $image = imagescale($image, max(1, (int) (imagesx($image) * $scale)));
            ob_start();
            imagewebp($image, null, 88);
            $bytes = ob_get_clean();
            abort_unless($bytes, 422, 'Could not process this image.');
            $item->image_data = base64_encode($bytes);
            $item->imageUrl = '/api/catalog-images/'.$item->id.'?v='.substr(hash('sha256', $bytes), 0, 12);
        } elseif ($request->boolean('removeImage') || !empty($data['imageUrl'])) {
            $item->image_data = null;
            $item->imageUrl = $request->boolean('removeImage') ? null : $data['imageUrl'];
        }
        $item->save();
        return response()->json($item, $id ? 200 : 201);
    }

    public function image(string $id)
    {
        $data = CatalogProduct::withTrashed()->whereKey($id)->value('image_data');
        abort_unless($data, 404);
        return response(base64_decode($data), 200, ['Content-Type' => 'image/webp', 'Cache-Control' => 'public, max-age=86400']);
    }

    public function archive(Request $request, string $id)
    {
        abort_unless($request->user()->role === 'admin', 403);
        $item = CatalogProduct::withTrashed()->find($id);
        abort_unless($item, 404);
        if ($request->isMethod('delete')) $item->delete();
        else {
            abort_if(CatalogProduct::where('name', $item->name)->where('brand', $item->brand)->where('id', '!=', $id)->exists(), 409, 'An active product already has this name.');
            $item->restore();
        }
        return response()->noContent();
    }
}
