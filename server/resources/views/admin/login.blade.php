<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>LUMÉRA | Admin</title>
    {{ Illuminate\Support\Facades\Vite::useHotFile(storage_path('admin-vite.hot'))('src/admin/main.tsx', 'admin-assets') }}
</head>
<body>
    <div id="lumera-admin"></div>
    <noscript>Enable JavaScript to use the LUMÉRA admin dashboard.</noscript>
</body>
</html>
